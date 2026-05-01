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
        this.comboCounter = 0;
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
        this.garbageNotify = { sent: 0, received: 0, timer: 0 };
        this.garbageRisingEvent = false;
        this.garbageRiseRows = [];
        this.garbageRiseTimer = 0;
        this.garbageVisualBarTimer = 0;
        this.comboGarbage = 0;
        this.lastClearType = null;
        this.lastWasTSpin = false;
        this.lastWasMini = false;
        this.garbageComboMultiplier = 0;
        this.combo = 0;
        // ... initialize other gameplay state
    }
    randomPiece() {
        const keys = Object.keys(this.pieces);
        const type = keys[Math.floor(Math.random()*keys.length)];
        const base = this.pieces[type];
        let shape = [];
        for (let row = 0; row < base.shape.length; row++) {
            shape[row] = [];
            for (let col = 0; col < base.shape[row].length; col++) {
                shape[row][col] = base.shape[row][col];
            }
        }
        return {
            shape: shape,
            color: base.color,
            type: base.type,
            x: Math.floor((this.cols - shape[0].length) / 2),
            y: 0
        };
    }
    // --- TETRIS LOGIC OMITTED FOR BREVITY ---
    // --- GARBAGE LOGIC BELOW ---

    // Calculate garbage lines to send
    calculateSentGarbage(clearType, linesCleared, tSpinType, comboCount) {
        let garbage = 0;
        // Standard clears
        if (tSpinType === null) {
            // Not a T-spin
            if (linesCleared === 2) garbage = 1;
            else if (linesCleared === 3) garbage = 2;
            else if (linesCleared === 4) garbage = 4;
        } else {
            // T-spin bonuses
            if (tSpinType === 'mini') garbage = 1;
            else if (tSpinType === 'single') garbage = 2;
            else if (tSpinType === 'double') garbage = 4;
            else if (tSpinType === 'triple') garbage = 6;
        }
        // Combo multiplier (for consecutive clears)
        if (comboCount > 0 && garbage > 0) {
            garbage += Math.floor(comboCount / 2);
        }
        // Cancel garbage with back-to-back clears
        // (For simplicity, back-to-back means double/triple/quad or consecutive T-spins)
        if ((linesCleared === 4 || tSpinType === 'double' || tSpinType === 'triple') && this.garbageQueue > 0) {
            // Cancel as much as sent
            const cancel = Math.min(this.garbageQueue, garbage);
            this.garbageQueue -= cancel;
            // Notification for canceled garbage
            this.visualIncomingGarbage = this.garbageQueue;
            garbage = Math.max(0, garbage - cancel);
        }
        return garbage;
    }

    // Add garbage lines to the board
    receiveGarbageLines(num) {
        if (num <= 0) return;
        this.garbageRisingEvent = true;
        this.garbageRiseRows = [];
        for (let n = 0; n < num; n++) {
            // Make new row with random hole
            let row = Array(this.cols).fill('garbage');
            let hole = Math.floor(Math.random() * this.cols);
            row[hole] = 0;
            this.garbageRiseRows.push(row);
        }
        this.garbageRiseTimer = 24; // ticks for animation
        this.visualIncomingGarbage = num;
        this.garbageNotify.received = num;
        this.garbageNotify.timer = 30; // show notification
    }

    // Apply rising animation step
    applyGarbageRise() {
        if (!this.garbageRisingEvent || this.garbageRiseRows.length === 0) return;
        if (this.garbageRiseTimer > 0) {
            this.garbageRiseTimer--;
        }
        if (this.garbageRiseTimer === 0) {
            for (let rs of this.garbageRiseRows) {
                this.grid.shift();
                this.grid.push(rs);
            }
            this.garbageRisingEvent = false;
            this.garbageRiseRows = [];
            this.visualIncomingGarbage = 0;
        }
    }
    // Queue for incoming garbage lines
    queueIncomingGarbage(num) {
        this.garbageQueue += num;
        this.visualIncomingGarbage = this.garbageQueue;
        this.garbageNotify.received = num;
        this.garbageNotify.timer = 30;
    }
    // Visual bar update
    updateGarbageVisualBar() {
        if (this.garbageNotify.timer > 0) this.garbageNotify.timer--;
        if (this.garbageVisualBarTimer > 0) this.garbageVisualBarTimer--;
    }
    // After line clears, send garbage
    handleLineClear(clearType, linesCleared, tSpinType, comboCount) {
        // Calculate outgoing garbage
        let sent = this.calculateSentGarbage(clearType, linesCleared, tSpinType, comboCount);
        if (sent > 0) {
            this.pendingSentGarbage = sent;
            this.visualOutgoingGarbage = sent;
            this.garbageNotify.sent = sent;
            this.garbageNotify.timer = 30;
            // In multiplayer, here you would: send sent to opponent
        }
    }
    // Singleplayer: simulate incoming garbage
    simulateIncomingGarbage() {
        if (Math.random() < 0.015 && !this.garbageRisingEvent) {
            this.queueIncomingGarbage(Math.floor(Math.random() * 2) + 1);
        }
        if (this.garbageQueue > 0 && !this.garbageRisingEvent && Math.random() < 0.06) {
            this.receiveGarbageLines(this.garbageQueue);
            this.garbageQueue = 0;
        }
    }
    // Main update called each tick
    update() {
        this.applyGarbageRise();
        this.updateGarbageVisualBar();
        this.simulateIncomingGarbage();
    }
    // --- end garbage logic ---
    // --- QUOTE: Other methods (move, rotate, collision, etc.) unchanged ---
}
if (typeof window !== 'undefined') window.TetrisGame = TetrisGame;
if (typeof module !== 'undefined' && module.exports) module.exports = TetrisGame;
})(typeof window !== 'undefined' ? window : global);
