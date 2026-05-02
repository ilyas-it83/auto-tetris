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
            this.garbageQueue = 0; // Outgoing garbage
            this.visualIncomingGarbage = 0;
            this.visualOutgoingGarbage = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0; // Timer for rising animation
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
            this.incomingGarbageBar = 0; // For visual feedback
            this.pendingSentGarbage = 0; // For animation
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
            // Standard SRS with color names
            return {
                I: {shape:[[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],color:'#00bfff'},
                O: {shape:[[1,1],[1,1]],color:'#ffea00'},
                T: {shape:[[0,1,0],[1,1,1],[0,0,0]],color:'#aa30ff'},
                S: {shape:[[0,1,1],[1,1,0],[0,0,0]],color:'#39ff14'},
                Z: {shape:[[1,1,0],[0,1,1],[0,0,0]],color:'#ff0022'},
                J: {shape:[[1,0,0],[1,1,1],[0,0,0]],color:'#0052cc'},
                L: {shape:[[0,0,1],[1,1,1],[0,0,0]],color:'#ff8000'}
            };
        }
        rotatePiece(shape) {
            let n = shape.length;
            let result = [];
            for (let i = 0; i < n; i++) {
                result[i] = [];
                for (let j = 0; j < n; j++) {
                    result[i][j] = shape[n-j-1][i];
                }
            }
            return result;
        }
        spawnPiece() {
            let keys = Object.keys(this.pieces);
            let key = keys[Math.floor(Math.random() * keys.length)];
            let next = keys[Math.floor(Math.random() * keys.length)];
            this.currentPiece = {
                shape: JSON.parse(JSON.stringify(this.pieces[key].shape)),
                color: this.pieces[key].color,
                x: Math.floor(this.cols / 2) - 2,
                y: 0
            };
            this.nextPiece = {
                shape: JSON.parse(JSON.stringify(this.pieces[next].shape)),
                color: this.pieces[next].color,
                x: Math.floor(this.cols / 2) - 2,
                y: 0
            };
        }
        collision(dx = 0, dy = 0, piece = null) {
            let p = piece || this.currentPiece;
            for (let row = 0; row < p.shape.length; row++) {
                for (let col = 0; col < p.shape[row].length; col++) {
                    if (!p.shape[row][col]) continue;
                    let x = p.x + col + dx;
                    let y = p.y + row + dy;
                    if (x < 0 || x >= this.cols || y >= this.rows) return true;
                    if (y >= 0 && this.grid[y][x]) return true;
                }
            }
            return false;
        }
        rotate() {
            let newShape = this.rotatePiece(this.currentPiece.shape);
            let newPiece = Object.assign({}, this.currentPiece, { shape: newShape });
            if (!this.collision(0, 0, newPiece)) {
                this.currentPiece.shape = newShape;
            }
        }
        move(dx, dy) {
            if (!this.collision(dx, dy)) {
                this.currentPiece.x += dx;
                this.currentPiece.y += dy;
                return true;
            }
            return false;
        }
        hardDrop() {
            while (!this.collision(0, 1)) {
                this.currentPiece.y++;
            }
            this.lockPiece();
        }
        lockPiece() {
            let p = this.currentPiece;
            for (let row = 0; row < p.shape.length; row++) {
                for (let col = 0; col < p.shape[row].length; col++) {
                    if (p.shape[row][col]) {
                        let x = p.x + col;
                        let y = p.y + row;
                        if (y >= 0 && y < this.rows && x >= 0 && x < this.cols) {
                            this.grid[y][x] = p.color;
                        }
                    }
                }
            }
            this.checkLineClear();
            if (!this.gameOver) {
                this.spawnPiece();
            }
        }
        checkLineClear() {
            let newGrid = [];
            let linesCleared = 0;
            let rowsToRemove = [];
            for (let row = 0; row < this.rows; row++) {
                if (this.grid[row].every(cell => cell !== 0)) {
                    rowsToRemove.push(row);
                    linesCleared++;
                }
            }
            for (let i = 0; i < this.rows; i++) {
                if (!rowsToRemove.includes(i)) {
                    newGrid.push(this.grid[i]);
                }
            }
            while (newGrid.length < this.rows) {
                newGrid.unshift(new Array(this.cols).fill(0));
            }
            this.grid = newGrid;
            this.lines += linesCleared;
            if (linesCleared > 0) {
                this.score += linesCleared * 100;
                this.comboCounter++;
                this.maxCombo = Math.max(this.maxCombo, this.comboCounter);
                this.lastMoveClearedLines = linesCleared;
                // Garbage logic trigger
                let garbageSent = this.processGarbageSend(linesCleared);
                if (garbageSent > 0) {
                    this.visualOutgoingGarbage = garbageSent;
                    this.garbageNotify.sent = garbageSent;
                    this.garbageNotify.timer = 60;
                }
            } else {
                this.comboCounter = 0;
                this.lastMoveClearedLines = 0;
            }
        }
        processGarbageSend(lines, tSpin = null, b2b = false, combo = null) {
            /** Accepts parameters, but for now lines is calculated during line clear. */
            let baseGarbage = 0;
            // Garbage formula: 1 line = 0, 2 = 1, 3 = 2, 4 = 4
            if (lines === 2) baseGarbage = 1;
            else if (lines === 3) baseGarbage = 2;
            else if (lines === 4) baseGarbage = 4;
            // T-spin bonuses: Mini = 1, Single = 2, Double = 4, Triple = 6
            if (tSpin === "mini") {
                baseGarbage += 1;
            } else if (tSpin === 1) {
                baseGarbage += 2;
            } else if (tSpin === 2) {
                baseGarbage += 4;
            } else if (tSpin === 3) {
                baseGarbage += 6;
            }
            // Combo multiplier for consecutive clears
            if (combo && combo > 1) {
                baseGarbage += Math.floor(baseGarbage * (0.25 * combo));
            }
            // Cancel garbage with back-to-back clears
            if (b2b) {
                // Cancel all pending incoming
                if (this.pendingIncomingGarbage > 0) {
                    this.pendingIncomingQueue = [];
                    this.pendingIncomingGarbage = 0;
                    this.visualIncomingGarbage = 0;
                    this.garbageNotify.received = 0;
                    this.garbageNotify.timer = 0;
                    this.garbageCancelTimer = 60;
                }
            }
            this.garbageQueue += baseGarbage;
            this.pendingSentGarbage += baseGarbage;
            return baseGarbage;
        }
        receiveGarbage(lines) {
            // Queue garbage lines for visual feedback and rising animation
            if (lines > 0) {
                this.pendingIncomingQueue.push(lines);
                this.pendingIncomingGarbage += lines;
                this.visualIncomingGarbage = this.pendingIncomingGarbage;
                this.garbageNotify.received = lines;
                this.garbageNotify.timer = 60;
            }
        }
        tickGarbageIncoming() {
            // Manage the garbage queue and animation
            if (this.pendingIncomingQueue.length > 0 && !this.garbageRisingEvent) {
                let lines = this.pendingIncomingQueue.shift();
                // Generate garbage row(s) with random hole
                let rows = [];
                for (let i = 0; i < lines; i++) {
                    let hole = Math.floor(this.garbagePRNG() * this.cols);
                    let row = [];
                    for (let c = 0; c < this.cols; c++) {
                        row.push(c === hole ? 0 : "garbage");
                    }
                    rows.push(row);
                }
                this.garbageRiseRows = rows;
                this.garbageRisingEvent = true;
                this.garbageRiseTimer = 0;
            }
            if (this.garbageRisingEvent) {
                this.garbageRiseTimer++;
                if (this.garbageRiseTimer >= 24) { // Animation duration (~24 ticks)
                    // Insert garbage rows at the bottom, pushing everything up
                    for (let rowObj of this.garbageRiseRows) {
                        this.grid.pop();
                        this.grid.unshift(rowObj);
                    }
                    // Fix: decrement incoming garbage properly by the number of rows just added
                    this.pendingIncomingGarbage -= this.garbageRiseRows.length;
                    this.visualIncomingGarbage = this.pendingIncomingGarbage;
                    this.garbageRiseRows = [];
                    this.garbageRisingEvent = false;
                    this.garbageRiseTimer = 0;
                }
            }
            // Visual notification timer
            if (this.garbageNotify.timer > 0) this.garbageNotify.timer--;
            if (this.garbageCancelTimer > 0) this.garbageCancelTimer--;
        }
        tickGarbageOutgoing() {
            // For outgoing visual feedback
            if (this.pendingSentGarbage > 0) {
                this.visualOutgoingGarbage = this.pendingSentGarbage;
                this.pendingSentGarbage--;
            } else {
                this.visualOutgoingGarbage = 0;
            }
        }
        // Multiplayer: send garbage to opponent
        sendGarbageIfMultiplayer(sendCb) {
            if (!this.isMultiplayer || this.garbageQueue === 0) return 0;
            let lines = this.garbageQueue;
            this.garbageQueue = 0;
            if (typeof sendCb === "function") {
                sendCb(lines);
            }
            return lines;
        }
        tick() {
            // Standard game tick: call this once per frame
            this.tickGarbageIncoming();
            this.tickGarbageOutgoing();
        }
    }
    return TetrisGame;
}));
