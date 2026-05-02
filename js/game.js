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

    // Tetrimino shapes
    var PIECES = {
        I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
        O: [[1,1],[1,1]],
        T: [[0,1,0],[1,1,1],[0,0,0]],
        S: [[0,1,1],[1,1,0],[0,0,0]],
        Z: [[1,1,0],[0,1,1],[0,0,0]],
        J: [[1,0,0],[1,1,1],[0,0,0]],
        L: [[0,0,1],[1,1,1],[0,0,0]]
    };
    var PIECE_COLORS = {
        I: '#00f0f0',
        O: '#f0f000',
        T: '#a000f0',
        S: '#00f000',
        Z: '#f00000',
        J: '#0000f0',
        L: '#f0a000'
    };
    var PIECE_NAMES = Object.keys(PIECES);
    // Used to detect piece by shape (for color)
    function pieceNameFromShape(shape) {
        for (var key in PIECES) {
            var ps = PIECES[key];
            if (shape.length == ps.length && shape[0].length == ps[0].length) {
                var eq = true;
                for (var i = 0; i < shape.length; i++) {
                    for (var j = 0; j < shape[0].length; j++) {
                        if (shape[i][j] !== ps[i][j]) {
                            eq = false;
                        }
                    }
                }
                if (eq) return key;
            }
        }
        return 'X';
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
            // Multiplayer garbage parameters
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
            this.garbageHoleSeed = 42; // Default for reproducibility

            // For AI: maintain seed and PRNG instance for random garbage
            this.prng = mulberry32(this.garbageHoleSeed);

            // Normal initialization: create starting piece
            this.newPiece();
            this.nextPiece = this.randomPiece();
        }
        createGrid() {
            var g = [];
            for (var r = 0; r < this.rows; r++) {
                var row = [];
                for (var c = 0; c < this.cols; c++) {
                    row.push(0);
                }
                g.push(row);
            }
            return g;
        }
        randomPiece() {
            var type = PIECE_NAMES[Math.floor(Math.random() * PIECE_NAMES.length)];
            var shape = PIECES[type].map(function(row) { return row.slice(); });
            return {
                type: type,
                shape: shape,
                x: Math.floor((this.cols - shape[0].length) / 2),
                y: -1
            };
        }
        newPiece() {
            if (this.nextPiece) {
                this.currentPiece = this.nextPiece;
            } else {
                this.currentPiece = this.randomPiece();
            }
            this.nextPiece = this.randomPiece();
        }
        collision(dx = 0, dy = 0, testShape, testX, testY) {
            var piece = this.currentPiece;
            var shape = testShape || piece.shape;
            var px = (typeof testX == 'number') ? testX : piece.x;
            var py = (typeof testY == 'number') ? testY : piece.y;
            for (var y = 0; y < shape.length; y++) {
                for (var x = 0; x < shape[0].length; x++) {
                    if (shape[y][x]) {
                        var nx = px + x + dx;
                        var ny = py + y + dy;
                        if (nx < 0 || nx >= this.cols || ny >= this.rows) return true;
                        if (ny >= 0 && this.grid[ny][nx]) return true;
                    }
                }
            }
            return false;
        }
        rotate() {
            if (!this.currentPiece) return;
            var s = this.currentPiece.shape;
            var size = s.length;
            // rotate right
            var newShape = [];
            for (var y = 0; y < size; y++) {
                newShape[y] = [];
                for (var x = 0; x < size; x++) {
                    newShape[y][x] = s[size - x - 1][y];
                }
            }
            if (!this.collision(0, 0, newShape)) {
                this.currentPiece.shape = newShape;
            }
        }
        hardDrop() {
            while (!this.collision(0, 1)) this.currentPiece.y++;
            this.lockPiece();
        }
        lockPiece() {
            var p = this.currentPiece;
            for (var y = 0; y < p.shape.length; y++) {
                for (var x = 0; x < p.shape[0].length; x++) {
                    if (p.shape[y][x]) {
                        var gx = p.x + x;
                        var gy = p.y + y;
                        if (gy >= 0 && gx >= 0 && gx < this.cols && gy < this.rows)
                            this.grid[gy][gx] = PIECE_COLORS[p.type] || p.type;
                    }
                }
            }
            this.clearLines();
            this.newPiece();
            if (this.collision()) {
                this.gameOver = true;
            }
        }
        clearLines() {
            var linesCleared = 0;
            for (var y = this.rows - 1; y >= 0; ) {
                if (this.grid[y].every(cell => cell && cell !== 'garbage')) {
                    this.grid.splice(y, 1);
                    var newRow = new Array(this.cols).fill(0);
                    this.grid.unshift(newRow);
                    linesCleared++;
                } else {
                    y--;
                }
            }
            if (linesCleared > 0) {
                this.lines += linesCleared;
                this.score += [0, 100, 250, 500, 800][linesCleared] || 0;
                // Combo system
                if (this.lastMoveClearedLines) {
                    this.comboCounter++;
                } else {
                    this.comboCounter = 1;
                }
                this.lastMoveClearedLines = true;
                if (this.comboCounter > this.maxCombo) this.maxCombo = this.comboCounter;
                // Combo Score Bonus
                var comboScore = (this.comboScoreTable[this.comboCounter] || this.comboScoreTable[this.comboScoreTable.length-1]);
                this.score += comboScore;
            } else {
                this.lastMoveClearedLines = false;
                this.comboCounter = 0;
            }
        }
        // --- Garbage System ---
        // Immediately apply a set of solid garbage lines
        applyGarbageRows(count, holeCol) {
            if (!count) return;
            for (var i = 0; i < count; i++) {
                var row = [];
                for (var c = 0; c < this.cols; c++)
                    row[c] = (c === holeCol) ? 0 : 'garbage';
                this.grid.shift(); // remove top row
                this.grid.push(row);
            }
        }
        // Multiplayer-compatible garbage add (random hole)
        addGarbage(count) {
            // Use current seed; in MP mode, seed is set externally
            for (var i = 0; i < count; i++) {
                // Pick a random column for the hole
                var rand = this.prng();
                var hole = Math.floor(rand * this.cols);
                this.grid.shift();
                var row = [];
                for (var c = 0; c < this.cols; c++)
                    row[c] = (c === hole) ? 0 : 'garbage';
                this.grid.push(row);
            }
        }
        // Reset the field (including for tests)
        resetField() {
            this.grid = this.createGrid();
            this.currentPiece = null;
            this.nextPiece = null;
            this.score = 0;
            this.lines = 0;
            this.level = 1;
            this.gameOver = false;
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.lastMoveClearedLines = false;
            this.comboDisplayText = '';
            this.comboDisplayTimer = 0;
        }
        // Utility to fill grid for testing garbage system
        fillGarbageField(count, holeCol = null) {
            // Fill from bottom up
            for (let i = 0; i < count; i++) {
                let row = [];
                let hole = holeCol !== null ? holeCol : (i % this.cols);
                for (let c = 0; c < this.cols; c++)
                    row[c] = (c === hole) ? 0 : 'garbage';
                if (this.grid.length >= this.rows) this.grid.shift();
                this.grid.push(row);
            }
        }
    }
    // Expose PIECE_COLORS for renderer
    TetrisGame.PIECE_COLORS = PIECE_COLORS;
    TetrisGame.PIECE_NAMES = PIECE_NAMES;
    TetrisGame.PIECES = PIECES;
    TetrisGame.pieceNameFromShape = pieceNameFromShape;
    return TetrisGame;
}));
