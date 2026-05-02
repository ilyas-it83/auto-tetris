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
            // --- Garbage system additions ---
            this.pendingIncomingQueue = [];
            this.pendingIncomingGarbage = 0;
            this.visualIncomingGarbage = 0;
            this.visualOutgoingGarbage = 0;
            this.garbageQueue = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
            this.garbageVisualBarTimer = 0;
            this.garbageCancelTimer = 0;
            this.isMultiplayer = false;
            this.incomingGarbageBarColor = '#f55';
            this.garbageNotify = { sent: 0, received: 0, timer: 0 };
            this.lastMoveTSpin = null;
            this.tetrisBackToBack = false;
            this.lastClearWasTetrisOrTspin = false;
            this.comboMultiplier = 0;
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            this.incomingGarbageBar = 0;
            this.pendingSentGarbage = 0;
            this.backToBack = false;
            this.comboDisplayText = '';
            // --- End garbage ---
            this.pieces = this.getPieceDefinitions();
        }

        createGrid() {
            let grid = [];
            for (let r = 0; r < this.rows; r++) {
                grid.push(new Array(this.cols).fill(0));
            }
            return grid;
        }

        getPieceDefinitions() {
            // Standard Tetrimino definitions
            return {
                I: {
                    color: '#00f0f0',
                    shape: [ [0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0] ]
                },
                J: {
                    color: '#0000f0',
                    shape: [ [1,0,0], [1,1,1], [0,0,0] ]
                },
                L: {
                    color: '#f0a000',
                    shape: [ [0,0,1], [1,1,1], [0,0,0] ]
                },
                O: {
                    color: '#f0f000',
                    shape: [ [1,1], [1,1] ]
                },
                S: {
                    color: '#00f000',
                    shape: [ [0,1,1], [1,1,0], [0,0,0] ]
                },
                T: {
                    color: '#a000f0',
                    shape: [ [0,1,0], [1,1,1], [0,0,0] ]
                },
                Z: {
                    color: '#f00000',
                    shape: [ [1,1,0], [0,1,1], [0,0,0] ]
                }
            };
        }

        // ...Omitted piece spawn/movement logic ...

        placePiece() {
            // Place piece on grid and check for clears, t-spin, etc.
            let linesCleared = this.lockPieceOnGrid ? this.lockPieceOnGrid() : 0;
            let tspinType = this.detectTSpin ? this.detectTSpin() : null;
            let b2bEligible = linesCleared === 4 || tspinType;
            let comboGarbage = 0, tspinGarbage = 0, lineGarbage = 0, garbageToSend = 0;
            let comboActive = false;

            // Combo logic
            if (linesCleared > 0) {
                if (typeof this.comboChain !== 'number') this.comboChain = 0;
                this.comboChain++;
                this.maxCombo = Math.max(this.comboChain, this.maxCombo);
                comboActive = true;
            } else {
                this.comboChain = -1;
            }

            // === Garbage Calculation ===
            // Line clears: 1 line=0, 2=1, 3=2, 4=4
            if (tspinType) {
                switch (tspinType) {
                    case 'mini': tspinGarbage = 1; break;
                    case 1: tspinGarbage = 2; break;
                    case 2: tspinGarbage = 4; break;
                    case 3: tspinGarbage = 6; break;
                }
            }
            // Only count line clear garbage if it's not a T-spin
            if (!tspinType) {
                if (linesCleared === 2) lineGarbage = 1;
                if (linesCleared === 3) lineGarbage = 2;
                if (linesCleared === 4) lineGarbage = 4;
            }
            // Combo: +1 per additional consecutive clear beyond first (combo 1+, not 0)
            if (comboActive && this.comboChain > 1) {
                comboGarbage = this.comboChain - 1;
            }
            // Cancel pending incoming garbage: if you clear a line, you can cancel up to linesCleared
            let garbageCancelled = 0;
            if (linesCleared > 0 && this.pendingIncomingGarbage > 0) {
                garbageCancelled = Math.min(linesCleared, this.pendingIncomingGarbage);
                this.pendingIncomingGarbage -= garbageCancelled;
                if (garbageCancelled > 0) {
                    this.garbageNotify.received = -garbageCancelled;
                    this.garbageNotify.timer = 40;
                }
            }
            // Back-to-back: if current and previous clears are both tetris/t-spin, apply b2b bonus
            if (b2bEligible && this.lastClearWasTetrisOrTspin) {
                this.backToBack = true;
                if (lineGarbage > 0 || tspinGarbage > 0) {
                    garbageToSend = (lineGarbage + tspinGarbage + comboGarbage + (this.isMultiplayer ? 1 : 0));
                } else {
                    garbageToSend = comboGarbage;
                }
            } else {
                this.backToBack = false;
                garbageToSend = lineGarbage + tspinGarbage + comboGarbage;
            }
            if (linesCleared === 1 && !tspinType) garbageToSend = 0;

            // If you clear lines and have pending incoming, it acts as garbage cancel first
            if (linesCleared > 0 && this.pendingIncomingGarbage > 0) {
                if (garbageToSend > 0 && garbageCancelled >= garbageToSend) {
                    garbageToSend = 0;
                }
            }

            // Visual display of outgoing garbage/notification
            if (garbageToSend > 0) {
                this.visualOutgoingGarbage = garbageToSend;
                this.garbageNotify.sent = garbageToSend;
                this.garbageNotify.timer = 40;
            } else {
                this.visualOutgoingGarbage = 0;
            }

            // To simulate competitive play in single player, simply add garbage to incoming queue to test logic.
            // Mark for visual bar
            if (this.pendingIncomingGarbage > 0) {
                this.visualIncomingGarbage = this.pendingIncomingGarbage;
            } else {
                this.visualIncomingGarbage = 0;
            }
            if (linesCleared > 0 && this.pendingIncomingGarbage > 0) {
                this.garbageVisualBarTimer = 30;
            }

            this.lastClearWasTetrisOrTspin = b2bEligible;
            this.lastPieceLinesCleared = linesCleared;
            this.lastPieceTspinType = tspinType;
            this.lastCombo = this.comboChain;
        }

        // Fake incoming garbage for demo/testing (in real comp, incomingGarbageLines would be called when other player sends lines)
        receiveGarbage(lines) {
            if (lines <= 0) return;
            this.pendingIncomingGarbage += lines;
            this.visualIncomingGarbage = this.pendingIncomingGarbage;
            this.incomingGarbageBar = this.pendingIncomingGarbage;
            this.garbageNotify.received = lines;
            this.garbageNotify.timer = 40;
        }

        // Called at a certain point in the loop, after piece locking and new piece spawn
        applyIncomingGarbage() {
            if (!this.pendingIncomingGarbage || this.pendingIncomingGarbage === 0) return;
            let numLines = this.pendingIncomingGarbage;
            this.garbageRisingEvent = true;
            const holeCol = () => Math.floor(this.garbagePRNG() * this.cols);
            this.garbageRiseRows = [];
            for (let i = 0; i < numLines; i++) {
                let row = Array(this.cols).fill('garbage');
                row[holeCol()] = 0;
                this.garbageRiseRows.push(row);
            }
            this.garbageRiseTimer = 0;
            this.pendingIncomingGarbage = 0;
            this.incomingGarbageBar = 0;
            this.visualIncomingGarbage = 0;
        }

        // To be called by renderer (after animation), or instantly if no animation
        mergeGarbageRows() {
            for (let g = 0; g < this.garbageRiseRows.length; g++) {
                this.grid.shift();
                this.grid.push([...this.garbageRiseRows[g]]);
            }
            this.garbageRiseRows = [];
            this.garbageRisingEvent = false;
        }

        detectTSpin() {
            return null; // Placeholder/TODO
        }

        update() {
            if (this.garbageRisingEvent && this.garbageRiseTimer > 18) {
                this.mergeGarbageRows();
            } else if (this.garbageRisingEvent) {
                this.garbageRiseTimer++;
            }
            if (this.garbageNotify && this.garbageNotify.timer > 0) {
                this.garbageNotify.timer--;
                if (this.garbageNotify.timer === 0) {
                    this.garbageNotify.sent = 0;
                    this.garbageNotify.received = 0;
                }
            }
            if (this.garbageVisualBarTimer > 0) {
                this.garbageVisualBarTimer--;
            }
        }
    }

    return TetrisGame;
}));
