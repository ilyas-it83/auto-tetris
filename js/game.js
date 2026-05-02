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
    // Export mulberry32 for Node tests and browser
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

            // --- Garbage system ---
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
        }

        createGrid() {
            let grid = [];
            for (let i = 0; i < this.rows; i++) {
                grid.push(new Array(this.cols).fill(0));
            }
            return grid;
        }

        // Piece templates
        getPieceTemplates() {
            // Colors: 'I', 'O', 'T', 'S', 'Z', 'J', 'L'
            return [
                {
                    name: 'I', color: '#00ffff', shape: [
                        [0,0,0,0],
                        [1,1,1,1],
                        [0,0,0,0],
                        [0,0,0,0]
                    ]
                },
                {
                    name: 'O', color: '#ffff00', shape: [
                        [1,1],
                        [1,1]
                    ]
                },
                {
                    name: 'T', color: '#8000ff', shape: [
                        [0,1,0],
                        [1,1,1],
                        [0,0,0]
                    ]
                },
                {
                    name: 'S', color: '#00ff00', shape: [
                        [0,1,1],
                        [1,1,0],
                        [0,0,0]
                    ]
                },
                {
                    name: 'Z', color: '#ff0000', shape: [
                        [1,1,0],
                        [0,1,1],
                        [0,0,0]
                    ]
                },
                {
                    name: 'J', color: '#0000ff', shape: [
                        [1,0,0],
                        [1,1,1],
                        [0,0,0]
                    ]
                },
                {
                    name: 'L', color: '#ffa500', shape: [
                        [0,0,1],
                        [1,1,1],
                        [0,0,0]
                    ]
                }
            ];
        }

        randomPiece() {
            // Use Math.random for browser, mulberry32 for Node (can be patched in tests)
            let templates = this.getPieceTemplates();
            let idx = Math.floor((this.mulberry ? this.mulberry() : Math.random()) * templates.length);
            let tpl = templates[idx];
            let shape = JSON.parse(JSON.stringify(tpl.shape));
            let color = tpl.color;
            let x = Math.floor((this.cols - shape[0].length) / 2);
            let y = 0;
            return {
                name: tpl.name,
                shape,
                color,
                x,
                y,
                rotation: 0
            };
        }

        spawnPiece() {
            if (!this.nextPiece) this.nextPiece = this.randomPiece();
            this.currentPiece = this.nextPiece;
            this.nextPiece = this.randomPiece();
        }

        collision(dx = 0, dy = 0) {
            if (!this.currentPiece || !this.currentPiece.shape) return true;
            let { shape, x, y } = this.currentPiece;
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col]) {
                        let px = x + col + dx;
                        let py = y + row + dy;
                        if (
                            px < 0 || px >= this.cols ||
                            py < 0 || py >= this.rows ||
                            this.grid[py] && this.grid[py][px]
                        ) {
                            return true;
                        }
                    }
                }
            }
            return false;
        }

        rotate(dir = 1) {
            // Basic rotation
            if (!this.currentPiece || !this.currentPiece.shape) return;
            let shape = this.currentPiece.shape;
            let N = shape.length;
            let newShape = Array.from({ length: N }, () => Array(N).fill(0));
            for (let row = 0; row < N; row++) {
                for (let col = 0; col < N; col++) {
                    if (dir === 1) {
                        newShape[col][N - 1 - row] = shape[row][col];
                    } else {
                        newShape[N - 1 - col][row] = shape[row][col];
                    }
                }
            }
            // Check collision
            let oldShape = this.currentPiece.shape;
            this.currentPiece.shape = newShape;
            if (this.collision()) {
                this.currentPiece.shape = oldShape;
            }
        }

        dropPiece() {
            if (!this.currentPiece) return;
            while (!this.collision(0, 1)) {
                this.currentPiece.y++;
            }
            this.placePiece();
        }

        placePiece() {
            if (!this.currentPiece) return;
            let { shape, x, y, color } = this.currentPiece;
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col]) {
                        let px = x + col;
                        let py = y + row;
                        if (py >= 0 && py < this.rows && px >= 0 && px < this.cols) {
                            this.grid[py][px] = color;
                        }
                    }
                }
            }
            this.handleLineClear();
            this.spawnPiece();
            if (this.collision()) {
                this.gameOver = true;
            }
        }

        handleLineClear() {
            let linesCleared = 0;
            for (let row = 0; row < this.rows; row++) {
                if (this.grid[row].every(cell => cell)) {
                    this.grid.splice(row, 1);
                    this.grid.unshift(new Array(this.cols).fill(0));
                    linesCleared++;
                }
            }
            if (linesCleared > 0) {
                this.lines += linesCleared;
                this.score += linesCleared * 100;
            }
        }
    }

    // Node test export
    if (typeof module !== 'undefined' && module.exports) {
        module.exports.TetrisGame = TetrisGame;
    }
    // Browser global
    if (typeof window !== 'undefined') {
        window.TetrisGame = TetrisGame;
    }

    return TetrisGame;
}));
