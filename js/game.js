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
            this.comboCounter = 0; // Current combo chain length
            this.maxCombo = 0; // Max combo this game
            this.comboScoreTable = [0,50,100,150]; // Bonus for combo
            this.comboMilestones = [2,3,5,10];
            this.comboMilestoneReached = false;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboDisplayTimer = 0;
            this.comboGarbage = 0;
            this.lastMoveClearedLines = false;
            this.comboActive = false;
            this.comboChain = 0; // For multiplayer garbage
            this.comboDisplayText = '';

            // --- Garbage system additions ---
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
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            this.incomingGarbageBar = 0;
            this.pendingSentGarbage = 0;
            this.backToBack = false;
            // --- End garbage ---
            this.pieces = this.getPieceDefinitions();
        }

        createGrid() {
            let grid = [];
            for (let r = 0; r < this.rows; r++) {
                grid.push(new Array(this.cols).fill(0));
            }
            return grid;
        }

        getPieceDefinitions() {
            // Omitted for brevity (pieces setup) - same as before
            return [
                // I
                {
                    shape: [
                        [0,0,0,0],
                        [1,1,1,1],
                        [0,0,0,0],
                        [0,0,0,0]
                    ], color: '#42f5e6'
                },
                // J
                {
                    shape: [
                        [1,0,0],
                        [1,1,1],
                        [0,0,0]
                    ], color: '#4267f5'
                },
                // L
                {
                    shape: [
                        [0,0,1],
                        [1,1,1],
                        [0,0,0]
                    ], color: '#f5b642'
                },
                // O
                {
                    shape: [
                        [1,1],
                        [1,1]
                    ], color: '#f5e642'
                },
                // S
                {
                    shape: [
                        [0,1,1],
                        [1,1,0],
                        [0,0,0]
                    ], color: '#67f542'
                },
                // T
                {
                    shape: [
                        [0,1,0],
                        [1,1,1],
                        [0,0,0]
                    ], color: '#a742f5'
                },
                // Z
                {
                    shape: [
                        [1,1,0],
                        [0,1,1],
                        [0,0,0]
                    ], color: '#f54242'
                }
            ];
        }

        nextPieceRandom() {
            // Chooser - could be 7-bag, here: basic random
            const idx = Math.floor(Math.random() * this.pieces.length);
            const pieceDef = this.pieces[idx];
            return {
                shape: pieceDef.shape.map(row=>row.slice()),
                color: pieceDef.color,
                x: Math.floor((this.cols - pieceDef.shape[0].length) / 2),
                y: -pieceDef.shape.length + 1,
                rotation: 0,
                type: idx
            };
        }

        spawnPiece() {
            this.currentPiece = this.nextPiece ? this.nextPiece : this.nextPieceRandom();
            this.nextPiece = this.nextPieceRandom();
            if (this.collision(0,0,this.currentPiece.shape)) {
                this.gameOver = true;
            }
        }

        collision(dx = 0, dy = 0, shape = null) {
            let p = this.currentPiece;
            shape = shape || p.shape;
            let px = p.x + dx;
            let py = p.y + dy;
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col]) {
                        let x = px + col;
                        let y = py + row;
                        if (x < 0 || x >= this.cols || y >= this.rows) return true;
                        if (y >= 0 && this.grid[y][x]) return true;
                    }
                }
            }
            return false;
        }

        mergePiece() {
            let p = this.currentPiece;
            for (let row = 0; row < p.shape.length; row++) {
                for (let col = 0; col < p.shape[row].length; col++) {
                    if (p.shape[row][col]) {
                        let x = p.x + col;
                        let y = p.y + row;
                        if (y >= 0) {
                            this.grid[y][x] = p.color;
                        }
                    }
                }
            }
        }

        rotate() {
            if (!this.currentPiece) return;
            let p = this.currentPiece;
            let newShape = [];
            for (let x = 0; x < p.shape[0].length; x++) {
                newShape[x] = [];
                for (let y = p.shape.length - 1; y >= 0; y--) {
                    newShape[x][p.shape.length - 1 - y] = p.shape[y][x];
                }
            }
            if (!this.collision(0,0,newShape)) {
                p.shape = newShape;
            }
        }

        step() {
            if (this.gameOver || this.paused) return;
            if (!this.currentPiece) {
                this.spawnPiece();
            }
            if (!this.collision(0, 1)) {
                this.currentPiece.y++;
            } else {
                // LOCK PIECE
                this.mergePiece();
                // COMBO: Determine if this move clears a line
                let cleared = this.clearLines();
                this.applyComboSystem(cleared);
                this.spawnPiece();
            }
        }

        drop() {
            if (this.gameOver || this.paused) return;
            while (!this.collision(0, 1)) {
                this.currentPiece.y++;
            }
            this.step();
        }

        clearLines() {
            let linesToClear = [];
            for (let row = 0; row < this.rows; row++) {
                if (this.grid[row].every(cell => cell)) {
                    linesToClear.push(row);
                }
            }
            let cleared = linesToClear.length;
            if (cleared > 0) {
                for (let idx of linesToClear) {
                    this.grid.splice(idx,1);
                    this.grid.unshift(new Array(this.cols).fill(0));
                }
                this.lines += cleared;
                // Scoring (base)
                this.score += this.lineScore(cleared);
            }
            return cleared;
        }

        lineScore(lines) {
            const table = [0,40,100,300,1200];
            return table[lines] || 0;
        }

        // --- COMBO SYSTEM --- //
        // Accepts number of lines cleared (integer)
        applyComboSystem(linesCleared) {
            if (linesCleared > 0) {
                // Combo is continuing
                // FIX: Combo chain should start at 1 for first clear
                if (this.comboCounter === 0) {
                    this.comboCounter = 1;
                } else {
                    this.comboCounter++;
                }
                if (this.comboCounter > this.maxCombo) {
                    this.maxCombo = this.comboCounter;
                }
                // Display/animate feedback
                this.comboDisplayText = this.comboCounter > 1 ? `COMBO x${this.comboCounter}!` : `Combo!`;
                this.comboDisplayTimer = 40; // frames
                // Audio effect (if available)
                if (typeof window !== "undefined" && window.document) {
                    let snd = document.getElementById('combo-sound');
                    if (snd) {
                        try { snd.currentTime = 0; snd.play(); } catch (e) {}
                    }
                }
                // Combo score bonus
                let points = 0;
                if (this.comboCounter === 1) points = this.comboScoreTable[1];
                else if (this.comboCounter === 2) points = this.comboScoreTable[2];
                else if (this.comboCounter >= 3) points = this.comboScoreTable[3];
                this.score += points;
                // In multiplayer: send garbage based on combo chain
                if (this.isMultiplayer) {
                    // 1 garbage per 2 combo (rounded down, min 0)
                    let garbage = Math.floor(this.comboCounter / 2);
                    if (garbage > 0) {
                        this.sendComboGarbage(garbage);
                    }
                }
                // Milestone VFX/SFX
                if (this.comboMilestones.includes(this.comboCounter)) {
                    this.comboEffectType = 'milestone';
                    this.comboEffectTimer = 30; // frames
                    this.comboMilestoneReached = true;
                } else {
                    this.comboEffectType = 'combo';
                    this.comboEffectTimer = 20;
                    this.comboMilestoneReached = false;
                }
            } else {
                // No lines cleared: reset combo
                if (this.comboCounter > 0) {
                    this.comboDisplayText = '';
                    this.comboDisplayTimer = 0;
                }
                this.comboCounter = 0;
                this.comboEffectType = '';
                this.comboEffectTimer = 0;
                this.comboMilestoneReached = false;
            }
        }

        sendComboGarbage(garbageLines) {
            // Placeholder - in real multiplayer, send garbage to opponent
            // You could expect some global function/event:
            // Multiplayer.sendGarbageToOpponent(garbageLines);
            // Here, we just visually demo outgoing garbage:
            this.visualOutgoingGarbage = garbageLines;
            // (Can be hooked into multiplayer code if exists)
        }

        getComboCounter() {
            return this.comboCounter;
        }
        getMaxCombo() {
            return this.maxCombo;
        }
        getComboDisplayText() {
            return this.comboDisplayText;
        }
        getComboEffectType() {
            return this.comboEffectType;
        }
        getComboEffectTimer() {
            return this.comboEffectTimer;
        }
        decrementComboEffectTimer() {
            if (this.comboEffectTimer > 0) this.comboEffectTimer--;
        }
        getComboMilestoneReached() {
            return this.comboMilestoneReached;
        }
        getComboPointsForTest(chain) {
            // Used in test
            if (chain === 1) return this.comboScoreTable[1];
            if (chain === 2) return this.comboScoreTable[2];
            if (chain >= 3) return this.comboScoreTable[3];
            return 0;
        }
        // Other game logic and methods ...
        // (intentionally omitted for brevity)
    }

    return TetrisGame;
}));
