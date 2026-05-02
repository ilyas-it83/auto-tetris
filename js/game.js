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

            // Combo System ...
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

            // Garbage ...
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

            // --- Zen Mode ---
            this.zenMode = false;           // Zen/practice mode flag
            this.zenShowGrid = true;
            this.zenShowGhost = true;
            this.zenShowTspinGuides = true;
            this.zenEducational = true;
        }
        createGrid() {
            let arr = [];
            for (let row = 0; row < this.rows; row++) {
                arr.push(new Array(this.cols).fill(0));
            }
            return arr;
        }
        reset() {
            this.grid = this.createGrid();
            this.currentPiece = null;
            this.nextPiece = null;
            this.score = 0;
            this.lines = 0;
            this.level = 1;
            this.gameOver = false;
            this.paused = false;
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.comboActive = false;
            this.comboDisplayText = '';
            this.comboDisplayTimer = 0;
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
            // Do not reset zen flags!
        }
        spawnPiece(piece=null) {
            ... // existing code
        }
        ... // All previous/provided logic remains
        updateGravity() {
            // Zen mode disables gravity
            if (this.zenMode) return;
            // Usual gravity logic ...
            if (this.paused || this.gameOver) return;
            if (!this.currentPiece) return;
            if (!this.collision(0, 1)) {
                this.currentPiece.y++;
            } else {
                this.lockPiece();
            }
        }
        checkGameOver() {
            // Zen mode has no game over
            if (this.zenMode) {
                this.gameOver = false;
                return false;
            }
            ... // usual logic
        }
        hardDrop() {
            if (!this.currentPiece) return;
            while (!this.collision(0, 1)) {
                this.currentPiece.y++;
            }
            this.lockPiece();
        }
        manualDrop() {
            // Zen mode: drop piece manually, without locking unless requested
            if (this.zenMode && this.currentPiece) {
                while (!this.collision(0, 1)) {
                    this.currentPiece.y++;
                }
                this.lockPiece();
            }
        }
        enableZenMode(opts={}) {
            this.zenMode = true;
            this.zenShowGrid = opts.showGrid !== undefined ? opts.showGrid : true;
            this.zenShowGhost = opts.showGhost !== undefined ? opts.showGhost : true;
            this.zenShowTspinGuides = opts.showTspin !== undefined ? opts.showTspin : true;
            this.zenEducational = opts.educational !== undefined ? opts.educational : true;
            this.level = 1;
            this.gameOver = false;
            this.paused = false;
            this.reset();
            // In Zen, spawn piece but don't start falling
            if (!this.currentPiece) this.spawnPiece();
        }
        disableZenMode() {
            this.zenMode = false;
            this.reset();
        }
        // --- T-spin detection for Zen guides ---
        getPossibleTspinPositions() {
            if (!this.zenMode || !this.zenShowTspinGuides) return [];
            // Return cells on the board matching T-spin setup conditions (simple detection)
            let result = [];
            // We only demonstrate T-spin Mini or main, look for possible T shaped holes
            for (let y=1; y<this.rows-1; ++y) {
                for (let x=0; x<this.cols-2; ++x) {
                    // Check for T slot
                    if (
                        this.grid[y][x] &&
                        !this.grid[y][x+1] &&
                        this.grid[y][x+2] &&
                        this.grid[y-1][x+1] &&
                        this.grid[y+1][x+1]
                    ) {
                        result.push({x: x+1, y: y, type:'center'});
                    }
                }
            }
            return result;
        }
    }
    return TetrisGame;
}));
