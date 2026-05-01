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
        this.currentPiece = null;
        this.nextPiece = null;
        this.gameOver = false;
        this.comboCounter = 0;
        this.maxCombo = 0;
        this.comboBreak = false;
        this.lastComboWas = 0;
        this.comboEffectTimer = 0;
        this.comboEffectType = '';
        this.comboDisplayTimer = 0;
        this.comboMilestoneReached = false;
        this.comboGarbage = 0;
        // Other resets as needed
    }
    // Place the current piece
    placePiece() {
        var piece = this.currentPiece;
        if (!piece) return;
        for (var row = 0; row < piece.shape.length; row++) {
            for (var col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    var gridX = piece.x + col;
                    var gridY = piece.y + row;
                    if (gridY >= 0 && gridY < this.rows && gridX >= 0 && gridX < this.cols) {
                        this.grid[gridY][gridX] = piece.color;
                    }
                }
            }
        }
        // Check for line clears
        var cleared = this.clearLines();

        // Combo system (this logic MUST work without DOM)
        if (cleared > 0) {
            this.comboCounter++;
            if (this.comboCounter > this.maxCombo) this.maxCombo = this.comboCounter;
            this.lastComboWas = this.comboCounter;
            this.comboBreak = false;
            // Combo score
            var comboScore = 0;
            if (this.comboCounter === 1) comboScore = this.comboScoreTable[1];
            else if (this.comboCounter === 2) comboScore = this.comboScoreTable[2];
            else if (this.comboCounter >= 3) comboScore = this.comboScoreTable[3];
            this.score += comboScore;
            // Combo effect
            this.comboEffectTimer = 32; // 32 frames
            this.comboEffectType = 'combo';
            this.comboDisplayTimer = 36;
            // Combo milestone
            if (this.comboMilestones.indexOf(this.comboCounter) !== -1) {
                this.comboMilestoneReached = true;
                this.comboEffectType = 'milestone';
            } else {
                this.comboMilestoneReached = false;
            }
            // Play sound ONLY if document exists
            if (typeof document !== 'undefined') {
                var snd = document.getElementById('combo-sound');
                if (snd) { snd.currentTime = 0; snd.play(); }
            }
            // Multiplayer: send garbage
            if (this.isMultiplayer) {
                var g = Math.floor(this.comboCounter/2);
                if (g > 0) {
                    this.comboGarbage += g;
                    this.sendComboGarbage(g);
                }
            }
        } else {
            if (this.comboCounter > 0) {
                this.comboBreak = true;
            }
            this.comboCounter = 0;
            this.comboMilestoneReached = false;
            this.comboDisplayTimer = 0;
        }

        // Game stats update (only if DOM exists; test in node won't break)
        this.updateStatsPanel();
        // New piece logic (browser only)
        if (typeof this.spawnNewPiece === 'function') this.spawnNewPiece();
    }
    clearLines() {
        var full = [];
        for (var r = 0; r < this.rows; r++) {
            if (this.grid[r].every(cell => cell)) {
                full.push(r);
            }
        }
        for (var i = 0; i < full.length; i++) {
            this.grid.splice(full[i], 1);
            this.grid.unshift(new Array(this.cols).fill(0));
        }
        this.lines += full.length;
        return full.length;
    }
    updateStatsPanel() {
        if (typeof document === 'undefined') return;
        var scoreBox = document.getElementById('score');
        if (scoreBox) scoreBox.innerText = this.score;
        var linesBox = document.getElementById('lines');
        if (linesBox) linesBox.innerText = 'Lines: ' + this.lines;
        var maxComboBox = document.getElementById('max-combo');
        if (maxComboBox) maxComboBox.innerText = 'Max Combo: ' + this.maxCombo;
        var comboBox = document.getElementById('combo');
        if (comboBox) comboBox.innerText = this.comboCounter;
    }
    sendComboGarbage(lines) {
        this.pendingSentGarbage += lines;
    }
    getCombo() { return this.comboCounter; }
    getMaxCombo() { return this.maxCombo; }
    getComboScore() {
        if (this.comboCounter === 1) return this.comboScoreTable[1];
        if (this.comboCounter === 2) return this.comboScoreTable[2];
        if (this.comboCounter >= 3) return this.comboScoreTable[3];
        return 0;
    }
    wasComboMilestone() { return this.comboMilestoneReached; }
    getComboEffectType() { return this.comboEffectType; }
    getComboDisplayTimer() { return this.comboDisplayTimer; }
    decrementComboDisplayTimer() { if (this.comboDisplayTimer > 0) this.comboDisplayTimer--; }
    getComboEffectTimer() { return this.comboEffectTimer; }
    decrementComboEffectTimer() { if (this.comboEffectTimer > 0) this.comboEffectTimer--; }
}
return TetrisGame;
}));
