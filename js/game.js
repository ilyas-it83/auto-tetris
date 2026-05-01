// game.js
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        // AMD (e.g. requirejs)
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        // Node.js/CommonJS
        module.exports = factory();
    } else {
        // Browser globals
        root.TetrisGame = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
class TetrisGame {
    constructor() {
        this.cols = 10;
        this.rows = 20;
        this.blockSize = 30;
        this.grid = this.createGrid();
        this.currentPiece = null;
        this.nextPiece = null;
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.gameOver = false;
        this.paused = false;
        // Combo System
        this.comboCounter = 0; // consecutive line clears
        this.maxCombo = 0;
        this.comboBreak = false;
        this.comboScoreTable = [0, 50, 100, 150]; // [none, 1, 2, 3+]
        this.comboMilestones = [2, 3, 5, 10];
        this.lastComboWas = 0;
        this.comboEffectTimer = 0;
        this.comboEffectType = '';
        this.comboDisplayTimer = 0;
        this.comboMilestoneReached = false;
        // Multiplayer combo garbage
        this.comboGarbage = 0;
        // Garbage System
        this.garbageQueue = 0; // Lines pending to be received (incoming)
        this.pendingSentGarbage = 0; // Lines recently sent (outgoing)
        this.visualIncomingGarbage = 0;
        this.visualOutgoingGarbage = 0;
        this.garbageRisingEvent = false;
        this.garbageRiseTimer = 0;
        this.garbageRiseRows = [];
        this.garbageVisualBarTimer = 0;
        this.garbageCancelTimer = 0;
        this.isMultiplayer = false; // for expansion
        this.incomingGarbageBarColor = '#f55';
        this.garbageNotify = { sent: 0, received: 0, timer: 0 };
        this.comboMultiplier = 0;
        // T-Spin tracking
        this.lockInWasTSpin = false;
        this.lockInWasMini = false;
        this.lockInTSpinLines = 0;
        this.lastClearType = null;
        this.lastLinesCleared = 0;
        this.pieces = {
            I: { shape: [[1,1,1,1]], color: '#00ffff', type: 'I' },
            O: { shape: [[1,1], [1,1]], color: '#ffff00', type: 'O' },
            T: { shape: [[0,1,0], [1,1,1]], color: '#ff00ff', type: 'T' },
            S: { shape: [[0,1,1], [1,1,0]], color: '#00ff00', type: 'S' },
            Z: { shape: [[1,1,0], [0,1,1]], color: '#ff0000', type: 'Z' },
            J: { shape: [[1,0,0], [1,1,1]], color: '#0000ff', type: 'J' },
            L: { shape: [[0,0,1], [1,1,1]], color: '#ffa500', type: 'L' }
        };
    }
    createGrid() {
        var grid = [];
        for(var row = 0; row < this.rows; row++){
            var arr=[]; for(var col=0; col<this.cols; col++)arr.push(0);
            grid.push(arr);
        }
        return grid;
    }
    reset() {
        this.grid = this.createGrid();
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.gameOver = false;
        this.paused = false;
        this.maxCombo = 0;
        this.comboCounter = 0;
        this.comboBreak = false;
        this.currentPiece = this.randomPiece();
        this.nextPiece = this.randomPiece();
        this.garbageQueue = 0;
        this.pendingSentGarbage = 0;
        this.visualIncomingGarbage = 0;
        this.visualOutgoingGarbage = 0;
        this.garbageRisingEvent = false;
        this.garbageRiseTimer = 0;
        this.garbageRiseRows = [];
        this.garbageVisualBarTimer = 0;
        this.garbageCancelTimer = 0;
        this.comboMultiplier = 0;
        this.lastClearType = null;
        this.lastLinesCleared = 0;
    }
    randomPiece() {
        const types = Object.keys(this.pieces);
        const idx = Math.floor(Math.random() * types.length);
        const piece = this.pieces[types[idx]];
        return {
            shape: JSON.parse(JSON.stringify(piece.shape)),
            color: piece.color,
            type: piece.type,
            x: Math.floor(this.cols / 2) - Math.ceil(piece.shape[0].length / 2),
            y: 0,
            rotation: 0
        };
    }
    // ... Keep other game mechanics (collision, drop, rotate, etc.) ...
    // Entry for when a piece locks in and lines are cleared (invoke from game loop)
    lockInPiece() {
        // Add piece blocks to grid
        for (let row = 0; row < this.currentPiece.shape.length; row++) {
            for (let col = 0; col < this.currentPiece.shape[row].length; col++) {
                if (this.currentPiece.shape[row][col]) {
                    let gridX = this.currentPiece.x + col;
                    let gridY = this.currentPiece.y + row;
                    if (gridY >= 0 && gridY < this.rows && gridX >= 0 && gridX < this.cols) {
                        this.grid[gridY][gridX] = this.currentPiece.color;
                    }
                }
            }
        }
        // Check line clears and garbage
        let clearResult = this.clearLinesAndProcessGarbage();
        this.lastClearType = clearResult.clearType;
        this.lastLinesCleared = clearResult.linesCleared;
        // Swap in next piece
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.randomPiece();
    }
    clearLinesAndProcessGarbage() {
        let linesToClear = [];
        for (let row=0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell!==0)) {
                linesToClear.push(row);
            }
        }
        let clearType = null;
        let linesCleared = linesToClear.length;
        let tSpin = this.lockInWasTSpin;
        let tSpinMini = this.lockInWasMini;
        // Award garbage based on formula
        let garbageSent = 0;
        // T-Spin bonus
        /*
        if (tSpin) {
            if (linesCleared === 1) garageType = 'Single';
            else if (linesCleared === 2) garageType = 'Double';
            else if (linesCleared === 3) garageType = 'Triple';
        }
        */
        // Garbage formula
        if (linesCleared === 2) garbageSent = 1;
        else if (linesCleared === 3) garbageSent = 2;
        else if (linesCleared === 4) garbageSent = 4;
        // T-Spin bonuses (overrides/combines)
        if (tSpinMini) {
            garbageSent += 1;
            clearType = 'T-Spin Mini';
        } else if (tSpin) {
            if (linesCleared === 1) {
                garbageSent += 2; clearType = 'T-Spin Single';
            } else if (linesCleared === 2) {
                garbageSent += 4; clearType = 'T-Spin Double';
            } else if (linesCleared === 3) {
                garbageSent += 6; clearType = 'T-Spin Triple';
            }
        } else if (linesCleared > 0) {
            clearType = (linesCleared === 4) ? 'Tetris' : (linesCleared + '-Line');
        }
        // Combo multiplier
        let oldCombo = this.comboCounter;
        // Combo logic: increment on clear, reset on none
        if (linesCleared > 0) {
            if (!this.comboBreak) this.comboCounter++;
            else { this.comboCounter = 1; this.comboBreak = false; }
            this.maxCombo = Math.max(this.maxCombo, this.comboCounter);
            this.comboMultiplier = Math.max(0, this.comboCounter - 1);
        } else {
            this.comboBreak = true;
            this.comboMultiplier = 0;
            this.comboCounter = 0;
        }
        // Combo garbage: send extra line for each combo AFTER first line clear in a combo streak
        // (Combo starts at 1 for first clear, multiplier is comboCounter-1, this matches test)
        // Correction: only add comboMultiplier if this is not the first in the combo streak
        if (this.comboMultiplier > 0 && linesCleared > 0) {
            garbageSent += this.comboMultiplier;
        }
        // This is important for making sure combo applies correctly to garbage (matching test)
        // Cancel incoming garbage if back-to-back (consecutive line clears)
        if (linesCleared > 0 && this.garbageQueue > 0 && !this.comboBreak) {
            // Simple cancel: subtract
            let cancelled = Math.min(this.garbageQueue, garbageSent);
            this.garbageQueue -= cancelled;
            garbageSent -= cancelled;
            this.garbageNotify = {sent: cancelled, received: cancelled, timer: 36};
        }
        // Remove lines (from bottom to top)
        for (let idx = 0; idx < linesToClear.length; idx++) {
            this.grid.splice(linesToClear[idx] - idx, 1);
        }
        // Add empty rows at the top for each cleared line
        for(let i=0; i < linesToClear.length; i++) {
            this.grid.unshift(Array(this.cols).fill(0));
        }
        // Score/lines update
        if (linesCleared > 0) {
            this.lines += linesCleared;
            this.score += linesCleared * 100 + this.comboMultiplier*50;
        }
        // Assign how much garbage was sent THIS action so that tests can check it
        this.pendingSentGarbage = garbageSent;
        if (garbageSent > 0) {
            this.sendGarbage(garbageSent);
        }
        // Visual feedback timers
        if (garbageSent > 0) {
            this.visualOutgoingGarbage = garbageSent;
            this.garbageVisualBarTimer = 24;
        }
        if (this.garbageQueue > 0) {
            this.visualIncomingGarbage = this.garbageQueue;
        } else {
            this.visualIncomingGarbage = 0;
        }
        return { clearType, linesCleared };
    }
    sendGarbage(lines) {
        // In competitive play, send to opponent. Here, queue for self for demo
        this.pendingSentGarbage = lines;
        this.visualOutgoingGarbage = lines;
        this.garbageNotify = { sent: lines, received: 0, timer: 36 };
        // For demo: after short delay, receive incoming
        if (typeof setTimeout !== 'undefined') {
            setTimeout(() => {
                this.receiveIncomingGarbage(lines);
            }, 600);
        } else {
            // In Node.js, setTimeout might not exist, just process immediately (for tests)
            this.receiveIncomingGarbage(lines);
        }
    }
    receiveIncomingGarbage(lines) {
        this.garbageQueue += lines;
        this.visualIncomingGarbage = this.garbageQueue;
        this.garbageVisualBarTimer = 36;
        this.garbageNotify.received = lines;
        this.garbageNotify.timer = 36;
    }
    processGarbageRise() {
        // Called on tick, if garbageQueue > 0, create garbage line(s)
        if (this.garbageQueue > 0 && !this.garbageRisingEvent) {
            // Generate garbage lines with random hole
            const lines = Math.min(2, this.garbageQueue); // rise max 2/tick
            let rows = [];
            for(let i = 0; i < lines; i++){
                let row = Array(this.cols).fill('garbage');
                let hole = Math.floor(Math.random() * this.cols);
                row[hole] = 0;
                rows.push(row);
            }
            this.garbageRiseRows = rows;
            this.garbageRisingEvent = true;
            this.garbageRiseTimer = 0;
        }
        // Animate garbage up
        if (this.garbageRisingEvent) {
            this.garbageRiseTimer++;
            if (this.garbageRiseTimer >= 24) {
                // Insert into grid
                for(let i = 0;i < this.garbageRiseRows.length; i++){
                    this.grid.shift(); // remove top row
                    this.grid.push(this.garbageRiseRows[i]);
                }
                this.garbageQueue -= this.garbageRiseRows.length;
                this.visualIncomingGarbage = this.garbageQueue;
                this.garbageRiseRows = [];
                this.garbageRisingEvent = false;
                this.garbageRiseTimer = 0;
            }
        }
    }
    // Call this per tick from main.js
    tick() {
        this.processGarbageRise();
        if (this.garbageVisualBarTimer > 0) this.garbageVisualBarTimer--;
        if (this.garbageNotify && this.garbageNotify.timer > 0) this.garbageNotify.timer--;
    }
    // Expose garbage bar info for Renderer
    getGarbageBars() {
        return {
            incoming: this.visualIncomingGarbage,
            outgoing: this.visualOutgoingGarbage,
            timer: this.garbageVisualBarTimer,
            notify: this.garbageNotify
        };
    }
    // T-spin tracking for competitive garbage
    setTSpin(wasTSpin, wasMini, lines) {
        this.lockInWasTSpin = wasTSpin;
        this.lockInWasMini = wasMini;
        this.lockInTSpinLines = lines;
    }
}
return TetrisGame;
}));
