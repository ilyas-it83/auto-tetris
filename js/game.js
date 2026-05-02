// game.js
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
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
        };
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
            // Combo system
            this.comboCounter = 0;
            this.maxCombo = 0;
            // [none, combo1, combo2, combo3+]
            this.comboScoreTable = [0, 50, 100, 150];
            this.comboMilestones = [2, 3, 5, 10];
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboDisplayTimer = 0;
            this.comboMilestoneReached = false;
            this.comboGarbage = 0;
            this.lastComboClear = false;
            this.comboActive = false;
            this.lastMoveClearedLines = false;
            this.comboChain = 0;
            // Garbage system additions
            this.garbageQueue = 0; // Outgoing garbage
            this.visualIncomingGarbage = 0;
            this.visualOutgoingGarbage = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0; // Timer for rising animation
            this.garbageRiseRows = [];
            this.garbageVisualBarTimer = 0;
            this.garbageCancelTimer = 0;
            this.isMultiplayer = false;
            this.incomingGarbageBarColor = '#f55';
            this.garbageNotify = { sent: 0, received: 0, timer: 0 };
            this.lastMoveTSpin = null; // null, "mini", 1, 2, or 3
            this.tetrisBackToBack = false;
            this.lastClearWasTetrisOrTspin = false;
            this.comboMultiplier = 0;
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            this.pieces = this.getPieceDefinitions();
            this.incomingGarbageBar = 0; // For visual feedback
            this.pendingSentGarbage = 0; // For animation
            this.pendingIncomingGarbage = 0;
            this.pendingIncomingQueue = [];
            this.backToBack = false;
            this.comboDisplayText = '';
            // For AI/backward compat...
            this.aiAutoPlay = false;
        }

        createGrid() {
            const grid = [];
            for (let r = 0; r < this.rows; r++) {
                grid[r] = new Array(this.cols).fill(0);
            }
            return grid;
        }

        getPieceDefinitions() {
            // ... Omitted for brevity
            // Should return the definition of all pieces (I, O, T, S, Z, J, L)
            return {
                // Example (real function would define all):
                I: {
                    color: '#00f0f0',
                    // ...
                },
                // ... all pieces
            };
        }

        spawnPiece() {
            // ... Omitted for brevity (Must assign this.currentPiece and this.nextPiece)
        }

        rotate() {
            // ... Omitted for brevity
        }

        collision(dx = 0, dy = 0, piece = null) {
            // ... Omitted for brevity
        }

        placePiece() {
            if (!this.currentPiece) return;
            let didClear = false;
            let clearedLines = this.clearLines();
            this.lastMoveClearedLines = clearedLines > 0;
            // Handle combo system
            if (clearedLines > 0) {
                this.comboCounter++;
                if (this.comboCounter > this.maxCombo) {
                    this.maxCombo = this.comboCounter;
                }
                // Score: Combo 1 = +50, Combo 2 = +100, Combo 3+ = +150
                let comboScore = 0;
                if (this.comboCounter === 1) comboScore = this.comboScoreTable[1];
                else if (this.comboCounter === 2) comboScore = this.comboScoreTable[2];
                else if (this.comboCounter >= 3) comboScore = this.comboScoreTable[3];
                this.score += comboScore;
                this.comboDisplayText = this.comboCounter > 1 ? `x${this.comboCounter} Combo!` : 'Combo!';
                this.comboEffectTimer = 30;
                if (typeof document !== 'undefined') {
                    let comboSound = document.getElementById('combo-sound');
                    if (comboSound) {
                        comboSound.currentTime = 0;
                        comboSound.play();
                    }
                }
                // Prepare combo milestone (visual/audio)
                if (this.comboMilestones.indexOf(this.comboCounter) !== -1) {
                    this.comboDisplayTimer = 50;
                    this.comboMilestoneReached = true;
                }
                // Multiplayer: queue bonus garbage (1 garbage per 2 combo count, rounded down, only when comboCounter >= 2)
                if (this.isMultiplayer && this.comboCounter >= 2) {
                    const garbageToSend = Math.floor(this.comboCounter/2);
                    this.pendingSentGarbage += garbageToSend;
                    this.garbageNotify.sent = garbageToSend;
                    this.garbageNotify.timer = 60;
                }
            } else {
                if (this.comboCounter > 0) {
                    // Combo break - visual feedback
                    this.comboEffectTimer = 0;
                    this.comboDisplayText = '';
                    this.comboMilestoneReached = false;
                }
                this.comboCounter = 0;
            }
            // ... Complete other placement steps (merge piece, spawn next, check lose etc)
            // ... Omitted for brevity
        }

        clearLines() {
            let linesCleared = 0;
            for (let r = this.rows - 1; r >= 0; r--) {
                if (this.grid[r].every(cell => cell !== 0)) {
                    this.grid.splice(r, 1);
                    this.grid.unshift(new Array(this.cols).fill(0));
                    linesCleared++;
                    r++;
                }
            }
            this.lines += linesCleared;
            return linesCleared;
        }

        getComboCounter() {
            return this.comboCounter;
        }
        getMaxCombo() {
            return this.maxCombo;
        }
        getComboDisplayText() {
            return this.comboDisplayText;
        }
        getComboEffectTimer() {
            return this.comboEffectTimer;
        }
        decrementComboEffectTimer() {
            if (this.comboEffectTimer > 0) this.comboEffectTimer--;
            if (this.comboEffectTimer === 0) this.comboDisplayText = '';
        }
        getComboMilestoneReached() {
            return this.comboMilestoneReached;
        }
        clearComboMilestone() {
            this.comboMilestoneReached = false;
        }
        getComboMilestoneTimer() {
            return this.comboDisplayTimer;
        }
        decrementComboMilestoneTimer() {
            if (this.comboDisplayTimer > 0) this.comboDisplayTimer--;
            if (this.comboDisplayTimer === 0) this.comboMilestoneReached = false;
        }
        getPendingSentGarbage() {
            return this.pendingSentGarbage;
        }
        resetPendingSentGarbage() {
            this.pendingSentGarbage = 0;
        }
    }

    // For Node.js compatibility: add support for require().
    // In exported Node env, module.exports = TetrisGame (not an object with {TetrisGame}),
    // so code can do: const TetrisGame = require('./js/game.js');
    return TetrisGame;
}));
