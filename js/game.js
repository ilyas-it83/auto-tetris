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
            this.pendingSentGarbage = 0;
            // Garbage cancel system
            this.pendingIncomingGarbage = 0;
            this.pendingIncomingQueue = [];
            this.comboChain = 0;
            this.backToBack = false;
        }
        createGrid() {
            let grid = [];
            for (let row = 0; row < this.rows; row++) {
                grid[row] = new Array(this.cols).fill(0); // 0 = empty
            }
            return grid;
        }
        getPieceDefinitions() {
            // Basic Tetris pieces: I, O, T, S, Z, J, L
            return {
                I: {
                    shape: [
                        [0,0,0,0],
                        [1,1,1,1],
                        [0,0,0,0],
                        [0,0,0,0]
                    ], color: '#0ff'
                },
                O: {
                    shape: [
                        [1,1],
                        [1,1]
                    ], color: '#ff0'
                },
                T: {
                    shape: [
                        [0,1,0],
                        [1,1,1],
                        [0,0,0]
                    ], color: '#a0f'
                },
                S: {
                    shape: [
                        [0,1,1],
                        [1,1,0],
                        [0,0,0]
                    ], color: '#0f0'
                },
                Z: {
                    shape: [
                        [1,1,0],
                        [0,1,1],
                        [0,0,0]
                    ], color: '#f00'
                },
                J: {
                    shape: [
                        [1,0,0],
                        [1,1,1],
                        [0,0,0]
                    ], color: '#00f'
                },
                L: {
                    shape: [
                        [0,0,1],
                        [1,1,1],
                        [0,0,0]
                    ], color: '#fa0'
                }
            };
        }
        // --- COMBO SYSTEM: track and apply combo on line clear ---
        linesClearedHandler(linesCleared) {
            if (linesCleared > 0) {
                this.comboCounter++;
                if (this.comboCounter > this.maxCombo) {
                    this.maxCombo = this.comboCounter;
                }
                this.comboActive = true;
                // Combo Bonus Point Award
                let comboScore = 0;
                if (this.comboCounter === 1) comboScore = this.comboScoreTable[1];
                else if (this.comboCounter === 2) comboScore = this.comboScoreTable[2];
                else if (this.comboCounter >= 3) comboScore = this.comboScoreTable[3];
                this.score += comboScore;
                this.comboBonusPointsLast = comboScore;
                // Multiplay: send garbage
                if (this.isMultiplayer) {
                    // 1 garbage per every 2 combo
                    let bonusGarbage = Math.floor(this.comboCounter / 2);
                    this.pendingSentGarbage += bonusGarbage;
                    this.comboGarbage = bonusGarbage;
                } else {
                    this.comboGarbage = 0;
                }
                // Combo visual/audio effect setup
                this.comboEffectTimer = 36; // frames for effect (adjust as needed)
                this.comboEffectType = (this.comboMilestones.indexOf(this.comboCounter) !== -1) ? 'milestone' : 'normal';
                this.comboDisplayTimer = 45;
                this.comboMilestoneReached = (this.comboMilestones.indexOf(this.comboCounter) !== -1);
                if (typeof window !== 'undefined' && typeof document !== 'undefined') {
                    const effectDiv = document.getElementById('combo-effect');
                    if (effectDiv) {
                        effectDiv.innerText = (this.comboCounter > 1 ? `COMBO x${this.comboCounter}!` : `Combo!`);
                        effectDiv.classList.remove('combo-pop');
                        void effectDiv.offsetWidth; // restart animation
                        effectDiv.classList.add('combo-pop');
                        effectDiv.style.display = 'block';
                    }
                    if (this.comboEffectType === 'milestone') {
                        this.comboMilestoneReached = true;
                    }
                    // Play sound
                    const comboSound = document.getElementById('combo-sound');
                    if (comboSound) {
                        try { comboSound.currentTime = 0; comboSound.play(); } catch(e){}
                    }
                }
            } else {
                // Combo break, only break if we were already in a combo
                if (this.comboCounter > 0 && this.comboActive) {
                    this.comboEffectTimer = 24;
                    this.comboEffectType = 'break';
                    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
                        const effectDiv = document.getElementById('combo-effect');
                        if (effectDiv) {
                            effectDiv.innerText = 'Combo Broken';
                            effectDiv.classList.remove('combo-pop');
                            void effectDiv.offsetWidth;
                            effectDiv.classList.add('combo-pop');
                            effectDiv.style.display = 'block';
                        }
                    }
                }
                this.comboCounter = 0; // reset combo
                this.comboActive = false;
                this.comboBonusPointsLast = 0;
                this.comboGarbage = 0;
            }
        }
        // Replace wherever you perform the line clear logic, e.g. after placing a piece:
        handlePiecePlacement(linesCleared) {
            // Typical line clear/score update code...
            this.lines += linesCleared;
            // Combo Handler
            this.linesClearedHandler(linesCleared);
            // ...rest of placement logic
        }
        // --- END COMBO SYSTEM ---

        // API: for main.js/renderer.js/UI to get combo info
        getComboCounter() { return this.comboCounter; }
        getMaxCombo() { return this.maxCombo; }
        getComboBonusPoints() { return this.comboBonusPointsLast || 0; }
        getComboGarbage() { return this.comboGarbage || 0; }
        getComboEffectInfo() { return {
            timer: this.comboEffectTimer,
            type: this.comboEffectType,
            milestone: this.comboMilestoneReached,
            display: this.comboDisplayTimer
        }; }
        decrementComboEffectTimers() {
            if (this.comboEffectTimer > 0) this.comboEffectTimer--;
            if (this.comboDisplayTimer > 0) this.comboDisplayTimer--;
            else {
                if (typeof window !== 'undefined' && typeof document !== 'undefined') {
                    const effectDiv = document.getElementById('combo-effect');
                    if (effectDiv) {
                        effectDiv.style.display = 'none';
                        effectDiv.classList.remove('combo-pop');
                    }
                }
            }
        }
        // Add this in your game update loop:
        update() {
          // ...normal game update code...
          // Combo animation feedback timer
          this.decrementComboEffectTimers();
          // ...rest of game update...
        }
    }

    return TetrisGame;
}));
