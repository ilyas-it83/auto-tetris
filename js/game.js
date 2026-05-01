// game.js
(function (root, factory) {
    // Universal module definition (UMD): browser, Node.js, AMD
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        // Browser globals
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
            // Combo System
            this.comboCounter = 0; // consecutive line clears
            this.maxCombo = 0;
            this.comboScoreTable = [0, 50, 100, 150]; // index: [none, 1, 2, 3+]
            this.comboMilestones = [2, 3, 5, 10];
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboDisplayTimer = 0;
            this.comboMilestoneReached = false;
            // Multiplayer combo garbage
            this.comboGarbage = 0;
            // Garbage System
            this.garbageQueue = 0; // lines pending arrival
            this.visualIncomingGarbage = 0; // For red bar feedback
            this.visualOutgoingGarbage = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
            this.garbageVisualBarTimer = 0;
            this.garbageCancelTimer = 0;
            this.isMultiplayer = false;
            this.incomingGarbageBarColor = '#f55';
            this.garbageNotify = { sent: 0, received: 0, timer: 0 };
            // T-Spin tracking
            this.lastMoveTSpin = null; // null, "mini", 1, 2, or 3
            this.comboActive = false;
            this.tetrisBackToBack = false;
            this.lastClearWasTetrisOrTspin = false;
            this.comboMultiplier = 0;
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            this.pieces = { ...this.getPieceDefinitions() };
            this.incomingGarbageBar = 0; // Red bar units
            this.pendingSentGarbage = 0; // Number shown in notification
            this.reset();
        }

        createGrid() {
            var arr = [];
            for (let i = 0; i < this.rows; i++) {
                arr.push(new Array(this.cols).fill(0));
            }
            return arr;
        }

        getPieceDefinitions() {
            return {
                I: { shape: [[1,1,1,1]], color: '#17d6f8' },
                O: { shape: [[1,1],[1,1]], color: '#f1e42b' },
                T: { shape: [[0,1,0],[1,1,1]], color: '#a851e5' },
                S: { shape: [[0,1,1],[1,1,0]], color: '#43d96b' },
                Z: { shape: [[1,1,0],[0,1,1]], color: '#f55368' },
                J: { shape: [[1,0,0],[1,1,1]], color: '#1f5ebc' },
                L: { shape: [[0,0,1],[1,1,1]], color: '#ffb645' }
            };
        }

        reset() {
            this.grid = this.createGrid();
            this.currentPiece = this.spawnPiece && this.spawnPiece(); // In real game, this would be implemented
            this.nextPiece = this.spawnPiece && this.spawnPiece();
            this.score = 0;
            this.lines = 0;
            this.level = 1;
            this.gameOver = false;
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.comboActive = false;
            this.tetrisBackToBack = false;
            this.lastClearWasTetrisOrTspin = false;
            this.comboMultiplier = 0;
            this.garbageQueue = 0;
            this.visualIncomingGarbage = 0;
            this.visualOutgoingGarbage = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
            this.incomingGarbageBar = 0;
            this.pendingSentGarbage = 0;
            this.garbageNotify = {sent: 0, received: 0, timer: 0};
        }

        // --- PIECE LOGIC (spawn, rotate, move, collision, lock) omitted for brevity ---
        // See core logic in repo, keep unchanged unless needed

        // --- GARBAGE SYSTEM --- //

        /**
         * Called whenever the player sends garbage (i.e. line clear or special move), for competitive play scoring.
         * See rules in the issue.
         * @param {number} linesCleared
         * @param {object} clearType { tSpinType: null|"mini"|1|2|3, backToBack: bool, combo: integer }
         */
        computeOutgoingGarbage(linesCleared, clearType) {
            let garbage = 0;
            // Basic: not for 1-line clears
            if (linesCleared >= 2 && !clearType.tSpinType) {
                // Not a T-spin
                switch(linesCleared) {
                    case 2: garbage = 1; break;
                    case 3: garbage = 2; break;
                    case 4: garbage = 4; break; // Tetris
                    default: break; // case 1: nothing
                }
            }
            // T-spin bonuses
            if (clearType.tSpinType) {
                if (clearType.tSpinType === 'mini') garbage = 1;
                if (clearType.tSpinType === 1) garbage = 2;
                if (clearType.tSpinType === 2) garbage = 4;
                if (clearType.tSpinType === 3) garbage = 6;
            }
            // Combo multiplier (cancels only if linesCleared > 0)
            if (clearType.combo && linesCleared > 0) {
                garbage += Math.floor(clearType.combo / 2);
            }
            // Back-to-back: cancel one incoming garbage line
            if (clearType.backToBack && garbage > 0) {
                // See: cancel logic in receiveGarbage
            }
            return garbage;
        }

        /**
         * Call this when lines are cleared (single, double, triple, Tetris, T-spin).
         * If linesCleared == 0, does nothing for garbage system.
         * @param {number} linesCleared
         * @param {object} clearType { tSpinType, backToBack, combo }
         */
        handleLineClearGarbage(linesCleared, clearType) {
            let outgoing = this.computeOutgoingGarbage(linesCleared, clearType);
            // Back-to-back cancel: absorb 1 of the incoming
            let absorbed = 0;
            if (clearType.backToBack && outgoing > 0 && this.garbageQueue > 0) {
                absorbed = 1;
                this.garbageQueue = Math.max(0, this.garbageQueue - 1);
                this.visualIncomingGarbage = this.garbageQueue; // Update for bar
                this.garbageNotify.received = 1;
                this.garbageNotify.timer = 60;
            }
            // If incoming, cancel as much as you send ("perfect cancel", e.g. Tetris vs Tetris)
            let cancel = Math.min(this.garbageQueue, outgoing);
            if (outgoing > 0 && this.garbageQueue > 0) {
                this.garbageQueue -= cancel;
                outgoing -= cancel;
                this.visualIncomingGarbage = this.garbageQueue;
                if (cancel > 0) {
                    this.garbageNotify.received = cancel;
                    this.garbageNotify.timer = 60;
                }
            }
            // Set notification for outgoing
            if (outgoing > 0) {
                this.pendingSentGarbage = outgoing;
                this.garbageNotify.sent = outgoing;
                this.garbageNotify.timer = 60;
            } else {
                this.garbageNotify.sent = 0;
            }
            // Add outgoing to opponent in real multiplayer, otherwise just show feedback
            // In singleplayer, simply show the visual not send actual
            // increase the outgoing garbage for visual feedback
            this.visualOutgoingGarbage = outgoing;
            // If opponent existed: would send outgoing as garbage lines!
        }

        /*
         * Queue garbage arrival (call e.g. from opponent in 1v1, or manual test).
         * @param {number} lines
         */
        enqueueIncomingGarbage(lines) {
            if (lines > 0) {
                this.garbageQueue += lines;
                this.visualIncomingGarbage = this.garbageQueue;
                this.garbageNotify.received = lines;
                this.garbageNotify.timer = 60;
            }
        }

        /*
         * At the start of piece drop, before gravity/lockdown, call this to apply garbage (if any).
         * Handles the rising animation and actual grid transfer.
         * Call once per piece placement (or during tick if wanted for animation).
         */
        applyGarbageIfNeeded() {
            if (this.garbageQueue > 0 && !this.garbageRisingEvent) {
                // Start animation: rising effect (visual only for 18 ticks, i.e. 0.3s at 60fps)
                let n = Math.min(this.garbageQueue, 4); // max 4 lines at once for smoothness
                this.garbageRiseRows = [];
                for (let i=0; i<n; i++) {
                    // Row: fill with 'garbage' except for hole
                    let hole = Math.floor(this.garbagePRNG() * this.cols);
                    let row = new Array(this.cols).fill('garbage');
                    row[hole] = 0;
                    this.garbageRiseRows.push(row);
                }
                this.garbageRisingEvent = true;
                this.garbageRiseTimer = 0;
            }
            // Animation handled in tick loop (game/main loop)
        }

        /* Call from main loop when garbageRisingEvent is true - performs animation and merges rows when done. */
        tickGarbageRising() {
            if (!this.garbageRisingEvent) return;
            this.garbageRiseTimer++;
            if (this.garbageRiseTimer >= 18) {
                // Merge garbage into board
                this.grid.splice(0, this.garbageRiseRows.length); // Remove top rows
                for (let i=0; i<this.garbageRiseRows.length; i++) {
                    this.grid.push(this.garbageRiseRows[i].slice());
                }
                this.garbageQueue -= this.garbageRiseRows.length;
                if (this.garbageQueue < 0) this.garbageQueue = 0;
                this.visualIncomingGarbage = this.garbageQueue;
                this.garbageRisingEvent = false;
                this.garbageRiseRows = [];
                this.garbageRiseTimer = 0;
            }
        }

        // Should be called in main game tick
        tickTimers() {
            if (this.garbageNotify.timer > 0) {
                this.garbageNotify.timer--;
            } else {
                this.garbageNotify.sent = 0;
                this.garbageNotify.received = 0;
            }
        }

        // --- For renderer --- //
        /** How much garbage is pending? (for red bar visual) */
        getIncomingGarbageBar() {
            return this.visualIncomingGarbage || 0;
        }
        /** Outgoing garbage notification */
        getOutgoingGarbageSent() {
            return this.garbageNotify.sent;
        }
        /** Incoming garbage notification (just absorbed/canceled) */
        getIncomingGarbageReceived() {
            return this.garbageNotify.received;
        }
        /** Show rising animation? */
        isGarbageRising() {
            return !!this.garbageRisingEvent;
        }
        /** Track combo streak for scoring and visual. Call on every clear when linesCleared > 0. */
        updateCombo(linesCleared) {
            if (linesCleared > 0) {
                this.comboCounter++;
                if (this.comboCounter > this.maxCombo) this.maxCombo = this.comboCounter;
            } else {
                this.comboCounter = 0;
            }
        }
        /* Call at start/end of piece locks, as needed in game loop */

    }

    return TetrisGame;
}));
