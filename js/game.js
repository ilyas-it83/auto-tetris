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
        this.comboEffectTimer = 0;
        this.comboEffectType = '';
        this.comboDisplayTimer = 0;
        this.comboMilestoneReached = false;
        this.comboGarbage = 0;
        this.garbageNotify = { sent: 0, received: 0, timer: 0 };
    }
    randomPiece() {
        var keys = Object.keys(this.pieces);
        var type = keys[Math.floor(Math.random() * keys.length)];
        var piece = JSON.parse(JSON.stringify(this.pieces[type]));
        piece.x = Math.floor(this.cols/2) - Math.ceil(piece.shape[0].length/2);
        piece.y = 0;
        piece.shape = piece.shape.slice();
        return piece;
    }
    rotate(dir=1) {
        if(!this.currentPiece) return;
        let shape = this.currentPiece.shape;
        let newShape = [];
        var rows = shape.length, cols = shape[0].length;
        for (var c = 0; c < cols; c++) {
            newShape[c] = [];
            for (var r = 0; r < rows; r++) {
                newShape[c][dir ? r : rows - r -1] = shape[dir ? rows - r -1 : r][c];
            }
        }
        this.currentPiece.shape = newShape;
    }
    collision(dx=0, dy=0) {
        if (!this.currentPiece) return false;
        var x = this.currentPiece.x + dx;
        var y = this.currentPiece.y + dy;
        var shape = this.currentPiece.shape;
        for (var row = 0; row < shape.length; row++) {
            for (var col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    var gridX = x + col;
                    var gridY = y + row;
                    if (gridY < 0 || gridY >= this.rows || gridX < 0 || gridX >= this.cols)
                        return true;
                    if (this.grid[gridY][gridX])
                        return true;
                }
            }
        }
        return false;
    }
    lockPiece() {
        if (!this.currentPiece) return;
        var shape = this.currentPiece.shape;
        for (var row = 0; row < shape.length; row++) {
            for (var col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    var gridX = this.currentPiece.x + col;
                    var gridY = this.currentPiece.y + row;
                    if (gridY >= 0 && gridY < this.rows && gridX >= 0 && gridX < this.cols) {
                        this.grid[gridY][gridX] = this.currentPiece.color;
                    }
                }
            }
        }
        let linesCleared = this.clearLines();
        this.handleCombo(linesCleared);
        if(this.isMultiplayer && linesCleared > 0) {
            this.sendComboGarbage();
        }
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.randomPiece();
        if(this.collision()) {
            this.gameOver = true;
        }
    }
    clearLines() {
        let lines = 0;
        let newGrid = [];
        for (let row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell !== 0)) {
                lines++;
            } else {
                newGrid.push(this.grid[row]);
            }
        }
        while (newGrid.length < this.rows) {
            let arr=[];
            for(var col=0;col<this.cols;col++) arr.push(0);
            newGrid.unshift(arr);
        }
        this.grid = newGrid;
        this.lines += lines;
        if (lines > 0) {
            this.score += lines * 100;
        }
        return lines;
    }
    handleCombo(linesCleared) {
        // Combo logic: only advances when linesCleared > 0, else resets
        if (linesCleared > 0) {
            this.comboCounter++;
            // Combo scoring
            let comboScore = 0;
            if (this.comboCounter === 1) comboScore = this.comboScoreTable[1];
            else if (this.comboCounter === 2) comboScore = this.comboScoreTable[2];
            else if (this.comboCounter >= 3) comboScore = this.comboScoreTable[3];
            this.score += comboScore;
            this.lastComboWas = this.comboCounter;
            if (this.comboCounter > this.maxCombo) {
                this.maxCombo = this.comboCounter;
            }
            // Visual/audio feedback
            this.comboEffectTimer = 28;
            this.comboEffectType = this.getComboEffectType(this.comboCounter);
            this.comboMilestoneReached = this.comboMilestones.includes(this.comboCounter);
            this.comboDisplayTimer = 20;
            // Audio
            if (typeof window !== 'undefined' && typeof document !== 'undefined') {
                let audio = document.getElementById('combo-sound');
                if (audio) {
                    audio.currentTime = 0;
                    audio.play();
                }
            }
        } else {
            if (this.comboCounter > 0) {
                this.comboBreak = true;
            }
            this.comboCounter = 0;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboMilestoneReached = false;
            this.comboDisplayTimer = 0;
        }
    }
    getComboEffectType(comboCount) {
        if (this.comboMilestones.includes(comboCount)) {
            return 'Milestone!';
        }
        if (comboCount === 1) return 'Combo x1!';
        if (comboCount === 2) return 'Combo x2!';
        if (comboCount === 3) return 'Combo x3!';
        if (comboCount >= 4) return 'Combo x' + comboCount + '!';
        return '';
    }
    sendComboGarbage() {
        // Multiplayer: 1 garbage per 2 combo count (total, not per piece)
        let garbage = Math.floor(this.comboCounter / 2);
        this.comboGarbage = garbage;
        this.pendingSentGarbage = garbage;
        if(garbage > 0) {
            this.garbageNotify.sent = garbage;
            this.garbageNotify.timer = 18;
        }
    }
    updateComboUI() {
        if (typeof document !== 'undefined' && document) {
            let combo = document.getElementById('combo');
            if (combo) combo.textContent = this.comboCounter;
            let maxCombo = document.getElementById('max-combo');
            if (maxCombo) maxCombo.textContent = 'Max Combo: ' + this.maxCombo;
        }
    }
    updateStatsUI() {
        if (typeof document !== 'undefined' && document) {
            let score = document.getElementById('score');
            if (score) score.textContent = this.score;
            let lines = document.getElementById('lines');
            if (lines) lines.textContent = 'Lines: ' + this.lines;
            let level = document.getElementById('level');
            if (level) level.textContent = 'Level: ' + this.level;
        }
    }
    tickEffects() {
        if (this.comboEffectTimer > 0) {
            this.comboEffectTimer--;
        }
        if(this.comboDisplayTimer>0) {
            this.comboDisplayTimer--;
        }
        if (this.garbageNotify.timer > 0) {
            this.garbageNotify.timer--;
            if(this.garbageNotify.timer === 0) {
                this.garbageNotify.sent = 0;
            }
        }
    }
    pieceStats() {
        return {
            combo: this.comboCounter,
            maxCombo: this.maxCombo,
            score: this.score
        };
    }
}
// Expose to both browser (window) and Node.js (global)
if (typeof module !== "undefined" && module.exports) {
    module.exports = TetrisGame;
} else {
    global.TetrisGame = TetrisGame;
}
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
