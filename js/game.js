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
            this.lastComboWas = 0;
            this.comboScoreTable = [0, 50, 100, 150]; // [none, 1, 2, 3+]
            this.comboMilestones = [2, 3, 5, 10];
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboDisplayTimer = 0;
            this.comboMilestoneReached = false;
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
            this.incomingGarbageBarColor = '#f55';
            this.garbageNotify = { sent: 0, received: 0, timer: 0 };
            // T-Spin tracking etc ...
            this.lastMoveTSpin = null;
            this.comboActive = false;
            this.tetrisBackToBack = false;
            this.lastClearWasTetrisOrTspin = false;
            this.comboMultiplier = 0;
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            // pieces = ... <unchanged, omitted for brevity>
            this.pieces = { ...this.getPieceDefinitions() };

            this.reset();
        }

        getPieceDefinitions() {
            return {
                I: { shape: [[1,1,1,1]], color: '#29d7ff' },
                J: { shape: [[1,0,0],[1,1,1]], color: '#0e22ed' },
                L: { shape: [[0,0,1],[1,1,1]], color: '#ea8000' },
                O: { shape: [[1,1],[1,1]], color: '#ffe200' },
                S: { shape: [[0,1,1],[1,1,0]], color: '#34f000' },
                Z: { shape: [[1,1,0],[0,1,1]], color: '#fe1f1f' },
                T: { shape: [[0,1,0],[1,1,1]], color: '#a200fc' }
            };
        }

        createGrid() {
            let grid = [];
            for (let r = 0; r < this.rows; r++) {
                let row = new Array(this.cols).fill(0);
                grid.push(row);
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
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.lastComboWas = 0;
            this.comboActive = false;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboDisplayTimer = 0;
            this.comboMilestoneReached = false;
            this.comboGarbage = 0;
            this.pendingSentGarbage = 0;
            this.visualIncomingGarbage = 0;
            this.visualOutgoingGarbage = 0;
            this.garbageQueue = 0;
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
            this.garbageVisualBarTimer = 0;
            this.garbageCancelTimer = 0;
        }

        spawnPiece(forcePiece) {
            // ... (unchanged)
            // Just a demonstration, implementation omitted for brevity
        }

        rotate(dir=1) {
            // ...
        }

        collision(dx = 0, dy = 0, testShape, testX, testY) {
            // ...
        }

        step() {
            // ...
        }

        lockPiece() {
            if (!this.currentPiece) return;
            const piece = this.currentPiece;
            for (let r = 0; r < piece.shape.length; r++) {
                for (let c = 0; c < piece.shape[r].length; c++) {
                    if (piece.shape[r][c]) {
                        let row = piece.y + r;
                        let col = piece.x + c;
                        if (row >= 0 && row < this.rows && col >= 0 && col < this.cols) {
                            this.grid[row][col] = piece.color;
                        }
                    }
                }
            }
            // --- Combo System ---
            let linesCleared = this.clearLinesComboSystem();
            // Advance state: spawn new piece or game over
            if (this.isGameOver()) {
                this.gameOver = true;
            } else {
                this.spawnPiece();
            }
        }

        // --- Combo Extension ---
        // Call only from lockPiece
        clearLinesComboSystem() {
            let linesToClear = [];
            for (let r = 0; r < this.rows; r++) {
                if (this.grid[r].every(cell => cell !== 0)) {
                    linesToClear.push(r);
                }
            }
            let nCleared = linesToClear.length;
            if (nCleared > 0) {
                // Remove lines
                for (let i = 0; i < linesToClear.length; i++) {
                    let r = linesToClear[i];
                    for (let row = r; row > 0; row--) {
                        this.grid[row] = this.grid[row-1].slice();
                    }
                    this.grid[0] = new Array(this.cols).fill(0);
                }
                // Score regular points for lines
                this.updateScore(nCleared);
                // Combo system
                this.updateCombo(nCleared);
            } else {
                // Combo breaks if no clear
                if (this.comboCounter > 0) {
                    this.comboCounter = 0;
                    this.comboActive = false;
                }
            }
            return nCleared;
        }

        updateScore(lines) {
            // Basic scoring -- not combo related (unchanged)
            let points = 0;
            switch (lines) {
                case 1: points = 100; break;
                case 2: points = 300; break;
                case 3: points = 500; break;
                case 4: points = 800; break;
                default: points = 0;
            }
            this.score += points;
            this.lines += lines;
        }

        updateCombo(lines) {
            if (lines < 1) {
                // Defensive fallback, should not be called
                return;
            }
            this.comboCounter++;
            this.comboActive = true;
            if (this.comboCounter > this.maxCombo) {
                this.maxCombo = this.comboCounter;
                if (typeof window !== 'undefined') {
                    let maxComboDiv = document.getElementById('max-combo');
                    if (maxComboDiv) maxComboDiv.textContent = 'Max Combo: ' + this.maxCombo;
                }
            }
            // Scoring for Combo
            // Combo 1: +50, Combo 2: +100, Combo 3+: +150
            let comboScore = 0;
            if (this.comboCounter === 1) comboScore = this.comboScoreTable[1];
            else if (this.comboCounter === 2) comboScore = this.comboScoreTable[2];
            else if (this.comboCounter >= 3) comboScore = this.comboScoreTable[3];
            this.score += comboScore;

            // Multiplayer combo garbage (for expansion)
            if (this.isMultiplayer) {
                let addGarbage = Math.floor(this.comboCounter / 2);
                this.comboGarbage += addGarbage;
                this.notifySendGarbage(addGarbage);
            }

            // Visual/audio effect
            this.triggerComboEffect(this.comboCounter, comboScore);
        }

        triggerComboEffect(comboCount, comboScore) {
            // Display and sound only when running in browser
            if (typeof window !== 'undefined') {
                // Show effect text
                let comboEffect = document.getElementById('combo-effect');
                if (comboEffect) {
                    let type = '';
                    if (comboCount === 1) type = 'Combo!';
                    else if (comboCount === 2) type = 'Double Combo!';
                    else if (comboCount === 3) type = 'Triple Combo!';
                    else if (comboCount >= 4) type = comboCount + ' Combo!!!';
                    comboEffect.style.display = 'block';
                    comboEffect.style.color = ['#ffd700', '#00ffa0', '#00ffee', '#00fcff'][Math.min(comboCount-1,3)];
                    comboEffect.textContent = type + ' (+'+comboScore+' pts)';
                    window.setTimeout(() => {
                        if (comboEffect) comboEffect.style.display = 'none';
                    }, 1100);
                }
                // Play sound for milestone combos
                if (comboCount === 2 || comboCount === 3 || comboCount === 5 || comboCount === 10) {
                    let snd = document.getElementById('combo-sound');
                    if (snd) {
                        try { snd.currentTime = 0; snd.play(); } catch(e) {}
                    }
                }
                // Animate combo box
                let comboDiv = document.getElementById('combo');
                if (comboDiv) {
                    comboDiv.classList.add('combo-pop');
                    setTimeout(() => comboDiv.classList.remove('combo-pop'), 400);
                }
            }
        }

        notifySendGarbage(amount) {
            // Expansion: In true multiplayer would notify the other game
            // We just animate the outgoing garbage bar or show effect
        }

        // --- Stats retrieval ---
        getMaxCombo() { return this.maxCombo; }
        getCombo() { return this.comboCounter; }
        getScore() { return this.score; }
        // ... other methods as needed (isGameOver, hold, etc.)

    }
    return { TetrisGame };
}));
