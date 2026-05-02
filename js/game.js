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
    // Do NOT export mulberry32 if running in browser (test runner may use Node.js)
    // Ensure compatibility: Always export as named property if module.exports, but not as a property only (which prevents loading as a class)
    // Instead, attach mulberry32 to the root as a property for browser
    if (typeof module !== 'undefined' && module.exports) {
        // Both default export (for class) and named (for mulberry32)
        // We'll set module.exports at the end to the class, and attach mulberry32 below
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
            // --- Combo System ---
            this.comboCounter = 0;          // Current combo count
            this.maxCombo = 0;              // Max combo achieved during this game
            this.comboScoreTable = [0, 50, 100, 150]; // Combo 1:50, 2:100, 3+:150
            this.comboMilestones = [2, 3, 5, 10]; // For visual/audio effects
            this.comboMilestoneReached = false; // For milestone fx
            this.comboEffectTimer = 0;     // For effect animation
            this.comboEffectType = '';
            this.comboGarbage = 0;   // Outgoing garbage to send for multiplayer
            this.lastMoveClearedLines = false;
            this.comboActive = false;
            this.comboDisplayText = '';
            this.comboDisplayTimer = 0;
            // --- Garbage system, etc. ---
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
            this.garbageHoleSeed = 42;
            // --- Ultra Mode additions ---
            this.ultraMode = false;
            this.ultraTimeLimit = 120; // seconds
            this.ultraTimeLeft = this.ultraTimeLimit;
            this.ultraActive = false;
            this.ultraTimerRunning = false;
            this.ultraTetrises = 0;
            this.ultraTspins = 0;
            this.ultraStartScore = 0;
            // For constant speed in Ultra
            this.ultraLockDelay = 0.5; // seconds, to simulate constant drop speed
        }
        createGrid() {
            const grid = [];
            for (let r = 0; r < this.rows; r++) {
                grid[r] = new Array(this.cols).fill(0);
            }
            return grid;
        }
        reset() {
            this.grid = this.createGrid();
            this.score = 0;
            this.lines = 0;
            this.level = 1;
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.lastMoveTSpin = null;
            this.tetrisBackToBack = false;
            this.lastClearWasTetrisOrTspin = false;
            this.comboActive = false;
            this.comboDisplayText = '';
            this.comboDisplayTimer = 0;
            this.gameOver = false;
            this.paused = false;
            this.currentPiece = null;
            this.nextPiece = null;
            this.ultraMode = false;
            this.ultraTimeLeft = this.ultraTimeLimit;
            this.ultraActive = false;
            this.ultraTetrises = 0;
            this.ultraTspins = 0;
            this.ultraStartScore = 0;
            this.ultraTimerRunning = false;
        }
        startUltraMode() {
            this.reset();
            this.ultraMode = true;
            this.ultraTimeLeft = this.ultraTimeLimit;
            this.ultraActive = true;
            this.ultraTimerRunning = true;
            this.ultraTetrises = 0;
            this.ultraTspins = 0;
            this.ultraStartScore = 0;
            // Constant speed: level stuck at 15 (fast, but not crazy)
            this.level = 15;
            this.gameOver = false;
        }
        endUltraMode() {
            this.ultraActive = false;
            this.ultraTimerRunning = false;
            this.gameOver = true;
        }
        updateUltraTimer(dt) {
            if (!this.ultraActive || !this.ultraTimerRunning) return;
            this.ultraTimeLeft -= dt;
            if (this.ultraTimeLeft <= 0) {
                this.ultraTimeLeft = 0;
                this.endUltraMode();
            }
        }
        // --- For stat breakdown ---
        recordTetris() {
            if (this.ultraMode) {
                this.ultraTetrises++;
            }
        }
        recordTSpin() {
            if (this.ultraMode) {
                this.ultraTspins++;
            }
        }
    }

    // Attach for browser (ensure always on global for Node test, too)
    if (typeof window !== 'undefined') {
        window.TetrisGame = TetrisGame;
    }
    if (typeof global !== 'undefined') {
        global.TetrisGame = TetrisGame;
    }

    // CommonJS: export both TetrisGame and mulberry32 as properties, and as default for module.exports
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = TetrisGame;
        module.exports.mulberry32 = mulberry32;
    }

    return TetrisGame;
}));
