// game.js
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        // For Node.js and CommonJS: export TetrisGame as default, mulberry32 as .mulberry32
        let TetrisGame = factory();
        TetrisGame.mulberry32 = mulberry32;
        module.exports = TetrisGame;
    } else {
        root.TetrisGame = factory();
    }
// ---- Place mulberry32 above the factory call, so the reference exists in Node.js and browser
    function mulberry32(a) {
        return function() {
            var t = a += 0x6D2B79F5;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    // In Node.js, also export mulberry32
    if (typeof module !== 'undefined' && module.exports) {
        module.exports.mulberry32 = mulberry32;
    } else if (typeof window !== 'undefined') {
        window.mulberry32 = mulberry32;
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

    // --- Marathon Mode Constants ---
    const MARATHON_LEVEL_MAX = 20;
    const MARATHON_SPEED_TABLE = [
        1000, // level 1: 1.00s
        850,
        700,
        600,
        500,
        420,
        350,
        300,
        250,
        200,
        170,
        150,
        130,
        110,
        100,
        90,
        80,
        70,
        65,
        60,
        55 // level 20: capped
    ];
    function getMarathonSpeed(level) {
        if (level <= 1) return MARATHON_SPEED_TABLE[0];
        if (level >= MARATHON_LEVEL_MAX) return MARATHON_SPEED_TABLE[MARATHON_LEVEL_MAX-1];
        return MARATHON_SPEED_TABLE[level-1];
    }
    function getMarathonMultiplier(level) {
        // Classic rule: multiplier increases every level (e.g. 1x, 1.2x, ...)
        return 1 + (level-1)*0.2;
    }

    class TetrisGame {
        constructor(opts={}) {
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

            // --- Marathon Mode ---
            this.isMarathon = opts.marathon === true;
            this.marathonStartLevel = opts.startLevel || 1;
            this.level = this.marathonStartLevel;
            this.marathonLinesForLevel = 10;
            this.marathonSpeed = getMarathonSpeed(this.level);
            this.marathonScoreMultiplier = getMarathonMultiplier(this.level);
            this.marathonTimeElapsed = 0; // in ms

            // --- High Score Tracking ---
            this.marathonHighLines = this.getStoredHighLines();
            this.marathonHighScore = this.getStoredHighScore();
            this.lastTimestamp = null;
        }

        createGrid() {
            let grid = [];
            for (let i = 0; i < this.rows; i++) {
                let row = [];
                for (let j = 0; j < this.cols; j++) {
                    row.push(0);
                }
                grid.push(row);
            }
            return grid;
        }
        start() {
            this.grid = this.createGrid();
            this.currentPiece = null;
            this.nextPiece = null;
            this.score = 0;
            this.lines = 0;
            this.level = this.marathonStartLevel || 1;
            this.marathonSpeed = getMarathonSpeed(this.level);
            this.marathonScoreMultiplier = getMarathonMultiplier(this.level);
            this.marathonTimeElapsed = 0;
            this.gameOver = false;
            this.paused = false;
            this.comboCounter = 0;
            this.maxCombo = 0;
            // high scores persist
            this.lastTimestamp = null;
            this.spawnPiece();
        }

        spawnPiece() {
            // ... Existing logic ...
        }
        rotate() {
            // ... Existing logic ...
        }
        collision(dx=0, dy=0) {
            // ... Existing logic ...
        }
        drop() {
            // ... Existing logic ...
        }
        lockPiece() {
            // ... Existing logic ...
        }
        clearLines() {
            // ... Existing line clear logic ...
            // --- Marathon Mode: Level Up ---
            if (this.isMarathon) {
                let prevLines = this.lines;
                // lines is increased by number of lines cleared by existing logic
                let linesForNextLevel = this.level * this.marathonLinesForLevel;
                while (this.lines >= linesForNextLevel && this.level < MARATHON_LEVEL_MAX) {
                    this.level++;
                    this.marathonSpeed = getMarathonSpeed(this.level);
                    this.marathonScoreMultiplier = getMarathonMultiplier(this.level);
                    linesForNextLevel = this.level * this.marathonLinesForLevel;
                }
            }
        }
        increaseScore(base, linesCleared) {
            // Score multiplier increases with level in marathon mode
            let multiplier = 1;
            if (this.isMarathon) multiplier = this.marathonScoreMultiplier;
            this.score += Math.floor(base * multiplier);
            // high score update
            if (this.isMarathon) {
                if (this.score > this.marathonHighScore) {
                    this.marathonHighScore = this.score;
                    this.storeHighScore(this.marathonHighScore);
                }
                if (this.lines > this.marathonHighLines) {
                    this.marathonHighLines = this.lines;
                    this.storeHighLines(this.marathonHighLines);
                }
            }
        }
        // --- Marathon Mode Time ---
        updateMarathonTimer(dt) {
            if (!this.isMarathon || this.gameOver || this.paused) return;
            this.marathonTimeElapsed += dt;
        }
        getFormattedMarathonTime() {
            let secs = Math.floor(this.marathonTimeElapsed / 1000);
            let mins = Math.floor(secs / 60);
            secs = secs % 60;
            return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
        }

        // --- Marathon Mode: High Score Storage ---
        getStoredHighScore() {
            if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
                let val = localStorage.getItem('marathonHighScore');
                return val ? parseInt(val,10) : 0;
            }
            // For Node.js: Allow access via static property for testing
            if (typeof global !== 'undefined' && global._marathonTestHighScore !== undefined) {
                return global._marathonTestHighScore;
            }
            return 0;
        }
        storeHighScore(val) {
            if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
                localStorage.setItem('marathonHighScore', val);
                return;
            }
            // For Node.js testing
            if (typeof global !== 'undefined') {
                global._marathonTestHighScore = val;
            }
        }
        getStoredHighLines() {
            if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
                let val = localStorage.getItem('marathonHighLines');
                return val ? parseInt(val,10) : 0;
            }
            if (typeof global !== 'undefined' && global._marathonTestHighLines !== undefined) {
                return global._marathonTestHighLines;
            }
            return 0;
        }
        storeHighLines(val) {
            if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
                localStorage.setItem('marathonHighLines', val);
                return;
            }
            if (typeof global !== 'undefined') {
                global._marathonTestHighLines = val;
            }
        }
        // --- Option to start at higher level ---
        setMarathonStartLevel(level) {
            this.marathonStartLevel = Math.max(1, Math.min(level, MARATHON_LEVEL_MAX));
            this.level = this.marathonStartLevel;
            this.marathonSpeed = getMarathonSpeed(this.level);
            this.marathonScoreMultiplier = getMarathonMultiplier(this.level);
        }
        // --- API for main.js ---
        getMarathonModeStats() {
            return {
                score: this.score,
                lines: this.lines,
                level: this.level,
                time: this.getFormattedMarathonTime(),
                highScore: this.marathonHighScore,
                highLines: this.marathonHighLines,
            };
        }
        getMarathonSpeed() {
            return this.marathonSpeed;
        }
    }

    return TetrisGame;
}));
