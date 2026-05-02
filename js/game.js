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
            // Garbage system additions
            this.garbageQueue = 0; // lines pending arrival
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
            this.lastMoveTSpin = null; // null, "mini", 1, 2, or 3
            this.comboActive = false;
            this.tetrisBackToBack = false;
            this.lastClearWasTetrisOrTspin = false;
            this.comboMultiplier = 0;
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            this.pieces = { ...this.getPieceDefinitions() };
            this.incomingGarbageBar = 0; // Red bar units
            this.pendingSentGarbage = 0;
            // Garbage cancel system
            this.pendingIncomingGarbage = 0;
            this.pendingIncomingQueue = [];
            this.comboChain = 0;
            this.backToBack = false;
            // For AI/backward compat...
            this.aiAutoPlay = false;
        }
/* ...existing game logic methods... */

        // Add garbage line system methods here
        // Called after line clear/special move
        handleGarbageSend(lineClearCount, tSpinType, comboActive, backToBack) {
            // Accepts: lineClearCount (1-4), tSpinType ('mini', 1, 2, 3, null), comboActive (bool), backToBack (bool)
            let garbageToSend = 0;
            // Line clear formula: 1=0, 2=1, 3=2, 4=4
            if (lineClearCount === 2) garbageToSend = 1;
            else if (lineClearCount === 3) garbageToSend = 2;
            else if (lineClearCount === 4) garbageToSend = 4;
            // T-spin bonuses
            if (tSpinType === 'mini') garbageToSend += 1;
            else if (tSpinType === 1) garbageToSend += 2;
            else if (tSpinType === 2) garbageToSend += 4;
            else if (tSpinType === 3) garbageToSend += 6;
            // Combo multiplier
            if (comboActive && this.comboChain > 0) {
                garbageToSend += this.comboChain; // Combo chain: +1 per active combo
            }
            // Cancel back-to-back garbage
            if (backToBack && this.pendingIncomingGarbage > 0) {
                // If immediately after Tetris or T-spin, cancel incoming
                let cancelled = Math.min(garbageToSend, this.pendingIncomingGarbage);
                this.pendingIncomingGarbage -= cancelled;
                garbageToSend -= cancelled;
                this.garbageNotify.timer = 36;
                this.garbageNotify.received = cancelled;
            }
            // Queue outgoing garbage to opponent
            this.pendingSentGarbage = garbageToSend;
            this.visualOutgoingGarbage = garbageToSend;
            this.garbageNotify.sent = garbageToSend;
            this.garbageNotify.timer = 36;
            // Show visual queue
            this.incomingGarbageBar = this.pendingIncomingGarbage;
            return garbageToSend;
        }

        // Called to add incoming garbage (simulate opponent sending garbage)
        receiveGarbage(garbageCount) {
            if (!garbageCount || garbageCount <= 0) return;
            this.pendingIncomingGarbage += garbageCount;
            this.visualIncomingGarbage = garbageCount;
            this.incomingGarbageBar = this.pendingIncomingGarbage;
            this.garbageNotify.received = garbageCount;
            this.garbageNotify.timer = 36;
        }

        // Called in game loop to process garbage
        processGarbageQueue() {
            // If pending garbage, apply rising (animated)
            if (this.pendingIncomingGarbage > 0 && !this.garbageRisingEvent) {
                // Prepare garbage rows
                this.garbageRiseRows = [];
                for (let i = 0; i < this.pendingIncomingGarbage; i++) {
                    this.garbageRiseRows.push(this.createGarbageRow());
                }
                this.garbageRisingEvent = true;
                this.garbageRiseTimer = 0;
            }
            // Animate garbage rise
            if (this.garbageRisingEvent && this.garbageRiseRows.length > 0) {
                this.garbageRiseTimer++;
                if (this.garbageRiseTimer >= 24) { // rising duration
                    // Apply garbage rows to bottom of board
                    for (let row of this.garbageRiseRows) {
                        this.grid.pop();
                        this.grid.unshift(row);
                    }
                    this.garbageRisingEvent = false;
                    this.garbageRiseTimer = 0;
                    this.garbageRiseRows = [];
                    this.pendingIncomingGarbage = 0;
                    this.visualIncomingGarbage = 0;
                    this.incomingGarbageBar = 0;
                }
            }
        }

        // Visual update (to be called after each move)
        updateGarbageVisuals() {
            this.incomingGarbageBar = this.pendingIncomingGarbage;
        }

        // Generate garbage row with random hole
        createGarbageRow() {
            let row = [];
            let hole = Math.floor(this.garbagePRNG() * this.cols);
            for (let c = 0; c < this.cols; c++) {
                row.push(c === hole ? 0 : 'garbage');
            }
            return row;
        }

        // For visual feedback (red bar, notification)
        getIncomingGarbageBar() {
            return this.incomingGarbageBar || 0;
        }

        getOutgoingGarbage() {
            return this.visualOutgoingGarbage || 0;
        }

        getGarbageNotify() {
            return this.garbageNotify || {sent:0,received:0,timer:0};
        }
        // Combo logic (already present)
        // ...existing combo logic...
        // createGrid and other game logic methods
        createGrid() {
            let arr = [];
            for (let r = 0; r < this.rows; r++) {
                arr.push(new Array(this.cols).fill(0));
            }
            return arr;
        }
        getPieceDefinitions() {
            // Default Tetris shapes
            return {
                I: {
                    shape: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], color: '#00fff7',
                },
                O: {
                    shape: [[1,1],[1,1]], color: '#ffe900',
                },
                T: {
                    shape: [[0,1,0],[1,1,1],[0,0,0]], color: '#a500ff',
                },
                S: {
                    shape: [[0,1,1],[1,1,0],[0,0,0]], color:'#00d700',
                },
                Z: {
                    shape: [[1,1,0],[0,1,1],[0,0,0]], color:'#ff2400',
                },
                J: {
                    shape: [[1,0,0],[1,1,1],[0,0,0]], color:'#0031fb',
                },
                L: {
                    shape: [[0,0,1],[1,1,1],[0,0,0]], color:'#ff9500',
                }
            };
        }
        // ...rest of the Tetris game code (piece logic, scoring, etc.)...
    }
    return TetrisGame;
}));
