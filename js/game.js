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
    // FIXED mulberry32 to be deterministic and match reference
    function mulberry32(a) {
        // Ensure seed is always uint32
        a = a >>> 0;
        return function() {
            a = (a + 0x6D2B79F5) >>> 0;
            var t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t = (t + Math.imul(t ^ (t >>> 7), t | 61)) >>> 0;
            t = t ^ (t >>> 14);
            return ((t >>> 0) / 4294967296);
        };
    }
    // Export PRNG for both Node.js and browser
    if (typeof module !== 'undefined' && module.exports) {
        module.exports.mulberry32 = mulberry32;
    }
    if (typeof window !== 'undefined') {
        window.mulberry32 = mulberry32;
    }

    // Core Tetris logic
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
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.comboScoreTable = [0, 50, 100, 150];
            this.comboMilestones = [2, 3, 5, 10];
            this.comboMilestoneReached = false;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboGarbage = 0;
            this.lastMoveClearedLines = false;
            this.comboActive = false;
            this.comboDisplayText = '';
            this.comboDisplayTimer = 0;
            // Garbage system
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
        }
        createGrid() {
            const grid = [];
            for (let r = 0; r < this.rows; r++) {
                grid.push(new Array(this.cols).fill(0));
            }
            return grid;
        }
        // ... rest of Tetris logic omitted for brevity ...
    }

    // Export class for browser/Node compatibility
    if (typeof module !== 'undefined' && module.exports) {
        module.exports.TetrisGame = TetrisGame;
    }
    if (typeof window !== 'undefined') {
        window.TetrisGame = TetrisGame;
    }
    return TetrisGame;
}));
