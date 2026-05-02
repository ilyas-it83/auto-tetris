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
    const PIECES = [
        // Standard SRS Tetriminos with color codes
        { shape: [[1,1,1,1]], color: '#00f0f0' }, // I
        { shape: [ [2,2], [2,2] ], color: '#f0f000' }, // O
        { shape: [ [0,3,0],[3,3,3] ], color: '#a000f0' }, // T
        { shape: [ [0,4,4],[4,4,0] ], color: '#00f000' }, // S
        { shape: [ [5,5,0],[0,5,5] ], color: '#f00000' }, // Z
        { shape: [ [6,0,0], [6,6,6] ], color: '#0000f0' }, // J
        { shape: [ [0,0,7], [7,7,7] ], color: '#f0a000' }, // L
    ];
    const PIECE_COLORS = [null, '#00f0f0', '#f0f000', '#a000f0', '#00f000', '#f00000', '#0000f0', '#f0a000'];

    // Piece names: I=1, O=2, T=3, S=4, Z=5, J=6, L=7
    function randomBag(rng) {
        let bag = [0,1,2,3,4,5,6];
        for (let i = bag.length - 1; i > 0; i--) {
            let j = Math.floor(rng()* (i+1));
            [bag[i], bag[j]] = [bag[j], bag[i]];
        }
        return bag;
    }

    class TetrisGame {
        constructor(settings) {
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
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.comboScoreTable = [0, 50, 100, 150];
            this.comboMilestones = [2, 3, 5, 10];
            this.comboMilestoneReached = false;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboGarbage = 0;
            this.lastMoveClearedLines = false;
            this.comboActive = false;
            this.comboDisplayText = '';
            this.comboDisplayTimer = 0;
            // Garbage system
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
            // Piece & RNG
            this.bag = [];
            this.rng = mulberry32(42);
            if (settings && settings.seed !== undefined) {
                this.rng = mulberry32(+settings.seed);
            }
            // Garbage only works in multiplayer mode (set externally)
        }

        createGrid() {
            let grid = [];
            for (let i = 0; i < this.rows; i++) {
                grid.push(new Array(this.cols).fill(0));
            }
            return grid;
        }

        reset() {
            this.grid = this.createGrid();
            this.score = 0;
            this.lines = 0;
            this.level = 1;
            this.gameOver = false;
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.currentPiece = null;
            this.nextPiece = null;
            this.bag = [];
            this.pendingIncomingQueue = [];
            this.pendingIncomingGarbage = 0;
            this.visualIncomingGarbage = 0;
            this.visualOutgoingGarbage = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
        }

        nextRandomPiece() {
            if (this.bag.length === 0) {
                this.bag = randomBag(this.rng);
            }
            let idx = this.bag.pop();
            let obj = PIECES[idx];
            return {
                shape: obj.shape.map(r => r.slice()),
                color: obj.color,
                pieceId: idx+1,
                x: 3,
                y: 0,
                rotation: 0
            };
        }

        spawnPiece() {
            if (!this.nextPiece) {
                this.currentPiece = this.nextRandomPiece();
                this.nextPiece = this.nextRandomPiece();
            } else {
                this.currentPiece = this.nextPiece;
                this.nextPiece = this.nextRandomPiece();
            }
            this.currentPiece.x = 3;
            this.currentPiece.y = 0;
            this.currentPiece.rotation = 0;
            if (this.collision()) {
                this.gameOver = true;
            }
        }

        collision(dx = 0, dy = 0, testShape = null) {
            if (!this.currentPiece) return true;
            let shape = testShape || this.currentPiece.shape;
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col]) {
                        let x = this.currentPiece.x + col + dx;
                        let y = this.currentPiece.y + row + dy;
                        if (x < 0 || x >= this.cols || y >= this.rows) return true;
                        if (y >= 0 && this.grid[y][x]) return true;
                    }
                }
            }
            return false;
        }

        rotate() {
            if (!this.currentPiece) return;
            let len = this.currentPiece.shape.length;
            let width = this.currentPiece.shape[0].length;
            let newShape = [];
            for (let col = 0; col < width; col++) {
                let newRow = [];
                for (let row = len-1; row >= 0; row--) {
                    newRow.push(this.currentPiece.shape[row][col]);
                }
                newShape.push(newRow);
            }
            if (!this.collision(0, 0, newShape)) {
                this.currentPiece.shape = newShape;
                this.currentPiece.rotation = (this.currentPiece.rotation + 1) % 4;
            }
        }

        move(dx) {
            if (!this.currentPiece) return;
            if (!this.collision(dx, 0)) {
                this.currentPiece.x += dx;
            }
        }

        softDrop() {
            if (!this.currentPiece) return;
            if (!this.collision(0, 1)) {
                this.currentPiece.y++;
                return true;
            }
            return false;
        }

        hardDrop() {
            if (!this.currentPiece) return;
            while (!this.collision(0, 1)) {
                this.currentPiece.y++;
            }
            return this.lockPiece();
        }

        lockPiece() {
            if (!this.currentPiece) return false;
            // Place piece into grid
            for (let row = 0; row < this.currentPiece.shape.length; row++) {
                for (let col = 0; col < this.currentPiece.shape[row].length; col++) {
                    if (this.currentPiece.shape[row][col]) {
                        let x = this.currentPiece.x + col;
                        let y = this.currentPiece.y + row;
                        if (y >= 0 && y < this.rows && x >= 0 && x < this.cols) {
                            this.grid[y][x] = PIECE_COLORS[this.currentPiece.pieceId] || this.currentPiece.color || '#ccc';
                        }
                    }
                }
            }
            let cleared = this.clearLines();
            // --- Combo System ---
            if (cleared > 0) {
                this.comboCounter++;
                if (this.comboCounter > this.maxCombo) {
                    this.maxCombo = this.comboCounter;
                }
                let comboScore = (this.comboScoreTable[this.comboCounter] !== undefined)
                    ? this.comboScoreTable[this.comboCounter]
                    : this.comboScoreTable[this.comboScoreTable.length-1];
                this.score += comboScore;
            } else {
                this.comboCounter = 0;
            }
            // --- Garbage: Send lines (simulate multiplayer if enabled) ---
            if (this.isMultiplayer && cleared > 0) {
                let garbageOut = Math.max(0, cleared-1); // e.g. 1:0, 2:1, 3:2, 4:4
                if (cleared === 4) garbageOut = 4;
                this.visualOutgoingGarbage += garbageOut;
            }
            this.spawnPiece();
            return true;
        }

        clearLines() {
            let cleared = 0;
            let linesToRemove = [];
            for (let row = 0; row < this.rows; row++) {
                if (this.grid[row].every(cell => cell && cell !== 'garbage')) {
                    linesToRemove.push(row);
                }
            }
            cleared = linesToRemove.length;
            if (cleared > 0) {
                for (let i = 0; i < linesToRemove.length; i++) {
                    this.grid.splice(linesToRemove[i]-i, 1);
                    this.grid.unshift(new Array(this.cols).fill(0));
                }
                this.lines += cleared;
                this.score += cleared * 100;
                this.level = 1 + Math.floor(this.lines/10);
            }
            return cleared;
        }

        // Multiplayer: Add garbage (number of lines, with a hole at column idx or random)
        addGarbage(nLines, holeCol) {
            for (let i = 0; i < nLines; i++) {
                const row = new Array(this.cols).fill('garbage');
                let hc = (holeCol!==undefined) ? holeCol : Math.floor(this.rng() * this.cols);
                row[hc] = 0;
                this.grid.shift();
                this.grid.push(row);
            }
        }

        // Only for testing competitive garbage mechanics:
        pendingGarbageCount() {
            return this.pendingIncomingGarbage;
        }
    }

    // Export constants/PRNG for testing
    TetrisGame.PIECES = PIECES;
    TetrisGame.PIECE_COLORS = PIECE_COLORS;
    TetrisGame.mulberry32 = mulberry32;
    TetrisGame.randomBag = randomBag;
    return TetrisGame;
}));
