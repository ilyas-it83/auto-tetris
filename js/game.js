// game.js
(function(global) {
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
        for(var row=0;row<this.rows;row++){
            var arr=[]; for(var col=0;col<this.cols;col++)arr.push(0);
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
        this.garbageCancelTimer = 0;
        this.garbageNotify = { sent: 0, received: 0, timer: 0 };
        this.comboMultiplier = 0;
        this.comboGarbage = 0;
    }
    randomPiece() {
        const types = Object.keys(this.pieces);
        const rand = types[Math.floor(Math.random() * types.length)];
        return {
            shape: this.pieces[rand].shape.map(row => row.slice()),
            color: this.pieces[rand].color,
            type: rand,
            x: Math.floor((this.cols - this.pieces[rand].shape[0].length) / 2),
            y: 0,
            rotation: 0
        };
    }
    collision(dx = 0, dy = 0) {
        const piece = this.currentPiece;
        if (!piece) return false;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (!piece.shape[row][col]) continue;
                let px = piece.x + col + dx;
                let py = piece.y + row + dy;
                if (px < 0 || px >= this.cols || py < 0 || py >= this.rows) {
                    return true;
                }
                if (this.grid[py] && this.grid[py][px]) {
                    return true;
                }
            }
        }
        return false;
    }
    rotate() {
        const piece = this.currentPiece;
        if (!piece) return;
        // Standard rotation, clockwise
        const newShape = [];
        for (let col = 0; col < piece.shape[0].length; col++) {
            const newRow = [];
            for (let row = piece.shape.length - 1; row >= 0; row--) {
                newRow.push(piece.shape[row][col]);
            }
            newShape.push(newRow);
        }
        // Check collision for rotated
        const oldShape = piece.shape;
        piece.shape = newShape;
        if (this.collision()) {
            piece.shape = oldShape;
        } else {
            piece.rotation = (piece.rotation + 1) % 4;
        }
    }
    drop() {
        if (this.gameOver || this.paused) return;
        if (this.collision(0, 1)) {
            this.lockPiece();
        } else {
            this.currentPiece.y++;
        }
    }
    hardDrop() {
        while (!this.collision(0, 1)) {
            this.currentPiece.y++;
        }
        this.lockPiece();
    }
    lockPiece() {
        const piece = this.currentPiece;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    let px = piece.x + col;
                    let py = piece.y + row;
                    if(py >= 0 && py < this.rows && px >= 0 && px < this.cols){
                        this.grid[py][px] = piece.color;
                    }
                }
            }
        }
        // Track T-spin and mini etc
        this.lockInWasTSpin = false;
        this.lockInWasMini = false;
        this.lockInTSpinLines = 0;
        if (piece.type === 'T') {
            const tSpinResult = this.checkTSpin(piece);
            this.lockInWasTSpin = tSpinResult.isTSpin;
            this.lockInWasMini = tSpinResult.isMini;
        }
        // Clear lines & process combos, garbage
        this.handleLineClears();
        // Next piece
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.randomPiece();
        // If new piece collides, game over
        if (this.collision()) {
            this.gameOver = true;
        }
    }
    checkTSpin(piece) {
        // Minimal stub, more complex in real games
        // Returns {isTSpin: true/false, isMini: true/false}
        // Detects T-spin only at lock-in time, so should be called from lockPiece()
        // For brevity, mark as random for demo
        const random = Math.random();
        return { isTSpin: random > 0.99, isMini: random > 0.999 };
    }
    handleLineClears() {
        const linesCleared = [];
        for (let row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell)) {
                linesCleared.push(row);
            }
        }
        if (linesCleared.length > 0) {
            this.comboCounter++;
            if (this.comboCounter > this.maxCombo) this.maxCombo = this.comboCounter;
            this.lastComboWas = linesCleared.length;
            this.comboEffectType = `${linesCleared.length} Clear!`;
            this.comboEffectTimer = 24;
            this.comboDisplayTimer = 24;
            this.score += linesCleared.length * 100;
        } else {
            this.comboBreak = true;
            this.comboCounter = 0;
        }
        // Remove lines
        for (let idx of linesCleared) {
            this.grid.splice(idx, 1);
            this.grid.unshift(new Array(this.cols).fill(0));
        }
        this.lines += linesCleared.length;
        // Calculate garbage to send, and handle cancel logic
        let sentGarbage = this.calculateGarbageToSend(linesCleared.length);
        // T-spin bonuses
        if (this.lockInWasTSpin && linesCleared.length > 0) {
            sentGarbage += this.calculateTSpinGarbage(linesCleared.length);
        }
        // Combo multiplier
        if (this.comboCounter > 1 && linesCleared.length > 0) {
            sentGarbage += (this.comboCounter - 1);
        }
        // Back-to-back clear cancels incoming garbage
        if (linesCleared.length >= 2 || (this.lockInWasTSpin && linesCleared.length > 0)) {
            if (this.garbageQueue > 0) {
                let cancelAmt = Math.min(this.garbageQueue, sentGarbage);
                this.garbageQueue -= cancelAmt;
                sentGarbage -= cancelAmt;
                this.garbageCancelTimer = 24;
                this.garbageNotify.received = cancelAmt;
                this.garbageNotify.timer = 24;
            }
        }
        // Visual
        this.pendingSentGarbage = sentGarbage;
        this.visualOutgoingGarbage = sentGarbage;
        this.garbageNotify.sent = sentGarbage;
        this.garbageNotify.timer = sentGarbage > 0 ? 24 : 0;
        if (sentGarbage > 0) {
            // In a real game: send garbage lines to opponent here
            // Instead, for solo demo, add as incoming garbage to yourself
            this.addIncomingGarbage(sentGarbage);
        }
        // Handle garbage rising animation if any incoming is queued
        this.processIncomingGarbageRising();
    }
    calculateGarbageToSend(linesCleared) {
        // Competitive formula
        if (linesCleared === 2) return 1;
        if (linesCleared === 3) return 2;
        if (linesCleared === 4) return 4;
        return 0;
    }
    calculateTSpinGarbage(linesCleared) {
        // T-spin formulas
        if (this.lockInWasMini) return 1; // Mini T-spin
        if (linesCleared === 1) return 2; // T-spin single
        if (linesCleared === 2) return 4; // T-spin double
        if (linesCleared === 3) return 6; // T-spin triple
        return 0;
    }
    addIncomingGarbage(lines) {
        this.garbageQueue += lines;
        this.visualIncomingGarbage = this.garbageQueue;
        this.garbageVisualBarTimer = 24;
    }
    processIncomingGarbageRising() {
        // When it's time to receive garbage lines
        if (this.garbageQueue > 0 && !this.garbageRisingEvent && !this.gameOver) {
            let holeIdx = Math.floor(Math.random() * this.cols);
            let newRows = [];
            for (let i = 0; i < this.garbageQueue; i++) {
                let row = [];
                for (let col = 0; col < this.cols; col++) {
                    row[col] = (col === holeIdx ? 0 : 'garbage');
                }
                newRows.push(row);
            }
            this.garbageRiseRows = newRows;
            this.garbageRisingEvent = true;
            this.garbageRiseTimer = 24;
            this.garbageQueue = 0;
            this.visualIncomingGarbage = 0;
        }
    }
    update() {
        // Handle visual/animation timers
        if (this.comboEffectTimer > 0) this.comboEffectTimer--;
        if (this.comboDisplayTimer > 0) this.comboDisplayTimer--;
        if (this.garbageVisualBarTimer > 0) this.garbageVisualBarTimer--;
        if (this.garbageCancelTimer > 0) this.garbageCancelTimer--;
        if (this.garbageNotify.timer > 0) this.garbageNotify.timer--;
        if (this.garbageRisingEvent) {
            this.garbageRiseTimer--;
            if (this.garbageRiseTimer <= 0) {
                // Add garbage lines to grid
                this.riseGarbage();
                this.garbageRiseRows = [];
                this.garbageRisingEvent = false;
            }
        }
    }
    riseGarbage() {
        if (!this.garbageRiseRows.length) return;
        // Remove top rows
        for (let i = 0; i < this.garbageRiseRows.length; i++) {
            this.grid.shift();
        }
        // Add garbage rows
        for (let row of this.garbageRiseRows) {
            this.grid.push(row);
        }
        // Check for block collision after rising
        if (this.currentPiece) {
            if (this.collision()) {
                this.gameOver = true;
            }
        }
        this.garbageNotify.received = this.garbageRiseRows.length;
        this.garbageNotify.timer = 24;
    }
}
if(typeof module!=='undefined'){module.exports=TetrisGame;} else {global.TetrisGame = TetrisGame}
})(typeof window !== 'undefined' ? window : global);
