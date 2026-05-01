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
        this.garbageQueue = 0;
        this.pendingSentGarbage = 0;
        this.visualIncomingGarbage = 0;
        this.visualOutgoingGarbage = 0;
        this.garbageRisingEvent = false;
        this.garbageRiseTimer = 0;
        this.garbageRiseRows = [];
        this.garbageVisualBarTimer = 0;
        this.garbageCancelTimer = 0;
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
        this.garbageRisingEvent = false;
        this.garbageRiseTimer = 0;
        this.garbageRiseRows = [];
        this.garbageVisualBarTimer = 0;
        this.garbageCancelTimer = 0;
    }
    randomPiece() {
        let keys = Object.keys(this.pieces);
        let type = keys[Math.floor(Math.random() * keys.length)];
        return this.makePiece(type);
    }
    makePiece(type) {
        let piece = this.pieces[type];
        let shape = JSON.parse(JSON.stringify(piece.shape));
        return {
            shape: shape,
            color: piece.color,
            type: type,
            x: Math.floor((this.cols - shape[0].length) / 2),
            y: 0,
            rotation: 0
        };
    }
    collision(dx = 0, dy = 0, testShape = null, testX = null, testY = null) {
        // Standard collision detection
        let shape = testShape || this.currentPiece.shape;
        let x = testX !== null ? testX : this.currentPiece.x;
        let y = testY !== null ? testY : this.currentPiece.y;
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (!shape[row][col]) continue;
                let nx = x + col + dx;
                let ny = y + row + dy;
                if (nx < 0 || nx >= this.cols || ny >= this.rows) return true;
                if (ny >= 0 && this.grid[ny][nx]) return true;
            }
        }
        return false;
    }
    rotate() {
        let oldShape = this.currentPiece.shape;
        let newShape = [];
        let len = oldShape.length;
        let wid = oldShape[0].length;
        for (let col = 0; col < wid; col++) {
            let newRow = [];
            for (let row = len - 1; row >= 0; row--) {
                newRow.push(oldShape[row][col]);
            }
            newShape.push(newRow);
        }
        if (!this.collision(0, 0, newShape)) {
            this.currentPiece.shape = newShape;
        }
    }
    dropPiece() {
        // Place piece and handle line clears and combos
        let piece = this.currentPiece;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    let gridY = piece.y + row;
                    let gridX = piece.x + col;
                    if (gridY >= 0 && gridY < this.rows && gridX >= 0 && gridX < this.cols) {
                        this.grid[gridY][gridX] = piece.color;
                    }
                }
            }
        }
        // Line clear and combo logic
        let rowsCleared = this.checkLineClear();
        if (rowsCleared > 0) {
            this.lines += rowsCleared;
            this.score += rowsCleared * 100;
            // Combo system
            this.comboCounter++;
            if (this.comboCounter > this.maxCombo) {
                this.maxCombo = this.comboCounter;
            }
            // Combo scoring
            let comboScore = this.comboScoreTable[
                this.comboCounter >= 3 ? 3 : this.comboCounter
            ];
            if (comboScore > 0) {
                this.score += comboScore;
                this.comboDisplayEffect(comboScore, this.comboCounter);
                this.playComboSound();
            }
            // Multiplayer bonus garbage
            if (this.isMultiplayer && this.comboCounter > 1) {
                this.comboGarbage = Math.floor(this.comboCounter / 2);
                this.sendComboGarbage(this.comboGarbage);
            }
        } else {
            // Combo break
            if (this.comboCounter > 0) {
                this.comboBreak = true;
            }
            this.comboCounter = 0;
        }
        this.updateComboUI();
        // Next piece
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.randomPiece();
        // Check game over
        if (this.collision()) {
            this.gameOver = true;
        }
    }
    checkLineClear() {
        let rowsCleared = 0;
        for (let row = this.rows - 1; row >= 0; row--) {
            if (this.grid[row].every(cell => cell)) {
                this.grid.splice(row, 1);
                this.grid.unshift(Array(this.cols).fill(0));
                rowsCleared++;
                row++; // check same row again since it shifted
            }
        }
        return rowsCleared;
    }
    updateComboUI() {
        // Compatible with browser and testing environment
        if (typeof document !== 'undefined') {
            let comboDiv = document.getElementById ? document.getElementById('combo') : null;
            if (comboDiv) {
                comboDiv.textContent = this.comboCounter;
            }
            let maxComboDiv = document.getElementById ? document.getElementById('max-combo') : null;
            if (maxComboDiv) {
                maxComboDiv.textContent = 'Max Combo: ' + this.maxCombo;
            }
        }
    }
    comboDisplayEffect(comboScore, comboCount) {
        // Compatible with browser and testing environment
        if (typeof document !== 'undefined') {
            let effectDiv = document.getElementById ? document.getElementById('combo-effect') : null;
            if (effectDiv) {
                effectDiv.style.display = 'block';
                let txt = '';
                if (comboCount >= 3) {
                    txt = 'COMBO x' + comboCount + '! +' + comboScore + 'pts';
                } else {
                    txt = 'Combo! +' + comboScore + 'pts';
                }
                effectDiv.textContent = txt;
                // Visual milestone
                if (this.comboMilestones.indexOf(comboCount) !== -1) {
                    effectDiv.style.color = '#ffd700';
                    effectDiv.style.textShadow = '0 0 18px #ff0,1px 1px 10px #222';
                } else {
                    effectDiv.style.color = '#00ffa0';
                    effectDiv.style.textShadow = '0 0 8px #ffd700,2px 2px 8px #222';
                }
                if (effectDiv.style && typeof effectDiv.style.display !== 'undefined') {
                    setTimeout(function() {
                        effectDiv.style.display = 'none';
                    }, 1200);
                }
            }
        }
        this.comboEffectTimer = 24;
    }
    playComboSound() {
        // Compatible with browser and testing environment
        if (typeof document !== 'undefined') {
            let snd = document.getElementById ? document.getElementById('combo-sound') : null;
            if (snd && typeof snd.play === 'function') {
                snd.currentTime = 0;
                snd.play();
            }
        }
    }
    sendComboGarbage(lines) {
        // For multiplayer: send bonus garbage lines
        this.pendingSentGarbage += lines;
        // Visual feedback could be implemented here...
    }
    getComboScore() {
        return this.comboScoreTable[
            this.comboCounter >= 3 ? 3 : this.comboCounter
        ];
    }
    // Other game logic unchanged...
}
// Export for global
if (typeof global !== 'undefined') {
    global.TetrisGame = TetrisGame;
}
else if (typeof window !== 'undefined') {
    window.TetrisGame = TetrisGame;
}
else {
    this.TetrisGame = TetrisGame;
}
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
