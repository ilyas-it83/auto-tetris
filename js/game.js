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
            this.lastComboWas = 0;
            this.comboScoreTable = [0, 50, 100, 150]; // [none, 1, 2, 3+]
            this.comboMilestones = [2, 3, 5, 10];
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
            // T-Spin tracking etc ...
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.pieces = {
                I: { shape: [[1,1,1,1]], color: '#00ffff', type: 'I' },
                O: { shape: [[1,1], [1,1]], color: '#ffff00', type: 'O' },
                T: { shape: [[0,1,0], [1,1,1]], color: '#ff00ff', type: 'T' },
                S: { shape: [[0,1,1], [1,1,0]], color: '#00ff00', type: 'S' },
                Z: { shape: [[1,1,0], [0,1,1]], color: '#ff0000', type: 'Z' },
                J: { shape: [[1,0,0],[1,1,1]], color: '#0000ff', type: 'J' },
                L: { shape: [[0,0,1],[1,1,1]], color: '#ffa500', type: 'L' }
            };
            // ... more initializations
        }
        createGrid() {
            let grid = [];
            for (let i = 0; i < this.rows; i++) {
                grid.push(new Array(this.cols).fill(0));
            }
            return grid;
        }
        // ---- COMBO SYSTEM LOGIC ----
        processLineClear(numCleared) {
            // Called whenever lines are cleared
            if (numCleared > 0) {
                this.comboCounter++;
                if (this.comboCounter > this.maxCombo) {
                    this.maxCombo = this.comboCounter;
                }
                // Audio-visual feedback: handled by renderer/main
                this.comboEffectTimer = 30; // ~0.5s
                this.comboEffectType = this.comboCounter;
                // Combo scoring
                let comboScore = 0;
                if (this.comboCounter === 1) comboScore = this.comboScoreTable[1];
                else if (this.comboCounter === 2) comboScore = this.comboScoreTable[2];
                else if (this.comboCounter >= 3) comboScore = this.comboScoreTable[3];
                this.score += comboScore;
                this.lastComboWas = this.comboCounter;
                // Multiplayer garbage
                if (this.isMultiplayer) {
                    let bonusGarbage = Math.floor(this.comboCounter/2);
                    this.pendingSentGarbage += bonusGarbage;
                    this.comboGarbage += bonusGarbage;
                }
                this.comboMilestoneReached = this.comboMilestones.includes(this.comboCounter);
                if (typeof window !== 'undefined') {
                    // Sound (if unlocked)
                    let audio = document.getElementById('combo-sound');
                    if (audio && audio.paused) {
                        try { audio.currentTime = 0; audio.play(); } catch(e){}
                    }
                }
            } else {
                if (this.comboCounter > 0) {
                    this.lastComboWas = this.comboCounter;
                }
                this.comboCounter = 0;
                this.comboEffectTimer = 0;
                this.comboEffectType = '';
                this.comboMilestoneReached = false;
            }
        }
        // Call this when placing a piece (lockdown)
        onPiecePlaced(lineCleared) {
            this.processLineClear(lineCleared);
            // ... any other post-lock logic
        }
        getComboCounter() { return this.comboCounter; }
        getMaxCombo() { return this.maxCombo; }
        getComboScoreFor(combo) {
            if (combo === 1) return this.comboScoreTable[1];
            else if (combo === 2) return this.comboScoreTable[2];
            else if (combo >= 3) return this.comboScoreTable[3];
            return 0;
        }
        getCurrentComboScore() {
            return this.getComboScoreFor(this.comboCounter);
        }
        getComboEffectActive() { return this.comboEffectTimer > 0; }
        getComboEffectType() { return this.comboEffectType; }
        decrementComboEffectTimer() {
            if (this.comboEffectTimer > 0) this.comboEffectTimer--;
        }
        getComboMilestoneReached() { return this.comboMilestoneReached; }
        // --- Continue core engine code (fall, rotate, collision etc) ---
        // ...
    }
    return TetrisGame;
}));
