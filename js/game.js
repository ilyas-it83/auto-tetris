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
            // Combo system
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.comboScoreTable = [0, 50, 100, 150];
            this.comboMilestones = [2, 3, 5, 10];
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboDisplayTimer = 0;
            this.comboMilestoneReached = false;
            this.comboGarbage = 0;
            this.lastComboClear = false;
            this.comboActive = false;
            this.lastMoveClearedLines = false;
            // Garbage system additions
            this.garbageQueue = 0;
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
            this.lastMoveTSpin = null; // null, "mini", 1, 2, or 3
            this.tetrisBackToBack = false;
            this.lastClearWasTetrisOrTspin = false;
            this.comboMultiplier = 0;
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            this.pieces = this.getPieceDefinitions();
            this.incomingGarbageBar = 0;
            this.pendingSentGarbage = 0;
            this.pendingIncomingGarbage = 0;
            this.pendingIncomingQueue = [];
            this.comboChain = 0;
            this.backToBack = false;
            this.comboDisplayText = '';
            // For AI/backward compat...
            this.aiAutoPlay = false;
        }
        createGrid() {
            let arr = [];
            for (let r = 0; r < this.rows; r++) {
                arr.push(new Array(this.cols).fill(0));
            }
            return arr;
        }
        getPieceDefinitions() {
            return {
                I: { shape:[[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], color:"#00f0f0", spawn:{x:3,y:-1} },
                J: { shape:[[1,0,0],[1,1,1],[0,0,0]], color:"#0000f0", spawn:{x:3,y:0} },
                L: { shape:[[0,0,1],[1,1,1],[0,0,0]], color:"#f0a000", spawn:{x:3,y:0} },
                O: { shape:[[1,1],[1,1]], color:"#f0f000", spawn:{x:4,y:0} },
                S: { shape:[[0,1,1],[1,1,0],[0,0,0]], color:"#00f000", spawn:{x:3,y:0} },
                T: { shape:[[0,1,0],[1,1,1],[0,0,0]], color:"#a000f0", spawn:{x:3,y:0} },
                Z: { shape:[[1,1,0],[0,1,1],[0,0,0]], color:"#f00000", spawn:{x:3,y:0} },
            };
        }
        // ... other methods unchanged ...

        spawnPiece() {
            // ... placeholder for existing implementation ...
        }
        step() {
            // ... exists for game tick loop ...
        }
        // MAIN: Method to handle placing a piece and handling line clear(s) and combo
        lockPiece() {
            if (!this.currentPiece) return;
            let placed = false;
            // Place current piece onto grid
            for (let row = 0; row < this.currentPiece.shape.length; row++) {
                for (let col = 0; col < this.currentPiece.shape[row].length; col++) {
                    if (this.currentPiece.shape[row][col]) {
                        let x = this.currentPiece.x + col;
                        let y = this.currentPiece.y + row;
                        if (y >= 0 && y < this.rows && x >= 0 && x < this.cols) {
                            this.grid[y][x] = this.currentPiece.color;
                            placed = true;
                        }
                    }
                }
            }
            // Check for line clears
            let linesCleared = this.clearLines();

            // ====== COMBO SYSTEM LOGIC ======
            if (linesCleared > 0) {
                // Combo increases on consecutive clears
                this.comboCounter++;
                this.lastMoveClearedLines = true;
                if (this.comboCounter > this.maxCombo) {
                    this.maxCombo = this.comboCounter;
                }
                let comboScoreAward = 0;
                if (this.comboCounter >= 1) {
                    if (this.comboCounter == 1) comboScoreAward = 50;
                    else if (this.comboCounter == 2) comboScoreAward = 100;
                    else comboScoreAward = 150; // Combo 3+
                }
                this.score += comboScoreAward;

                // Milestone effect
                if (this.comboMilestones.includes(this.comboCounter)) {
                    this.comboDisplayText = 'COMBO x' + this.comboCounter + '!';
                    this.comboEffectTimer = 30; // frames
                    this.comboEffectType = 'milestone';
                    this.comboMilestoneReached = true;
                    if (typeof document !== 'undefined') {
                        let ceff = document.getElementById('combo-effect');
                        if (ceff) {
                            ceff.innerText = this.comboDisplayText;
                            ceff.style.display = 'block';
                            ceff.className = 'combo-pop';
                        }
                        let snd = document.getElementById('combo-sound');
                        if (snd && snd.play) {
                            snd.currentTime = 0; snd.play();
                        }
                    }
                } else if (this.comboCounter > 1) {
                    this.comboDisplayText = 'Combo x' + this.comboCounter;
                    this.comboEffectTimer = 18;
                    this.comboEffectType = 'normal';
                    if (typeof document !== 'undefined') {
                        let ceff = document.getElementById('combo-effect');
                        if (ceff) {
                            ceff.innerText = this.comboDisplayText;
                            ceff.style.display = 'block';
                            ceff.className = 'combo-pop';
                        }
                        let snd = document.getElementById('combo-sound');
                        if (snd && snd.play) {
                            snd.currentTime = 0; snd.play();
                        }
                    }
                }
                // Multiplayer: send garbage for combo (1 per 2 combo count)
                if (this.isMultiplayer) {
                    let comboGarbage = 0;
                    if (this.comboCounter >= 2) {
                        // Only send new garbage when combo increases (do NOT add old combo garbage again!)
                        // For combo 2, send 1; combo 3, send another 1 (total 2), combo 4, send 2 (total 4), etc
                        comboGarbage = Math.floor(this.comboCounter / 2) - Math.floor((this.comboCounter - 1) / 2);
                        if (comboGarbage > 0) {
                            this.pendingSentGarbage += comboGarbage;
                            this.visualOutgoingGarbage = comboGarbage;
                            this.garbageNotify.sent = comboGarbage;
                            this.garbageNotify.timer = 30;
                        }
                    }
                }
            } else {
                // Combo breaks (place without clearing)
                if (this.comboCounter > 0) {
                    // Visual feedback for losing combo
                    if (typeof document !== 'undefined') {
                        let ceff = document.getElementById('combo-effect');
                        if (ceff) {
                            ceff.innerText = '';
                            ceff.style.display = 'none';
                            ceff.className = '';
                        }
                    }
                }
                this.comboCounter = 0;
                this.lastMoveClearedLines = false;
            }
            // ====== END COMBO SYSTEM LOGIC ======

            this.spawnPiece();
        }
        // called at every animation frame, used for combo/milestone effect
        tickComboEffect() {
            if (this.comboEffectTimer > 0) {
                this.comboEffectTimer--;
                if (this.comboEffectTimer === 0) {
                    if (typeof document !== 'undefined') {
                        let ceff = document.getElementById('combo-effect');
                        if (ceff) {
                            ceff.style.display = 'none';
                            ceff.innerText = '';
                            ceff.className = '';
                        }
                    }
                }
            }
        }
        clearLines() {
            let linesToClear = [];
            for (let row = 0; row < this.rows; row++) {
                if (this.grid[row].every(cell => cell !== 0 && cell !== 'garbage')) {
                    linesToClear.push(row);
                }
            }
            for (let i = linesToClear.length - 1; i >= 0; i--) {
                this.grid.splice(linesToClear[i], 1);
                this.grid.unshift(new Array(this.cols).fill(0));
            }
            if (linesToClear.length > 0) {
                this.lines += linesToClear.length;
                this.score += linesToClear.length * 100; // base scoring
            }
            return linesToClear.length;
        }
        // ... all other methods unchanged ...
    }

    return TetrisGame;
}));
