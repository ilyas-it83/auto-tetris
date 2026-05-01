// game.js
(function (root, factory) {
    // Universal module definition (UMD): browser, Node.js, AMD
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        // Browser globals
        root.TetrisGame = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function () {
    // Core game class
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
            // Garbage Cancel System
            this.b2bActive = false; // Back-to-back
            this.b2bChain = 0;
            this.wasB2BLast = false;
            this.lastWasClear = false;
            // Seed for RNG holes
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.pieces = {
                I: { shape: [[1,1,1,1]], color: '#00ffff', type: 'I' },
                O: { shape: [[1,1], [1,1]], color: '#ffff00', type: 'O' },
                T: { shape: [[0,1,0], [1,1,1]], color: '#ff00ff', type: 'T' },
                S: { shape: [[0,1,1], [1,1,0]], color: '#00ff00', type: 'S' },
                Z: { shape: [[1,1,0], [0,1,1]], color: '#ff0000', type: 'Z' },
                J: { shape: [[1,0,0],[1,1,1]], color: '#0000ff', type: 'J' },
                L: { shape: [[0,0,1],[1,1,1]], color: '#ff8800', type: 'L' }
            };
        }
        createGrid() {
            let arr = [];
            for (let i = 0; i < this.rows; i++) {
                arr[i] = new Array(this.cols).fill(0);
            }
            return arr;
        }
        // Place a piece on the grid and handle combo logic
        placePiece() {
            let piece = this.currentPiece;
            if (!piece) return 0;
            for (let row = 0; row < piece.shape.length; row++) {
                for (let col = 0; col < piece.shape[row].length; col++) {
                    if (piece.shape[row][col]) {
                        let x = piece.x + col;
                        let y = piece.y + row;
                        if (y < 0) continue;
                        this.grid[y][x] = piece.color;
                    }
                }
            }
            // --- COMBO SYSTEM LOGIC START ---
            let linesCleared = this.clearLines(); // Returns how many lines cleared
            if (linesCleared > 0) {
                this.comboCounter++;
                if (this.comboCounter > this.maxCombo) {
                    this.maxCombo = this.comboCounter;
                }
                // Bonus combo points
                let comboScore = 0;
                if (this.comboCounter === 1) comboScore = this.comboScoreTable[1];
                else if (this.comboCounter === 2) comboScore = this.comboScoreTable[2];
                else if (this.comboCounter >= 3) comboScore = this.comboScoreTable[3];
                this.score += comboScore;
                // Visual/audio effect
                if (typeof document !== 'undefined') {
                    let comboDiv = document.getElementById('combo-effect');
                    if (comboDiv) {
                        comboDiv.textContent = (this.comboCounter >= 2 ? 'COMBO x' + this.comboCounter : 'Combo!');
                        comboDiv.style.display = 'block';
                        comboDiv.style.color = this.comboCounter >= 3 ? '#FFD700' : '#00ffa0';
                        comboDiv.style.animation = 'combo-burst 0.55s';
                        setTimeout(()=>{ comboDiv.style.display='none'; }, 600);
                    }
                    if (this.comboCounter >= 2) {
                        let audio = document.getElementById('combo-sound');
                        if (audio) { try { audio.currentTime = 0; audio.play(); } catch(e){} }
                    }
                }
                // Mark milestone
                if (this.comboMilestones.indexOf(this.comboCounter) >= 0) {
                    // extra visual effect could go here
                }
                // Multiplayer garbage
                if (this.isMultiplayer) {
                    let toSend = Math.floor(this.comboCounter / 2); // 1 garbage per 2 combo count
                    this.comboGarbage += toSend;
                    this.pendingSentGarbage += toSend;
                    if (toSend > 0) {
                        this.garbageNotify.sent = toSend;
                        this.garbageNotify.timer = 70; // show for a short time
                    }
                }
            } else {
                // Break combo if placed piece didn't clear lines
                if (this.comboCounter > 0) this.lastComboWas = this.comboCounter;
                this.comboCounter = 0;
                if (typeof document !== 'undefined') {
                    let comboDiv = document.getElementById('combo-effect');
                    if (comboDiv) comboDiv.style.display = 'none';
                }
            }
            // Update stats (HTML)
            if (typeof document !== 'undefined') {
                let comboBox = document.getElementById('combo');
                if (comboBox) comboBox.textContent = this.comboCounter;
                let maxCombo = document.getElementById('max-combo');
                if (maxCombo) maxCombo.textContent = 'Max Combo: ' + this.maxCombo;
            }
            // --- COMBO SYSTEM LOGIC END ---
            this.currentPiece = null; // piece is placed, clear reference
            return linesCleared;
        }
        // Clear lines and give line points
        clearLines() {
            let linesToClear = [];
            for (let row = 0; row < this.rows; row++) {
                if (this.grid[row].every(cell => cell && cell !== 'garbage')) {
                    linesToClear.push(row);
                }
            }
            let linesCleared = linesToClear.length;
            // Loop backward so splicing doesn't affect indexes
            for (let i = linesToClear.length - 1; i >= 0; i--) {
                let idx = linesToClear[i];
                this.grid.splice(idx, 1);
                this.grid.unshift(new Array(this.cols).fill(0));
            }
            if (linesCleared > 0) {
                this.lines += linesCleared;
                this.score += linesCleared * 100 * this.level;
            }
            return linesCleared;
        }
        // Dummy collision (real one in original code)
        collision(dx=0, dy=0, testShape) {
            let piece = this.currentPiece;
            if (!piece) return true;
            let shape = testShape || piece.shape;
            let px = piece.x + dx;
            let py = piece.y + dy;
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (!shape[row][col]) continue;
                    let x = px + col;
                    let y = py + row;
                    if (x < 0 || x >= this.cols || y >= this.rows) return true;
                    if (y < 0) continue;
                    if (this.grid[y][x]) return true;
                }
            }
            return false;
        }
        // ...rest of game logic
        reset() {
            this.grid = this.createGrid();
            this.score = 0;
            this.lines = 0;
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.comboGarbage = 0;
            this.pendingSentGarbage = 0;
            this.garbageQueue = 0;
            this.level = 1;
            this.gameOver = false;
            this.paused = false;
            this.currentPiece = null;
            this.nextPiece = null;
            if (typeof document !== 'undefined') {
                let combo = document.getElementById('combo');
                if (combo) combo.textContent = '0';
                let maxCombo = document.getElementById('max-combo');
                if (maxCombo) maxCombo.textContent = 'Max Combo: 0';
            }
        }
    }
    return TetrisGame;
}));
