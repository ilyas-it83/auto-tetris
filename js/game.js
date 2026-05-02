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
            this.lastClearSpecial = false;
            this.lastLineClearType = null;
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
            return {
                I: { color: '#04f2f2', shape: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]] },
                J: { color: '#2196f3', shape: [[1,0,0],[1,1,1],[0,0,0]] },
                L: { color: '#ff9800', shape: [[0,0,1],[1,1,1],[0,0,0]] },
                O: { color: '#ffe600', shape: [[1,1],[1,1]] },
                S: { color: '#43ea52', shape: [[0,1,1],[1,1,0],[0,0,0]] },
                Z: { color: '#ff143c', shape: [[1,1,0],[0,1,1],[0,0,0]] },
                T: { color: '#bb33ff', shape: [[0,1,0],[1,1,1],[0,0,0]] }
            };
        }
        reset() {
            this.grid = this.createGrid();
            this.currentPiece = null;
            this.nextPiece = this.randomPiece();
            this.score = 0;
            this.lines = 0;
            this.level = 1;
            this.gameOver = false;
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.comboActive = false;
            this.comboMultiplier = 0;
            this.comboChain = 0;
            this.backToBack = false;
            this.lastClearWasTetrisOrTspin = false;
            this.tetrisBackToBack = false;
            this.visualIncomingGarbage = 0;
            this.incomingGarbageBar = 0;
            this.pendingSentGarbage = 0;
            this.pendingIncomingGarbage = 0;
            this.pendingIncomingQueue = [];
            this.garbageQueue = 0;
            this.visualOutgoingGarbage = 0;
        }

        randomPiece() {
            const keys = Object.keys(this.pieces);
            const rand = Math.floor(Math.random() * keys.length);
            const def = this.pieces[keys[rand]];
            let shape = JSON.parse(JSON.stringify(def.shape));
            return {
                type: keys[rand],
                color: def.color,
                shape: shape,
                x: Math.floor((this.cols - shape[0].length) / 2),
                y: -shape.length
            };
        }
        spawnPiece() {
            this.currentPiece = this.nextPiece;
            this.nextPiece = this.randomPiece();
            this.currentPiece.x = Math.floor((this.cols - this.currentPiece.shape[0].length) / 2);
            this.currentPiece.y = -this.currentPiece.shape.length;
            if (this.collision()) {
                this.gameOver = true;
            }
        }
        collision(dx = 0, dy = 0, shape = null, px = null, py = null) {
            shape = shape || this.currentPiece.shape;
            let x = px !== null ? px : this.currentPiece.x;
            let y = py !== null ? py : this.currentPiece.y;
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (!shape[row][col]) continue;
                    let nx = x + col + dx;
                    let ny = y + row + dy;
                    if (ny < 0) continue;
                    if (nx < 0 || nx >= this.cols) return true;
                    if (ny >= this.rows) return true;
                    if (this.grid[ny][nx]) return true;
                }
            }
            return false;
        }
        rotate() {
            if (!this.currentPiece) return;
            let shape = this.currentPiece.shape;
            let newShape = shape[0].map((_,i) => shape.map(row=>row[i])).reverse();
            if (!this.collision(0,0,newShape)) {
                this.currentPiece.shape = newShape;
            }
        }
        move(dx) {
            if (!this.currentPiece) return;
            if (!this.collision(dx)) {
                this.currentPiece.x += dx;
            }
        }
        drop() {
            if (!this.currentPiece) return;
            if (!this.collision(0,1)) {
                this.currentPiece.y++;
            } else {
                this.lock();
            }
        }
        hardDrop() {
            if (!this.currentPiece) return;
            while (!this.collision(0,1)) {
                this.currentPiece.y++;
            }
            this.lock();
        }
        lock() {
            if (!this.currentPiece) return;
            // Place piece on grid
            let shape = this.currentPiece.shape;
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col]) {
                        let x = this.currentPiece.x + col;
                        let y = this.currentPiece.y + row;
                        if (y >= 0 && y < this.rows && x >= 0 && x < this.cols) {
                            this.grid[y][x] = this.currentPiece.color;
                        }
                    }
                }
            }

            let result = this.clearLinesWithGarbageSystem(); // New system
            if (!this.gameOver) {
                this.spawnPiece();
            }
            return result;
        }
        // --- New: Full clear with garbage, back-to-back, t-spin, combo system ---
        clearLinesWithGarbageSystem() {
            // Scan lines
            let linesToClear = [];
            for (let row = 0; row < this.rows; row++) {
                if (this.grid[row].every(cell => cell)) linesToClear.push(row);
            }
            let numCleared = linesToClear.length;

            // Detect T-spin: crude detection (could be improved)
            // "lastMoveTSpin" must be set by the move handler if advanced logic is used. We'll just mock here for test.
            // For real T-Spin, use movement+kick checks. For now skip unless 'T' piece and 3-point attachment
            let tSpinType = null;
            if (this.currentPiece.type === 'T' && this.isTSpin()) {
                let filled = this.getTSpinCornersFilled();
                if (filled === 4) { tSpinType = 'triple'; } 
                else if (filled === 3) { tSpinType = 'single'; }
                else if (filled === 2) { tSpinType = 'mini'; }
            }
            // Combo update
            if (numCleared > 0) {
                this.comboCounter++;
                this.comboChain++;
                if (this.comboCounter > this.maxCombo) {
                    this.maxCombo = this.comboCounter;
                }
            } else {
                this.comboCounter = 0;
                this.comboChain = 0;
            }
            // Determine garbage to send and receive
            let garbageSent = 0;
            let garbageRecvApplied = 0;

            // Outgoing garbage rules
            if (numCleared > 0) {
                let formula = [0,0,1,2,4]; // [0,0,1,2,4]
                garbageSent = formula[numCleared] || 0;
                // T-spin bonuses
                if (tSpinType === 'mini')  garbageSent += 1;
                else if (tSpinType === 'single') garbageSent += 2;
                else if (tSpinType === 'double') garbageSent += 4;
                else if (tSpinType === 'triple') garbageSent += 6;
                // Combo multiplier
                if (this.comboCounter>1) garbageSent += this.comboCounter-1;
                // Back-to-back: cancel incoming garbage if another b2b, also bonus?
                let backToBackEligible = (numCleared === 4 || tSpinType);
                if (backToBackEligible) {
                    if (this.lastClearWasTetrisOrTspin) {
                        // Cancel incoming garbage of equal or less
                        let cancelled = Math.min(this.pendingIncomingGarbage, garbageSent);
                        this.pendingIncomingGarbage -= cancelled;
                        garbageSent -= cancelled;
                        this.garbageNotify.received = cancelled;
                        this.garbageNotify.sent = garbageSent>0?garbageSent:0;
                        this.garbageNotify.timer = 36; // visual feedback
                    }
                    this.lastClearWasTetrisOrTspin = true;
                } else {
                    this.lastClearWasTetrisOrTspin = false;
                }
                // Queue outgoing garbage for display and for opponent
                if (garbageSent > 0) {
                    this.visualOutgoingGarbage = garbageSent; // For visual feedback display
                    this.pendingSentGarbage += garbageSent;
                    // In a real multiplayer, would send this.garbageSent to opponent here
                }
            }
            // Apply received garbage
            if (numCleared === 0 && this.pendingIncomingGarbage > 0) {
                // Add all current queued garbage
                this.addGarbageRows(this.pendingIncomingGarbage);
                garbageRecvApplied = this.pendingIncomingGarbage;
                this.garbageNotify.received = this.pendingIncomingGarbage;
                this.garbageNotify.sent = 0;
                this.garbageNotify.timer = 36;
                this.pendingIncomingGarbage = 0;
            }
            // Remove lines
            if (numCleared > 0) {
                for (let i = 0; i < numCleared; i++) {
                    this.grid.splice(linesToClear[i]-i, 1);
                    this.grid.unshift(new Array(this.cols).fill(0));
                }
                this.lines += numCleared;
                this.score += numCleared * 100 + (tSpinType?300:0) + (this.comboCounter>=2?this.comboCounter*30:0);
            }
            this.lastLineClearType = (numCleared>=4)?'tetris':(tSpinType?('t-spin-'+tSpinType):(numCleared?'clear':null));
            return {
                cleared: numCleared,
                tSpin: tSpinType,
                garbageSent: garbageSent,
                garbageRecvApplied: garbageRecvApplied
            };
        }
        // --- Garbage apply for opponent: called externally ---
        queueIncomingGarbage(lines) {
            this.pendingIncomingGarbage += lines;
            this.visualIncomingGarbage = this.pendingIncomingGarbage; // for red bar
        }
        addGarbageRows(n) {
            // For animation, collect rows to rise
            let prng = this.garbagePRNG;
            let rows = [];
            for (let i = 0; i < n; i++) {
                let hole = Math.floor(prng() * this.cols);
                let row = [];
                for(let c=0;c<this.cols;c++) {
                    row[c]= c===hole ? 0 : 'garbage';
                }
                rows.push(row);
            }
            // Animate if wanted
            this.garbageRiseRows = rows;
            this.garbageRisingEvent = true;
            this.garbageRiseTimer = 24;
        }
        updateGarbageRisingAnimation() {
            if (this.garbageRisingEvent) {
                this.garbageRiseTimer--;
                if (this.garbageRiseTimer <= 0) {
                    for (let row of this.garbageRiseRows) {
                        this.grid.shift();
                        this.grid.push(row);
                    }
                    this.garbageRisingEvent = false;
                    this.garbageRiseRows = [];
                }
            }
        }
        // Visual garbage bar handling for incoming
        updateIncomingGarbageBar() {
            if (this.visualIncomingGarbage > 0 && this.pendingIncomingGarbage > 0) {
                this.visualIncomingGarbage = this.pendingIncomingGarbage;
            } else {
                this.visualIncomingGarbage = 0;
            }
        }
        // --- T-spin detection helpers ---
        isTSpin() {
            // For real T-spin, detect based on movement and rotation
            // Here, we detect only if the T-piece is surrounded by blocks in 3+ of 4 corners
            let x = this.currentPiece.x;
            let y = this.currentPiece.y;
            const shape = this.currentPiece.shape;
            // Center cell
            if (shape.length !== 3 || shape[1][1] !== 1) return false;
            // Corners
            let filled = this.getTSpinCornersFilled();
            return filled >= 3;
        }
        getTSpinCornersFilled() {
            let x = this.currentPiece.x;
            let y = this.currentPiece.y;
            let corners = [ [x, y], [x+2, y], [x, y+2], [x+2, y+2] ];
            let filled = 0;
            for (let i=0;i<4;i++) {
                let cx = corners[i][0];
                let cy = corners[i][1];
                if (cy >= 0 && cy < this.rows && cx >= 0 && cx < this.cols) {
                    if (this.grid[cy][cx]) filled++;
                } else {
                    filled++;
                }
            }
            return filled;
        }
    }
    return TetrisGame;
}));
