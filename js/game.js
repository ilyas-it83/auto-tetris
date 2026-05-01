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
            this.garbageQueue = 0; // lines pending arrival (to be added from bottom)
            this.pendingSentGarbage = 0;
            this.visualIncomingGarbage = 0; // for UI bar
            this.visualOutgoingGarbage = 0; // for sent notification
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
            this.garbageVisualBarTimer = 0;
            this.garbageCancelTimer = 0;
            this.isMultiplayer = false; // future use
            this.incomingGarbageBarColor = '#f55';
            this.garbageNotify = { sent: 0, received: 0, timer: 0 };
            // T-Spin tracking etc ...
            this.lastMoveTSpin = null;
            this.comboActive = false;
            this.tetrisBackToBack = false;
            this.lastClearWasTetrisOrTspin = false;
            this.comboMultiplier = 0;
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            // pieces = ...
            this.pieces = { ...this.getPieceDefinitions() };
            this.reset();
        }

        getPieceDefinitions() {
            return {
                I: { shape: [[1,1,1,1]], color: '#29d7ff' },
                J: { shape: [[1,0,0],[1,1,1]], color: '#0091ff' },
                L: { shape: [[0,0,1],[1,1,1]], color: '#ffad29' },
                O: { shape: [[1,1],[1,1]], color: '#ffee29' },
                S: { shape: [[0,1,1],[1,1,0]], color: '#2dcc40' },
                T: { shape: [[0,1,0],[1,1,1]], color: '#b462d6' },
                Z: { shape: [[1,1,0],[0,1,1]], color: '#ff3246' },
            };
        }
        createGrid() {
            const grid = [];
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
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.lastComboWas = 0;
            this.comboGarbage = 0;
            this.garbageQueue = 0;
            this.pendingSentGarbage = 0;
            this.visualIncomingGarbage = 0;
            this.visualOutgoingGarbage = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
            this.garbageVisualBarTimer = 0;
            this.garbageCancelTimer = 0;
            this.incomingGarbageBarColor = '#f55';
            this.garbageNotify = { sent: 0, received: 0, timer: 0 };
            this.lastMoveTSpin = null;
            this.comboActive = false;
            this.tetrisBackToBack = false;
            this.lastClearWasTetrisOrTspin = false;
            this.comboMultiplier = 0;
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            this.nextPiece = this.spawnPiece();
            this.currentPiece = this.spawnPiece();
            this.gameOver = false;
            this.paused = false;
        }

        spawnPiece() {
            const types = Object.keys(this.pieces);
            const rand = Math.floor(Math.random() * types.length);
            const type = types[rand];
            const tmpl = this.pieces[type];
            return {
                type,
                shape: JSON.parse(JSON.stringify(tmpl.shape)),
                color: tmpl.color,
                x: Math.floor((this.cols - tmpl.shape[0].length) / 2),
                y: -tmpl.shape.length,
                rotation: 0
            };
        }

        collision(xOff = 0, yOff = 0, shape = null) {
            let s = shape || this.currentPiece.shape;
            let x0 = this.currentPiece.x + xOff;
            let y0 = this.currentPiece.y + yOff;
            for (let row = 0; row < s.length; row++) {
                for (let col = 0; col < s[row].length; col++) {
                    if (!s[row][col]) continue;
                    let x = x0 + col;
                    let y = y0 + row;
                    if (x < 0 || x >= this.cols || y >= this.rows) return true;
                    if (y >= 0 && this.grid[y][x]) return true;
                }
            }
            return false;
        }

        rotate() {
            const shape = this.currentPiece.shape;
            const newShape = [];
            for (let x = 0; x < shape[0].length; ++x) {
                const row = [];
                for (let y = shape.length - 1; y >= 0; --y) {
                    row.push(shape[y][x]);
                }
                newShape.push(row);
            }
            if (!this.collision(0, 0, newShape)) {
                this.currentPiece.shape = newShape;
                this.currentPiece.rotation = (this.currentPiece.rotation + 1) % 4;
            }
        }

        step() {
            // Handle garbage rise if pending
            if (this.garbageRisingEvent) {
                this.garbageRiseTimer++;
                if (this.garbageRiseTimer > 24) {
                    this.finishGarbageRise();
                }
            }
            // Do not drop if game over or during garbage animation
            if (this.gameOver || this.garbageRisingEvent) return;
            // Normal gravity
            if (!this.collision(0, 1)) {
                this.currentPiece.y++;
            } else {
                // Lock
                if (this.currentPiece.y < 0) {
                    this.gameOver = true;
                    return;
                }
                this.mergePiece();
                let result = this.clearLinesWithScoring();
                // GARBAGE SYSTEM: apply outgoing garbage logic
                this.handleGarbageSend(result);
                // GARBAGE SYSTEM: apply incoming garbage logic
                this.handleGarbageReceive(result);
                this.currentPiece = this.nextPiece;
                this.nextPiece = this.spawnPiece();
                // If piece spawns overlapped, game over
                if (this.collision()) {
                    this.gameOver = true;
                }
            }
            // Visual garbage incoming bar decay
            if (this.visualIncomingGarbage > this.garbageQueue) {
                this.visualIncomingGarbage -= 0.07;
                if (this.visualIncomingGarbage < this.garbageQueue) this.visualIncomingGarbage = this.garbageQueue;
            } else {
                this.visualIncomingGarbage += 0.07;
                if (this.visualIncomingGarbage > this.garbageQueue) this.visualIncomingGarbage = this.garbageQueue;
            }
            // Outgoing visual (sent feedback)
            if (this.visualOutgoingGarbage > 0) {
                this.visualOutgoingGarbage -= 0.03;
                if (this.visualOutgoingGarbage < 0) this.visualOutgoingGarbage = 0;
            }
            // Notify bar timer
            if (this.garbageNotify.timer > 0) {
                this.garbageNotify.timer--;
            }
        }

        mergePiece() {
            const piece = this.currentPiece;
            for (let row = 0; row < piece.shape.length; row++) {
                for (let col = 0; col < piece.shape[row].length; col++) {
                    if (piece.shape[row][col]) {
                        let y = piece.y + row;
                        let x = piece.x + col;
                        if (y >= 0 && y < this.rows && x >= 0 && x < this.cols) {
                            this.grid[y][x] = piece.color;
                        }
                    }
                }
            }
        }

        detectTSpin() {
            // Very basic detection: true if last rotation and piece is T and at least 3 corners occupied.
            const p = this.currentPiece;
            if (p.type !== 'T') return null;
            // Only recognize after a rotation: See SRS for full spec. Here: if not moved horizontally since last rotate, and if 3/4 corners blocked.
            let x = p.x;
            let y = p.y;
            let corners = [
                [x, y],
                [x + 2, y],
                [x, y + 2],
                [x + 2, y + 2]
            ];
            let filled = 0;
            for (let [cx, cy] of corners) {
                if (
                    cy >= 0 && cy < this.rows && cx >= 0 && cx < this.cols &&
                    this.grid[cy][cx]
                ) {
                    filled++;
                } else if (cy < 0 || cy >= this.rows || cx < 0 || cx >= this.cols) {
                    filled++;
                }
            }
            if (filled >= 3) {
                // TODO: For full enum, check mini/normal
                return { mini: false };
            }
            return null;
        }

        clearLinesWithScoring() {
            // Returns: { linesCleared: n, tSpin: {mini:bool}|null, comboActive:bool }
            let tSpin = this.detectTSpin();
            // Count lines to clear
            let linesToClear = [];
            for (let row = 0; row < this.rows; row++) {
                if (this.grid[row].every(cell => cell && cell !== 'garbage')) {
                    linesToClear.push(row);
                }
            }
            // Remove those lines
            for (let idx of linesToClear) {
                this.grid.splice(idx, 1);
                this.grid.unshift(new Array(this.cols).fill(0));
            }
            // Track scoring, combo, garbage
            let cleared = linesToClear.length;
            let comboJustOccurred = false;
            if (cleared > 0) {
                this.lines += cleared;
                this.comboCounter++;
                comboJustOccurred = true;
                if (this.comboCounter > this.maxCombo) this.maxCombo = this.comboCounter;
            } else {
                this.comboCounter = 0;
            }
            // Very simplified b2b: If last clear and this one are tetris or tspin, mark as b2b
            let tetris = (cleared == 4);
            let tspin = tSpin !== null;
            if (tetris || tspin) {
                if (this.lastClearWasTetrisOrTspin) this.tetrisBackToBack = true;
                this.lastClearWasTetrisOrTspin = true;
            } else if (cleared > 0) {
                this.tetrisBackToBack = false;
                this.lastClearWasTetrisOrTspin = false;
            }
            // Score (omit for now)
            return {
                linesCleared: cleared,
                tSpin,
                comboActive: comboJustOccurred,
                isB2B: this.tetrisBackToBack,
                comboCount: this.comboCounter
            };
        }

        // OUTGOING GARBAGE LOGIC
        handleGarbageSend(clearResult) {
            let sent = 0;
            // Accept formula specified in issue
            const lines = clearResult.linesCleared;
            const tspin = clearResult.tSpin;
            let comboMultiplier = Math.max(0, clearResult.comboCount - 1); // Combo multiplier starts from 1 combo
            if (lines === 2) sent = 1;
            else if (lines === 3) sent = 2;
            else if (lines === 4) sent = 4;
            // No garbage for 1 line clear or less
            // T-Spin: bonus overrides normal multi-line
            if (tspin) {
                if (tspin.mini) sent += 1; // Mini = 1
                else if (lines === 1) sent += 2; // T-Spin single = 2
                else if (lines === 2) sent += 4; // T-Spin double = 4
                else if (lines === 3) sent += 6; // T-Spin triple = 6
            }
            // Combo: +1 per combo (for each consecutive clear after first)
            sent += comboMultiplier;
            // Back-to-back: cancel garbage for fully back-to-back clears
            if (sent > 0 && clearResult.isB2B) {
                // Cancel pending incoming garbage (if any)
                if (this.garbageQueue > 0) {
                    let canceled = Math.min(sent, this.garbageQueue);
                    this.garbageQueue -= canceled;
                    sent -= canceled;
                    this.garbageNotify.received = canceled;
                    this.garbageNotify.timer = 48;
                }
            }
            this.pendingSentGarbage = sent;
            if (sent > 0) {
                this.visualOutgoingGarbage = sent;
                this.garbageNotify.sent = sent;
                this.garbageNotify.timer = 40;
            }
        }

        // INCOMING GARBAGE LOGIC
        handleGarbageReceive(clearResult) {
            // Normally, garbageQueue gets filled by networked enemy. Here, for demo/local testing, we'll accept garbage via manual calls or set in tests.
            // If garbage is queued, rise after lock (and not canceled by b2b)
            if (this.garbageRisingEvent || this.gameOver) return;
            if (this.garbageQueue > 0) {
                let lines = Math.floor(this.garbageQueue);
                let riseRows = [];
                for (let i = 0; i < lines; i++) {
                    let row = new Array(this.cols).fill('garbage');
                    let hole = Math.floor(this.garbagePRNG() * this.cols);
                    row[hole] = 0;
                    riseRows.push(row);
                }
                this.garbageRiseRows = riseRows;
                this.garbageRisingEvent = true;
                this.garbageRiseTimer = 0;
                this.garbageVisualBarTimer = 0;
            }
        }

        finishGarbageRise() {
            // Actually add garbage lines to grid, pop off top rows
            let riseRows = this.garbageRiseRows.length;
            for (let i = 0; i < riseRows; i++) {
                this.grid.shift();
                this.grid.push(this.garbageRiseRows[i]);
            }
            this.garbageQueue = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseRows = [];
            this.garbageRiseTimer = 0;
            // If piece is now blocked, game over
            if (this.currentPiece && this.collision()) {
                this.gameOver = true;
            }
        }

        // This would be called from network or tests for demo
        receiveGarbage(lines) {
            this.garbageQueue += lines;
            if (this.garbageQueue < 0) this.garbageQueue = 0;
        }
    }

    return TetrisGame;
}));
