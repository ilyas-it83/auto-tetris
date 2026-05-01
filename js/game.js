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
    // Helper functions for PRNG (random holes)
    function mulberry32(a) {
        return function() {
            var t = a += 0x6D2B79F5;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        }
    }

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
            this.comboScoreTable = [0, 50, 100, 150]; // index: [none, 1, 2, 3+]
            this.comboMilestones = [2, 3, 5, 10];
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboDisplayTimer = 0;
            this.comboMilestoneReached = false;
            // Multiplayer combo garbage
            this.comboGarbage = 0;
            // Garbage System
            this.garbageQueue = 0; // lines pending arrival
            this.pendingSentGarbage = 0;
            this.visualIncomingGarbage = 0; // UI bar
            this.visualOutgoingGarbage = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
            this.garbageVisualBarTimer = 0;
            this.garbageCancelTimer = 0;
            this.isMultiplayer = false;
            this.incomingGarbageBarColor = '#f55';
            this.garbageNotify = { sent: 0, received: 0, timer: 0 };
            // T-Spin tracking
            this.lastMoveTSpin = null;
            this.comboActive = false;
            this.tetrisBackToBack = false;
            this.lastClearWasTetrisOrTspin = false;
            this.comboMultiplier = 0;
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            this.pieces = { ...this.getPieceDefinitions() };
            this.reset();
        }

        getPieceDefinitions() {
            return {
                I: { shape: [[1,1,1,1]], color: '#17d6f8' },
                O: { shape: [[1,1],[1,1]], color: '#f1e42b' },
                T: { shape: [[0,1,0],[1,1,1]], color: '#a954fa' },
                S: { shape: [[0,1,1],[1,1,0]], color: '#4ae34a' },
                Z: { shape: [[1,1,0],[0,1,1]], color: '#ff4444' },
                J: { shape: [[1,0,0],[1,1,1]], color: '#335eb3' },
                L: { shape: [[0,0,1],[1,1,1]], color: '#fb9600' }
            };
        }

        createGrid() {
            let grid = [];
            for (let row = 0; row < this.rows; row++) {
                grid.push(new Array(this.cols).fill(0));
            }
            return grid;
        }

        reset() {
            this.grid = this.createGrid();
            this.score = 0;
            this.lines = 0;
            this.level = 1;
            this.gameOver = false;
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.comboActive = false;
            this.comboGarbage = 0;
            this.currentPiece = this.spawnPiece();
            this.nextPiece = this.spawnPiece();
        }

        spawnPiece() {
            const keys = Object.keys(this.pieces);
            const key = keys[Math.floor(Math.random() * keys.length)];
            const def = this.pieces[key];
            let piece = {
                shape: JSON.parse(JSON.stringify(def.shape)),
                color: def.color,
                x: Math.floor(this.cols / 2) - Math.ceil(def.shape[0].length / 2),
                y: 0,
                type: key,
                rotation: 0
            };
            return piece;
        }

        collision(dx = 0, dy = 0) {
            const { shape, x, y } = this.currentPiece;
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col]) {
                        let px = x + col + dx;
                        let py = y + row + dy;
                        if (
                            px < 0 || px >= this.cols || py >= this.rows ||
                            (py >= 0 && this.grid[py][px])
                        ) {
                            return true;
                        }
                    }
                }
            }
            return false;
        }

        rotate() {
            const { shape } = this.currentPiece;
            const rotated = [];
            for (let col = 0; col < shape[0].length; col++) {
                let rowArr = [];
                for (let row = shape.length - 1; row >= 0; row--) {
                    rowArr.push(shape[row][col]);
                }
                rotated.push(rowArr);
            }
            this.currentPiece.shape = rotated;
            this.currentPiece.rotation = (this.currentPiece.rotation + 1) % 4;
        }

        step() {
            if (this.gameOver) return;
            if (!this.currentPiece) return;
            if (!this.collision(0, 1)) {
                this.currentPiece.y++;
            } else {
                this.lockPiece();
                this.clearLinesAndCombo();
                this.currentPiece = this.nextPiece;
                this.nextPiece = this.spawnPiece();
                if (this.collision()) {
                    this.gameOver = true;
                }
            }
        }

        lockPiece() {
            const { shape, x, y, color } = this.currentPiece;
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col]) {
                        let px = x + col;
                        let py = y + row;
                        if (py >= 0 && px >= 0 && px < this.cols && py < this.rows) {
                            this.grid[py][px] = color;
                        }
                    }
                }
            }
        }

        clearLinesAndCombo() {
            let linesCleared = 0;
            let clearedRows = [];
            for (let row = 0; row < this.rows; row++) {
                if (this.grid[row].every(cell => cell)) {
                    clearedRows.push(row);
                }
            }
            linesCleared = clearedRows.length;
            if (linesCleared > 0) {
                for (let i = 0; i < clearedRows.length; i++) {
                    this.grid.splice(clearedRows[i]-i, 1);
                    this.grid.unshift(new Array(this.cols).fill(0));
                }
                this.lines += linesCleared;
                this.score += this.getLineClearScore(linesCleared);
                // Combo system
                this.incrementCombo(linesCleared);
            } else {
                this.breakCombo(); // piece placed without clearing lines
            }
        }

        getLineClearScore(linesCleared) {
            // Classic scoring for singles/doubles/triples/tetris
            const scores = [0, 100, 200, 400, 800];
            return scores[linesCleared] || 0;
        }

        incrementCombo(linesCleared) {
            // Combo criteria: consecutive clears, reset if any placement without clearing
            this.comboCounter++;
            if (this.comboCounter > this.maxCombo) {
                this.maxCombo = this.comboCounter;
            }
            // Scoring
            let comboScore = 0;
            if (this.comboCounter === 1) comboScore = this.comboScoreTable[1];
            else if (this.comboCounter === 2) comboScore = this.comboScoreTable[2];
            else if (this.comboCounter >= 3) comboScore = this.comboScoreTable[3];
            this.score += comboScore;
            // Multiplayer garbage
            if (this.isMultiplayer) {
                let garbageToSend = Math.floor(this.comboCounter / 2); // 1 garbage per 2 combos
                this.pendingSentGarbage += garbageToSend;
                this.visualOutgoingGarbage = garbageToSend;
            }
            // Visual/audio feedback
            this.triggerComboEffect();
        }

        breakCombo() {
            if (this.comboCounter > 0) {
                this.comboCounter = 0;
            }
        }

        triggerComboEffect() {
            // Show combo popup, audio for milestones
            let combo = this.comboCounter;
            // Visual Feedback: popup for combos >=2
            if (typeof document !== 'undefined') {
                let comboElem = document.getElementById('combo-effect');
                if (comboElem) {
                    comboElem.textContent = combo >= 2 ? 'Combo x' + combo + '!' : '';
                    comboElem.className = (combo >= 2) ? 'combo-pop' : '';
                    comboElem.style.display = (combo >= 2) ? 'block' : 'none';
                    setTimeout(() => {
                        comboElem.style.display = 'none';
                        comboElem.className = '';
                    }, 600);
                }
            }
            // Audio Feedback: milestones
            if (combo >= 2) {
                if (typeof document !== 'undefined') {
                    let sound = document.getElementById('combo-sound');
                    if (sound) {
                        sound.currentTime = 0;
                        sound.play();
                    }
                }
            }
        }

        getCombo() {
            return this.comboCounter;
        }
        getMaxCombo() {
            return this.maxCombo;
        }
        getComboScore() {
            if (this.comboCounter === 1) return this.comboScoreTable[1];
            else if (this.comboCounter === 2) return this.comboScoreTable[2];
            else if (this.comboCounter >= 3) return this.comboScoreTable[3];
            return 0;
        }
        getPendingComboGarbage() {
            if (this.isMultiplayer) {
                return Math.floor(this.comboCounter / 2);
            }
            return 0;
        }
    }

    return TetrisGame;
}));
