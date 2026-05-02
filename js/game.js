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
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            this.incomingGarbageBar = 0;
            this.visualGarbageBarValue = 0;
            this.visualGarbageRiseAnimation = false;
            this.visualGarbageRiseRows = [];
        }

        createGrid() {
            let grid = [];
            for (let r = 0; r < this.rows; r++) {
                const row = new Array(this.cols).fill(0);
                grid.push(row);
            }
            return grid;
        }

        // Accepts the number of lines cleared
        onLinesCleared(lineCount) {
            // --- Combo Logic ---
            if (lineCount > 0) {
                if (!this.lastMoveClearedLines) {
                    this.comboCounter = 1;
                } else {
                    this.comboCounter++;
                }
                this.comboActive = true;
                if (this.comboCounter > this.maxCombo) {
                    this.maxCombo = this.comboCounter;
                }
                this.lastMoveClearedLines = true;
                // Combo points
                let comboAward = 0;
                if (this.comboCounter === 1) comboAward = this.comboScoreTable[1];
                else if (this.comboCounter === 2) comboAward = this.comboScoreTable[2];
                else if (this.comboCounter >= 3) comboAward = this.comboScoreTable[3];
                this.score += comboAward;

                this.comboDisplayText = this.comboCounter === 1 ? '+50 combo!' : (
                    this.comboCounter === 2 ? '+100 combo!'
                    : `+${150} combo! Combo x${this.comboCounter}`
                );
                this.comboDisplayTimer = 40; // frames

                // Play SFX for combo milestones
                if (typeof document !== 'undefined') {
                    if (this.comboMilestones.includes(this.comboCounter)) {
                        let audio = document.getElementById('combo-sound');
                        if (audio) {
                            audio.currentTime = 0;
                            audio.play();
                        }
                        // Visually pop
                        let ce = document.getElementById('combo-effect');
                        if (ce) {
                            ce.textContent = `COMBO x${this.comboCounter}!`;
                            ce.style.display = 'block';
                            ce.classList.remove('combo-pop');
                            // force reflow
                            ce.offsetWidth;
                            ce.classList.add('combo-pop');
                            setTimeout(function() { ce.style.display = 'none'; }, 800);
                        }
                    }
                }

                // --- Multiplayer: combo garbage ---
                if (this.isMultiplayer) {
                    let extraGarbage = Math.floor(this.comboCounter / 2);  // 1 per 2 combo (rounded down)
                    if (extraGarbage > 0) {
                        this.sendComboGarbage(extraGarbage);
                    }
                }
            } else {
                // Combo breaks (if the previous move was part of a combo)
                if (this.comboActive) {
                    this.comboActive = false;
                }
                if (this.comboCounter > 0 && this.lastMoveClearedLines) {
                    // The last move cleared lines, but now the player missed a clear and broke the combo
                    this.comboCounter = 0;
                    this.comboDisplayText = '';
                    this.comboDisplayTimer = 0;
                }
                this.lastMoveClearedLines = false;
            }
        }

        // Called when a piece is locked in place
        onPiecePlaced(linesCleared) {
            // Called whenever a piece is fixed
            this.onLinesCleared(linesCleared);
        }

        sendComboGarbage(amount) {
            // Outgoing garbage for multiplayer, triggered by combo
            // For real multiplayer, would hook to send-event mechanism
            this.garbageNotify.sent += amount;
            this.visualOutgoingGarbage += amount;
            // This is just a placeholder for integration with multiplayer systems
        }

        getComboCount() {
            return this.comboCounter;
        }

        getMaxCombo() {
            return this.maxCombo;
        }

        getComboDisplayText() {
            return this.comboDisplayText;
        }

        getComboDisplayTimer() {
            return this.comboDisplayTimer;
        }

        updateComboDisplay() {
            if (this.comboDisplayTimer > 0) {
                this.comboDisplayTimer--;
                if (this.comboDisplayTimer === 0) {
                    this.comboDisplayText = '';
                    var ce = (typeof document !== 'undefined') ? document.getElementById('combo-effect') : null;
                    if (ce) ce.style.display = 'none';
                }
            }
        }

        // Score accessor for renderer/main
        getScore() {
            return this.score;
        }

        // ... The rest of the game logic, board, pieces, collision, scoring, etc ...
        // ... Maintain backward compatibility ...
    }

    return TetrisGame;
}));
