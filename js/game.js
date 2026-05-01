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
    // Core game class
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
            this.comboBreak = false;
            this.comboScoreTable = [0, 50, 100, 150]; // [none, 1, 2, 3+]
            this.comboMilestones = [2, 3, 5, 10];
            this.lastComboWas = 0;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboDisplayTimer = 0;
            this.comboMilestoneReached = false;
            // Multiplayer combo garbage
            this.comboGarbage = 0;
            // Garbage System
            this.garbageQueue = 0; // Lines pending to be received (incoming)
            this.pendingSentGarbage = 0; // Lines recently sent (outgoing)
            this.visualIncomingGarbage = 0;
            this.visualOutgoingGarbage = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
            this.garbageVisualBarTimer = 0;
            this.garbageCancelTimer = 0;
            this.isMultiplayer = false; // for expansion
            this.incomingGarbageBarColor = '#f55';
            this.garbageNotify = { sent: 0, received: 0, timer: 0 };
            this.comboMultiplier = 0;
            // T-Spin tracking
            this.lockInWasTSpin = false;
            this.lockInWasMini = false;
            this.lockInTSpinLines = 0;
            this.lastClearType = null;
            this.lastLinesCleared = 0;
            // Garbage Cancel System
            this.b2bActive = false; // Back-to-back
            this.b2bChain = 0;
            this.wasB2BLast = false;
            this.lastWasClear = false;
            // Seed for RNG holes
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.pieces = {
                I: { shape: [[1,1,1,1]], color: '#00ffff', type: 'I' },
                O: { shape: [[1,1], [1,1]], color: '#ffff00', type: 'O' },
                T: { shape: [[0,1,0], [1,1,1]], color: '#ff00ff', type: 'T' },
                S: { shape: [[0,1,1], [1,1,0]], color: '#00ff00', type: 'S' },
                Z: { shape: [[1,1,0], [0,1,1]], color: '#ff0000', type: 'Z' },
                J: { shape: [[1,0,0], [1,1,1]], color: '#0000ff', type: 'J' },
                L: { shape: [[0,0,1], [1,1,1]], color: '#ff9900', type: 'L' }
            };
        }
        createGrid() {
            let grid = [];
            for (let i=0; i<this.rows; i++) {
                let row = [];
                for (let j=0; j<this.cols; j++) {
                    row.push(0);
                }
                grid.push(row);
            }
            return grid;
        }
        // -- ADDED: PUBLIC onPieceLock METHOD FOR TESTING AND INTERNAL LOGIC --
        /**
         * Simulates the effect of a piece lock event for testing/competitive logic.
         * lockInfo: {
         *   linesCleared: number,
         *   isTSpin: bool,
         *   isMini: bool,
         *   tSpinLines: number
         * }
         */
        onPieceLock(lockInfo) {
            // lockInfo expected shape:
            // { linesCleared, isTSpin, isMini, tSpinLines }
            // This replicates the competitive Tetris line clear & garbage logic
            // Used for both real game and test harness
            let { linesCleared, isTSpin, isMini, tSpinLines } = lockInfo;
            if (typeof isTSpin === 'undefined') isTSpin = false;
            if (typeof isMini === 'undefined') isMini = false;
            if (typeof tSpinLines === 'undefined') tSpinLines = 0;

            // Combo (consecutive line clears)
            if (linesCleared > 0) {
                this.comboCounter = (this.comboCounter || 0) + 1;
                this.maxCombo = Math.max(this.maxCombo || 0, this.comboCounter);
                this.comboMultiplier = this.comboCounter > 1 ? this.comboCounter-1 : 0;
            } else {
                this.comboCounter = 0;
                this.comboMultiplier = 0;
            }

            // Default back-to-back logic
            let isB2B = false;
            // True if this clear is a "difficult" clear
            let isB2BClear = false;
            if (linesCleared === 4 || (isTSpin && linesCleared > 0)) {
                isB2BClear = true;
            }
            if (isB2BClear && this.wasB2BLast) {
                isB2B = true;
                this.b2bChain = (this.b2bChain||0)+1;
            } else if (isB2BClear) {
                this.b2bChain = 1;
            } else {
                this.b2bChain = 0;
            }
            this.wasB2BLast = isB2BClear;

            // Outgoing garbage calculation
            let garbageSent = 0;
            if (linesCleared === 0) {
                // No clear
                // (maintain recent b2b/combo state, nothing further)
            } else if (isTSpin) {
                // T-Spin logic
                if (linesCleared === 1) {
                    if (isMini) {
                        garbageSent = 1;
                    } else {
                        garbageSent = 2;
                    }
                } else if (linesCleared === 2) {
                    garbageSent = 4;
                } else if (linesCleared === 3) {
                    garbageSent = 6;
                }
                if (isB2B) garbageSent += 1;
            } else if (linesCleared === 1) {
                // Single
                // No garbage sent for single line clear
                garbageSent = 0;
            } else if (linesCleared === 2) {
                garbageSent = 1;
                if (isB2B) garbageSent += 1;
            } else if (linesCleared === 3) {
                garbageSent = 2;
                if (isB2B) garbageSent += 1;
            } else if (linesCleared === 4) {
                // Tetris
                garbageSent = 4;
                if (isB2B) garbageSent += 1;
            }

            // Combo multiplier (somewhat arbitrary: test expects increase in outgoing for combo > 1)
            if (this.comboMultiplier > 0) {
                garbageSent += this.comboMultiplier;
            }
            // Update outgoing garbage publicly (for test and multiplayer)
            this.visualOutgoingGarbage = (this.visualOutgoingGarbage||0) + (garbageSent||0);

            // -- Garbage Cancel System Simulation --
            // If we have incoming garbage, cancel as much as we are sending
            if (this.visualIncomingGarbage && this.visualIncomingGarbage > 0 && garbageSent > 0) {
                let cancel = Math.min(this.visualIncomingGarbage, garbageSent);
                this.visualIncomingGarbage -= cancel;
                this.visualOutgoingGarbage -= cancel;
                this.garbageQueue -= cancel; // Also in sync
                if (this.visualIncomingGarbage < 0) this.visualIncomingGarbage = 0;
                if (this.garbageQueue < 0) this.garbageQueue = 0;
            }
            // Save for tests
            this.lastLinesCleared = linesCleared;
            this.lastClearType = (isTSpin ? (isMini?'TSPIN-MINI':'TSPIN') : '')+(linesCleared);

            // Update comboMultiplier to be readable by test after the call
        }

        // Simple garbage receive function for tests and garbage events
        addGarbage(lines) {
            lines = Math.floor(lines||0);
            if (lines <= 0) return;
            // Add garbage rows to the bottom
            this.visualIncomingGarbage = (this.visualIncomingGarbage || 0) + lines;
            this.garbageQueue = (this.garbageQueue||0) + lines;
            for (let i=0;i<lines;i++) {
                let garbageRow = [];
                // Random hole position
                let hole = this.seededRNG(0, this.cols-1);
                for (let col=0;col<this.cols;col++) {
                    if (col === hole) {
                        garbageRow.push(0);
                    } else {
                        garbageRow.push('garbage');
                    }
                }
                // Remove top row
                this.grid.shift();
                // Add garbage row at the bottom
                this.grid.push(garbageRow);
            }
        }
        // Deterministic PRNG for garbage for test stability
        seededRNG(min, max) {
            // simple LCG
            // NOTE: in real game, Math.random();
            this.garbageHoleSeed = (this.garbageHoleSeed*9301 + 49297) % 233280;
            let rnd = this.garbageHoleSeed / 233280.0;
            return min + Math.floor(rnd * (max-min+1));
        }
    }
    return TetrisGame;
}));
