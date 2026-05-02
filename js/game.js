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
            // Define pieces (O, I, S, Z, L, J, T)
            return {
                O: { shape: [ [1, 1], [1, 1] ], color: '#ffd700' },
                I: { shape: [ [0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0] ], color: '#00fff0' },
                S: { shape: [ [0,1,1], [1,1,0], [0,0,0] ], color: '#00ffa0' },
                Z: { shape: [ [1,1,0], [0,1,1], [0,0,0] ], color: '#ff0060' },
                L: { shape: [ [0,0,1], [1,1,1], [0,0,0] ], color: '#ff9900' },
                J: { shape: [ [1,0,0], [1,1,1], [0,0,0] ], color: '#0022ff' },
                T: { shape: [ [0,1,0], [1,1,1], [0,0,0] ], color: '#a020f0' }
            }
        }

        reset() {
            this.grid = this.createGrid();
            this.score = 0;
            this.lines = 0;
            this.level = 1;
            this.gameOver = false;
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.comboGarbage = 0;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboMilestoneReached = false;
            this.comboDisplayTimer = 0;
            this.currentPiece = this.spawnPiece();
            this.nextPiece = this.spawnPiece();
        }

        spawnPiece() {
            // Random piece selection
            var keys = Object.keys(this.pieces);
            var name = keys[Math.floor(Math.random()*keys.length)];
            var definition = this.pieces[name];
            return {
                name: name,
                shape: JSON.parse(JSON.stringify(definition.shape)),
                color: definition.color,
                x: Math.floor((this.cols - definition.shape[0].length) / 2),
                y: 0
            };
        }

        collision(dx = 0, dy = 0, testPiece = null) {
            let piece = testPiece || this.currentPiece;
            for(let row = 0; row < piece.shape.length; row++) {
                for(let col = 0; col < piece.shape[row].length; col++) {
                    if (piece.shape[row][col]) {
                        let x = piece.x + col + dx;
                        let y = piece.y + row + dy;
                        if (y < 0 || x < 0 || x >= this.cols || y >= this.rows
                            || (y >= 0 && this.grid[y] && this.grid[y][x])) {
                            return true;
                        }
                    }
                }
            }
            return false;
        }

        rotate() {
            let shape = this.currentPiece.shape;
            let newShape = [];
            for (let col = 0; col < shape[0].length; col++) {
                let newRow = [];
                for (let row = shape.length - 1; row >= 0; row--) {
                    newRow.push(shape[row][col]);
                }
                newShape.push(newRow);
            }
            this.currentPiece.shape = newShape;
            if (this.collision()) {
                // revert rotation
                for (let i = 0; i < 3; i++) {
                    this.rotate();
                }
            }
        }

        drop() {
            if (this.gameOver) return;
            if (!this.currentPiece) return;
            let moved = false;
            while (!this.collision(0, 1)) {
                this.currentPiece.y++;
                moved = true;
            }
            this.lockPiece();
        }

        move(dx) {
            if (this.gameOver) return;
            if (!this.currentPiece) return;
            if (!this.collision(dx, 0)) {
                this.currentPiece.x += dx;
            }
        }

        softDrop() {
            if (this.gameOver) return;
            if (!this.currentPiece) return;
            if (!this.collision(0, 1)) {
                this.currentPiece.y += 1;
            } else {
                this.lockPiece();
            }
        }

        lockPiece() {
            let piece = this.currentPiece;
            for (let row = 0; row < piece.shape.length; row++) {
                for (let col = 0; col < piece.shape[row].length; col++) {
                    if (piece.shape[row][col]) {
                        let x = piece.x + col;
                        let y = piece.y + row;
                        if (y >= 0 && x >= 0 && x < this.cols && y < this.rows) {
                            this.grid[y][x] = piece.color;
                        }
                    }
                }
            }
            const clears = this.clearLines();
            this.handleCombo(clears);
            this.currentPiece = this.nextPiece;
            this.nextPiece = this.spawnPiece();
            if (this.collision()) {
                this.gameOver = true;
            }
        }

        clearLines() {
            let clears = 0;
            for (let row = this.rows - 1; row >= 0; ) {
                if (this.grid[row].every(cell => cell && cell !== 'garbage')) {
                    this.grid.splice(row, 1);
                    let newRow = new Array(this.cols).fill(0);
                    this.grid.unshift(newRow);
                    clears++;
                } else {
                    row--;
                }
            }
            if (clears > 0) {
                this.score += clears * 100;
                this.lines += clears;
                this.level = Math.floor(this.lines / 10) + 1;
            }
            return clears;
        }

        handleCombo(clears) {
            // Combo system
            if (clears > 0) {
                this.comboCounter += 1;
                this.maxCombo = Math.max(this.comboCounter, this.maxCombo);
                let comboBonus = 0;
                // Combo scoring
                if (this.comboCounter === 1) {
                    comboBonus = this.comboScoreTable[1];
                } else if (this.comboCounter === 2) {
                    comboBonus = this.comboScoreTable[2];
                } else if (this.comboCounter >= 3) {
                    comboBonus = this.comboScoreTable[3];
                }
                this.score += comboBonus;
                if (this.isMultiplayer) {
                    // Send garbage for combos: 1 per 2 combo
                    let comboGarbage = Math.floor(this.comboCounter / 2);
                    this.comboGarbage = comboGarbage;
                    this.sendComboGarbage(comboGarbage);
                }
                // Visual/audio feedback
                if (this.comboMilestones.includes(this.comboCounter)) {
                    this.comboEffectTimer = 30; // show for 0.5s
                    this.comboEffectType = 'milestone';
                    this.comboMilestoneReached = true;
                    this.playComboSound();
                } else {
                    this.comboEffectTimer = 20;
                    this.comboEffectType = 'normal';
                    this.comboMilestoneReached = false;
                    this.playComboSound();
                }
            } else {
                // Combo breaks
                this.comboCounter = 0;
                this.comboGarbage = 0;
                this.comboEffectTimer = 0;
                this.comboEffectType = '';
                this.comboMilestoneReached = false;
            }
        }

        sendComboGarbage(count) {
            // Multiplayer: implement sending logic or hook to external system
            // For demo, simply increment notification
            this.pendingSentGarbage = count;
            this.visualOutgoingGarbage = count;
        }

        playComboSound() {
            if (typeof document !== 'undefined') {
                var sound = document.getElementById('combo-sound');
                if (sound) {
                    sound.currentTime = 0;
                    sound.play();
                }
            }
        }

        getStatistics() {
            // Returns object for UI display
            return {
                score: this.score,
                lines: this.lines,
                level: this.level,
                combo: this.comboCounter,
                maxCombo: this.maxCombo
            };
        }

        isGameOver() {
            return this.gameOver;
        }
    }

    return TetrisGame;
});
