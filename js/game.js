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
    // Expose PRNG for test import (legacy/compat)
    if (typeof module !== 'undefined' && module.exports) {
        module.exports.mulberry32 = mulberry32;
    } else if (typeof window !== 'undefined') {
        window.mulberry32 = mulberry32;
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
            this.comboCounter = 0; // Current combo chain length
            this.maxCombo = 0; // Max combo this game
            this.comboScoreTable = [0,50,100,150]; // Bonus for combo
            this.comboMilestones = [2,3,5,10];
            this.comboMilestoneReached = false;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboDisplayTimer = 0;
            this.comboGarbage = 0;
            this.lastMoveClearedLines = false;
            this.comboActive = false;
            this.comboChain = 0; // For multiplayer garbage
            this.comboDisplayText = '';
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
            this.garbageHoleSeed = 42; // Deterministic default (overridable)
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            this.incomingGarbageBar = 0;
            this.pendingSentGarbage = 0;
            this.backToBack = false;
            // --- End garbage ---
            this.pieces = this.getPieceDefinitions();
        }

        createGrid() {
            let grid = [];
            for (let r = 0; r < this.rows; r++) {
                let row = [];
                for (let c = 0; c < this.cols; c++) row.push(0);
                grid.push(row);
            }
            return grid;
        }

        getPieceDefinitions() {
            // Standard Tetris pieces
            return {
                I: { shape: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], color:'#0cf' },
                O: { shape: [[1,1],[1,1]], color:'#ff0' },
                T: { shape: [[0,1,0],[1,1,1],[0,0,0]], color:'#d2c' },
                S: { shape:[[0,1,1],[1,1,0],[0,0,0]], color:'#0fa' },
                Z: { shape:[[1,1,0],[0,1,1],[0,0,0]], color:'#f33' },
                J: { shape:[[1,0,0],[1,1,1],[0,0,0]], color:'#33f' },
                L: { shape:[[0,0,1],[1,1,1],[0,0,0]], color:'#fc0' }
            };
        }

        // --- Garbage system API ---
        receiveGarbage(amount) {
            // Call when opponent sends garbage, queue it visually
            this.pendingIncomingGarbage += amount;
            this.incomingGarbageBar = this.pendingIncomingGarbage;
            this.visualIncomingGarbage = amount;
        }

        startGarbageRise(amount) {
            // Animate rising garbage lines
            this.garbageRiseRows = [];
            for (let i = 0; i < amount; i++) {
                let row = [];
                let hole = Math.floor(this.garbagePRNG()*this.cols);
                for (let c = 0; c < this.cols; c++) {
                    row.push(c === hole ? 0 : 'garbage');
                }
                this.garbageRiseRows.push(row);
            }
            this.garbageRisingEvent = true;
            this.garbageRiseTimer = 0;
        }

        garbageRiseTick() {
            // Animate, apply garbage lines
            if (this.garbageRisingEvent && this.garbageRiseRows.length > 0) {
                this.garbageRiseTimer++;
                if (this.garbageRiseTimer >= 24) {
                    // Insert rows at bottom, push other rows up
                    for (let i = 0; i < this.garbageRiseRows.length; i++) {
                        this.grid.pop();
                        this.grid.unshift(this.garbageRiseRows[i].slice());
                    }
                    this.garbageRisingEvent = false;
                    this.garbageRiseRows = [];
                    this.garbageRiseTimer = 0;
                }
            }
        }

        garbageVisualTick() {
            // Red bar queue timer
            if (this.visualIncomingGarbage > 0) {
                this.garbageVisualBarTimer++;
                if (this.garbageVisualBarTimer > 30) {
                    this.visualIncomingGarbage--;
                    this.garbageVisualBarTimer = 0;
                }
            }
            if (this.garbageNotify.timer > 0) {
                this.garbageNotify.timer--;
            }
        }

        tick() {
            // Call each frame
            this.garbageRiseTick();
            this.garbageVisualTick();
            // ... Other game logic ...
        }

        calculateGarbage(linesCleared, tSpinType) {
            // Garbage formula: 1 line = 0, 2 lines = 1, 3 lines = 2, 4 lines = 4
            // T-spin bonuses: Mini=1, Single=2, Double=4, Triple=6
            let garbage = 0;
            if (tSpinType) {
                if (tSpinType === 'Mini') garbage = 1;
                else if (tSpinType === 'Single') garbage = 2;
                else if (tSpinType === 'Double') garbage = 4;
                else if (tSpinType === 'Triple') garbage = 6;
            } else {
                if (linesCleared === 2) garbage = 1;
                else if (linesCleared === 3) garbage = 2;
                else if (linesCleared === 4) garbage = 4;
                // 1 line = 0
            }
            return garbage;
        }

        // --- Combo logic & lock piece ---
        lockPiece() {
            let linesCleared = this.clearLines();
            let tSpin = this.checkTSpin();
            let garbageToSend = this.calculateGarbage(linesCleared, tSpin);
            let comboMultiplier = this.comboCounter > 0 ? this.comboCounter : 0;
            if (comboMultiplier > 0) garbageToSend += comboMultiplier;
            // Handle back-to-back cancels
            let cancelGarbage = false;
            if (this.backToBack && (linesCleared === 4 || tSpin)) {
                cancelGarbage = true;
            }
            if (cancelGarbage && this.pendingIncomingGarbage > 0) {
                let cancelAmount = Math.min(garbageToSend, this.pendingIncomingGarbage);
                this.pendingIncomingGarbage -= cancelAmount;
                this.garbageNotify.received = cancelAmount;
                this.garbageNotify.timer = 60;
            }
            if (garbageToSend > 0) {
                // Send to opponent (for demo, just show outgoing visual, in multiplayer this triggers send)
                this.pendingSentGarbage = garbageToSend;
                this.visualOutgoingGarbage = garbageToSend;
                this.garbageNotify.sent = garbageToSend;
                this.garbageNotify.timer = 60;
            }
            // Combo system update
            if (linesCleared > 0) {
                this.comboCounter++;
                if (this.comboCounter > this.maxCombo) this.maxCombo = this.comboCounter;
                this.comboActive = true;
                this.comboChain++;
            } else {
                this.comboCounter = 0;
                this.comboActive = false;
                this.comboChain = 0;
            }
            // Outgoing garbage to opponent: For singleplayer, show as visual only
            // Incoming garbage: If pending, rise it
            if (this.pendingIncomingGarbage > 0) {
                this.startGarbageRise(this.pendingIncomingGarbage);
                this.pendingIncomingGarbage = 0;
            }
        }

        clearLines() {
            // Classic clear lines, returns linesCleared
            let linesCleared = 0;
            for (let row = 0; row < this.rows; row++) {
                if (this.grid[row].every(cell=>cell !== 0 && cell !== 'garbage')) {
                    this.grid.splice(row,1);
                    this.grid.unshift(Array(this.cols).fill(0));
                    linesCleared++;
                    row--;
                }
            }
            this.lines += linesCleared;
            return linesCleared;
        }

        checkTSpin() {
            // Simplistic detection: only check if previous piece was T, rotation, and fits typical T-spin locations
            // For brevity, returns 'Mini', 'Single', 'Double', 'Triple', or undefined
            // For demo assume always undefined
            return undefined;
        }

        // Expose garbage bar notification text for renderer
        getGarbageNotificationText() {
            if (this.garbageNotify.timer > 0) {
                if (this.garbageNotify.sent > 0)
                    return 'Garbage Sent: ' + this.garbageNotify.sent;
                if (this.garbageNotify.received > 0)
                    return 'Garbage Canceled: ' + this.garbageNotify.received;
            }
            return '';
        }
    }
    // Expose mulberry32 for node/browser test import (legacy, fallback)
    TetrisGame.mulberry32 = mulberry32;
    return TetrisGame;
}));
