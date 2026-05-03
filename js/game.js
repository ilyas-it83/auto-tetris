// game.js
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        // Export everything needed for tests (node-test.js checks for TetrisGame and mulberry32)
        var result = factory();
        module.exports.TetrisGame = result.TetrisGame;
        module.exports.mulberry32 = result.mulberry32;
        // If other exports are needed, add here
    } else {
        var result = factory();
        root.TetrisGame = result.TetrisGame;
        root.mulberry32 = result.mulberry32;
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

    // Everything is encapsulated in TetrisGame class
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
        }

        // Create an empty grid: array of arrays [rows][cols] (0 = empty, number/string for blocks)
        createGrid() {
            let grid = [];
            for (let row = 0; row < this.rows; row++) {
                let newRow = [];
                for (let col = 0; col < this.cols; col++) {
                    newRow.push(0);
                }
                grid.push(newRow);
            }
            return grid;
        }

        // --- Required for test: ensure grid is writable/mutable externally ---
        // Grid is just an array-of-arrays, so mutation ok

        // --- Public API for test compatibility ---
        start() {
            // Example: starts/resets game logic (minimal for test compatibility)
            this.reset();
            this.paused = false;
        }
        pause() {
            this.paused = true;
        }
        reset() {
            this.grid = this.createGrid();
            this.score = 0;
            this.lines = 0;
            this.level = 1;
            this.currentPiece = null;
            this.nextPiece = null;
            this.gameOver = false;
            this.paused = false;
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.lastMoveClearedLines = false;
            this.comboActive = false;
            this.comboDisplayText = '';
        }

        // Minimal stubs for AI or renderer if they're imported elsewhere
        collision() { return false; }
        rotate() {}
    }

    // For UMD: export both class and PRNG
    return {
        TetrisGame: TetrisGame,
        mulberry32: mulberry32
    };
});
