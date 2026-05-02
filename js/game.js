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
            // --- Sprint Mode variables ---
            this.sprintMode = false;
            this.sprintLinesGoal = 40;
            this.sprintLinesRemaining = 40;
            this.sprintStarted = false;
            this.sprintStartTime = null;
            this.sprintCurrentTime = 0;
            this.sprintTimerInterval = null;
            this.sprintPBKey = 'tetris_sprint_pb'; // for localStorage
            this.sprintPersonalBest = this.loadSprintPersonalBest();
            this.sprintLeaderboardKey = 'tetris_sprint_leaderboard';
            this.sprintLeaderboard = this.loadSprintLeaderboard();
            this.sprintFinished = false;
            this.sprintPieceCount = 0;
        }

        createGrid() {
            const grid = [];
            for (let r = 0; r < this.rows; r++) {
                grid.push(new Array(this.cols).fill(0));
            }
            return grid;
        }

        // Sprint-specific methods
        isSprintMode() {
            return !!this.sprintMode;
        }

        startSprintMode() {
            this.sprintMode = true;
            this.sprintLinesGoal = 40;
            this.sprintLinesRemaining = 40;
            this.sprintStarted = false;
            this.sprintStartTime = null;
            this.sprintCurrentTime = 0;
            this.sprintPieceCount = 0;
            this.sprintFinished = false;
        }
        stopSprintMode() {
            this.sprintMode = false;
            this.sprintTimerClear();
        }

        loadSprintPersonalBest() {
            if (typeof window === 'undefined' || !window.localStorage) return null;
            const v = window.localStorage.getItem(this.sprintPBKey);
            return v ? parseFloat(v) : null;
        }

        saveSprintPersonalBest(timeMs) {
            if (typeof window === 'undefined' || !window.localStorage) return;
            if (this.sprintPersonalBest == null || timeMs < this.sprintPersonalBest) {
                this.sprintPersonalBest = timeMs;
                window.localStorage.setItem(this.sprintPBKey, timeMs);
            }
        }

        loadSprintLeaderboard() {
            if (typeof window === 'undefined' || !window.localStorage) return [];
            const v = window.localStorage.getItem(this.sprintLeaderboardKey);
            let arr = [];
            if (v) {
                try {
                    arr = JSON.parse(v);
                } catch(e) {}
            }
            return Array.isArray(arr) ? arr : [];
        }

        saveSprintLeaderboard(timeMs) {
            if (typeof window === 'undefined' || !window.localStorage) return;
            let name = 'Anonymous';
            if (typeof window !== 'undefined' && window.player && window.player.name) {
                name = window.player.name;
            }
            let entry = { name, time: timeMs, date: Date.now(), pps: this.sprintPieceCount / (timeMs/1000) };
            let arr = this.loadSprintLeaderboard();
            arr.push(entry);
            arr.sort((a,b) => a.time - b.time);
            arr = arr.slice(0,20); // keep top 20
            window.localStorage.setItem(this.sprintLeaderboardKey, JSON.stringify(arr));
            this.sprintLeaderboard = arr;
        }

        getSprintLeaderboard() {
            return this.sprintLeaderboard ? this.sprintLeaderboard : [];
        }

        sprintTimerStart() {
            if (this.sprintStarted) return;
            this.sprintStarted = true;
            this.sprintStartTime = Date.now();
            this.sprintCurrentTime = 0;
            this.sprintTimerInterval = setInterval(()=> {
                if (this.sprintStarted && !this.sprintFinished) {
                    this.sprintCurrentTime = Date.now() - this.sprintStartTime;
                }
            }, 23);
        }
        sprintTimerStop() {
            this.sprintCurrentTime = this.sprintStarted && this.sprintStartTime ? (Date.now() - this.sprintStartTime) : this.sprintCurrentTime;
            this.sprintFinished = true;
            this.sprintTimerClear();
        }
        sprintTimerClear() {
            if (this.sprintTimerInterval) clearInterval(this.sprintTimerInterval);
            this.sprintTimerInterval = null;
        }

        sprintModeGameOverCheck() {
            if (this.sprintMode && this.sprintLinesRemaining <= 0 && !this.sprintFinished) {
                // End Sprint
                this.sprintTimerStop();
                this.saveSprintPersonalBest(this.sprintCurrentTime);
                this.saveSprintLeaderboard(this.sprintCurrentTime);
                this.gameOver = true;
            }
        }

        addLinesSprintMode(count) {
            if (this.sprintMode && !this.sprintFinished) {
                this.sprintLinesRemaining -= count;
                if (this.sprintLinesRemaining < 0) this.sprintLinesRemaining = 0;
            }
        }
        addPieceCount() {
            if (this.sprintMode && !this.sprintFinished) {
                this.sprintPieceCount++;
            }
        }
        getSprintPPS() {
            if (this.sprintMode && this.sprintStarted) {
                let t = this.sprintFinished ? this.sprintCurrentTime : (Date.now() - this.sprintStartTime);
                return t ? (this.sprintPieceCount / (t / 1000)) : 0;
            }
            return 0;
        }
        getSprintStats() {
            return {
                time: this.sprintCurrentTime,
                pieceCount: this.sprintPieceCount,
                pps: this.getSprintPPS()
            };
        }
        resetSprintStats() {
            this.sprintPieceCount = 0;
        }

        // ---- Standard Tetris logic below (unchanged, example) ----
        // ...
        // For this stub, only stubs are needed for Sprint integration
        // add logic as needed for rendering and AI to trigger timer/piece count/lines

        // Call this from main.js after piece drops:
        //   game.addPieceCount();
        // Call this from main.js after lines are cleared:
        //   game.addLinesSprintMode(linesCleared);
        // Call this after every tick or when lines are updated:
        //   game.sprintModeGameOverCheck();

        // --- End stub ---
    }

    return TetrisGame;
}));
