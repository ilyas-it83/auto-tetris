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
        this.comboCounter = 0; // Consecutive line clear streak: resets on no clear
        this.maxCombo = 0;
        this.comboBreak = false;
        this.lastComboWas = 0;
        this.comboEffectTimer = 0;
        this.comboMilestone = false;
        this.comboScoreTable = [0, 50, 100, 150]; // [none, 1, 2, 3+]
        this.comboAudio = null;
        this.comboDisplayTimer = 0;
        this.comboMilestones = [2, 3, 5, 10];
        this.comboEffectType = '';
        // Garbage System
        this.garbageQueue = 0; // incoming garbage lines
        this.pendingSentGarbage = 0; // outgoing garbage lines to show notification
        this.visualIncomingGarbage = 0; // for visual bar
        this.visualOutgoingGarbage = 0; // for visual outgoing bar
        this.garbageRisingEvent = false; // animate rising
        this.garbageRiseTimer = 0;
        this.garbageRiseRows = [];
        this.garbageVisualBarTimer = 0;
        this.garbageCancelTimer = 0;
        this.garbageComboMultiplier = 0;
        this.lastClearType = null;
        this.lastWasTSpin = false;
        this.lastWasMini = false;
        this.comboGarbage = 0;
        this.isMultiplayer = false;
        this.pieces = {
            I: { shape: [[1,1,1,1]], color: '#00ffff', type: 'I' },
            O: { shape: [[1,1], [1,1]], color: '#ffff00', type: 'O' },
            T: { shape: [[0,1,0], [1,1,1]], color: '#ff00ff', type: 'T' },
            S: { shape: [[0,1,1], [1,1,0]], color: '#00ff00', type: 'S' },
            Z: { shape: [[1,1,0], [0,1,1]], color: '#ff0000', type: 'Z' },
            J: { shape: [[1,0,0], [1,1,1]], color: '#0000ff', type: 'J' },
            L: { shape: [[0,0,1], [1,1,1]], color: '#ffa500', type: 'L' }
        };
        // Garbage visual notification
        this.garbageNotify = { sent: 0, received: 0, timer: 0 };
        this.combo = 0;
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
        // Garbage related
        this.garbageQueue = 0;
        this.pendingSentGarbage = 0;
        this.visualIncomingGarbage = 0;
        this.visualOutgoingGarbage = 0;
        this.garbageRiseTimer = 0;
        this.garbageRiseRows = [];
        this.garbageNotify = { sent: 0, received: 0, timer: 0 };
        this.combo = 0;
    }
    randomPiece() {
        const types = Object.keys(this.pieces);
        const t = types[Math.floor(Math.random()*types.length)];
        const pdef = this.pieces[t];
        // shallow copy, but fit for immutable updates here
        return {
            ...pdef,
            x: Math.floor(this.cols/2) - Math.ceil(pdef.shape[0].length/2),
            y: 0
        };
    }
    spawnPiece() {
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.randomPiece();
        if (this.collision()) {
            this.gameOver = true;
        }
    }
    /* ... existing movement, collision, scoring ... */
    // --- Garbage Logic ---
    // Calculate outgoing garbage based on clear type
    processLineClear(linesCleared, clearType) {
        let sentGarbage = 0;
        let tSpinType = clearType && clearType.tSpin ? clearType.tSpin : null;
        // linesCleared: count, clearType: {tSpin, mini}
        // Formula: 1 line=0, 2=1, 3=2, 4=4; T-spin Mini=1, Single=2, Double=4, Triple=6
        if (tSpinType) {
            if (tSpinType === 'mini') sentGarbage = 1;
            else if (tSpinType === 'single') sentGarbage = 2;
            else if (tSpinType === 'double') sentGarbage = 4;
            else if (tSpinType === 'triple') sentGarbage = 6;
        } else {
            if (linesCleared === 2) sentGarbage = 1;
            else if (linesCleared === 3) sentGarbage = 2;
            else if (linesCleared === 4) sentGarbage = 4;
            else sentGarbage = 0; // Explicit for 1 line
        }
        // Combo multiplier for consecutive clears (comboCounter)
        if (linesCleared > 0 && this.comboCounter > 1) {
            sentGarbage += this.comboCounter - 1; // 1 garbage per extra combo
        }
        // If back-to-back (Tetris or T-spin), allow cancel of incoming garbage
        if (linesCleared > 1 || tSpinType) {
            this.cancelIncomingGarbage();
        }
        // Queue the garbage to send to opponent (for local play, just show outgoing notification)
        this.pendingSentGarbage = sentGarbage; // fixed: always set
        if (sentGarbage > 0) {
            this.garbageNotify.sent = sentGarbage;
            this.garbageNotify.timer = 60; // Show for 1 sec
        }
    }
    // Add incoming garbage
    receiveGarbage(garbageLines) {
        this.garbageQueue += garbageLines;
        this.visualIncomingGarbage = this.garbageQueue;
        this.garbageNotify.received = garbageLines;
        this.garbageNotify.timer = 60; // Show for 1 sec
    }
    // Cancel incoming garbage (back-to-back clear)
    cancelIncomingGarbage() {
        if (this.garbageQueue > 0) {
            this.garbageQueue--;
            this.visualIncomingGarbage = this.garbageQueue;
            this.garbageNotify.received = -1;
            this.garbageNotify.timer = 30; // Short notification
        }
    }
    // Apply garbage lines to board, animate rising
    applyGarbage() {
        if (this.garbageQueue > 0) {
            // Animate rising
            this.garbageRisingEvent = true;
            let lines = this.garbageQueue;
            this.garbageRiseRows = [];
            for (let g = 0; g < lines; g++) {
                // Garbage line with random hole
                let row = Array(this.cols).fill('garbage');
                row[Math.floor(Math.random()*this.cols)] = 0;
                this.garbageRiseRows.push(row);
            }
            this.garbageRiseTimer = 30 * lines; // 30 frames per line
            this.garbageQueue = 0;
            this.visualIncomingGarbage = 0;
        }
    }
    // Actually add the garbage line for rising animation
    finishRisingGarbage() {
        while (this.garbageRiseRows.length > 0) {
            let row = this.garbageRiseRows.shift();
            // Remove top row
            this.grid.shift();
            // Add garbage line at bottom
            this.grid.push(row);
        }
        this.garbageRisingEvent = false;
    }
    // --- Existing line clear logic: extended to call processLineClear ---
    lockPiece() {
        if (!this.currentPiece) return;
        // Place piece into grid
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
        // Check for line clears, T-spin detection (simple placeholder)
        let linesCleared = this.checkLines(); // returns number
        // T-spin detection: stub example, replace with real
        let tSpin = null; // {tSpin: type} or null
        let clearType = {};
        if (this.currentPiece.type === 'T' && this.lastWasTSpin) {
            clearType.tSpin = this.lastWasMini ? 'mini' : 'single';
            // Could have double, triple, etc. -- adjust as per actual detection logic
        }
        this.processLineClear(linesCleared, clearType);
        if (this.garbageQueue > 0) {
            this.applyGarbage(); // handle incoming garbage after lock
        }
        // Combo logic
        if (linesCleared > 0) {
            this.comboCounter++;
            this.combo = this.comboCounter;
            if (this.comboCounter > this.maxCombo) this.maxCombo = this.comboCounter;
        } else {
            this.comboCounter = 0;
            this.combo = 0;
        }
        this.spawnPiece();
    }
    // Simplified line clear check
    checkLines() {
        let lines = 0;
        for (let row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell !== 0)) {
                this.grid.splice(row, 1);
                this.grid.unshift(Array(this.cols).fill(0));
                lines++;
            }
        }
        this.lines += lines;
        return lines;
    }
    // Simple movement and rotation logic (not shown for brevity)
    collision(dx = 0, dy = 0) {
        if (!this.currentPiece) return true;
        for (let row = 0; row < this.currentPiece.shape.length; row++) {
            for (let col = 0; col < this.currentPiece.shape[row].length; col++) {
                if (this.currentPiece.shape[row][col]) {
                    const x = this.currentPiece.x + col + dx;
                    const y = this.currentPiece.y + row + dy;
                    if (x < 0 || x >= this.cols || y >= this.rows) return true;
                    if (y >= 0 && this.grid[y][x]) return true;
                }
            }
        }
        return false;
    }
    rotate() {
        // Simple 90 deg rotation (stub)
        if (!this.currentPiece) return;
        const shape = this.currentPiece.shape;
        const newShape = shape[0].map((_, col) => shape.map(row => row[col])).reverse();
        this.currentPiece.shape = newShape;
    }
    drop() {
        while (!this.collision(0, 1)) {
            this.currentPiece.y++;
        }
        this.lockPiece();
    }
    // For renderer: get visual garbage info
    getGarbageVisual() {
        return {
            incoming: this.visualIncomingGarbage,
            outgoing: this.pendingSentGarbage,
            rising: this.garbageRisingEvent,
            riseRows: this.garbageRiseRows.length
        };
    }
    // For renderer: call per frame to update visual bar, notifications, and rising animation
    updateGarbageVisual() {
        if (this.garbageNotify.timer > 0) {
            this.garbageNotify.timer--;
            if (this.garbageNotify.timer === 0) {
                this.garbageNotify.sent = 0;
                this.garbageNotify.received = 0;
            }
        }
        if (this.garbageRisingEvent && this.garbageRiseTimer > 0) {
            this.garbageRiseTimer--;
            if (this.garbageRiseTimer === 0) {
                this.finishRisingGarbage();
            }
        }
        // Outgoing garbage visual
        if (this.pendingSentGarbage > 0) {
            this.visualOutgoingGarbage = this.pendingSentGarbage;
            this.pendingSentGarbage = 0;
        }
    }
}
if (typeof window !== 'undefined') window.TetrisGame = TetrisGame;
if (typeof module !== 'undefined' && module.exports) module.exports = TetrisGame;
})(typeof window !== 'undefined' ? window : global);
