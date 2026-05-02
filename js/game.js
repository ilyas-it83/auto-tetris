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
            // Garbage system additions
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
            // For AI/backward compat...
            this.aiAutoPlay = false;
        }
        createGrid() {
            let arr = [];
            for (let r = 0; r < this.rows; r++) {
                arr.push(Array(this.cols).fill(0));
            }
            return arr;
        }
        getPieceDefinitions() {
            // (Standard Tetris shapes)
            return {
                I: { color: '#29f', shape: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]] },
                O: { color: '#fe2', shape: [[1,1],[1,1]] },
                T: { color: '#b26ff7', shape: [[0,1,0],[1,1,1],[0,0,0]] },
                S: { color: '#5fc979', shape: [[0,1,1],[1,1,0],[0,0,0]] },
                Z: { color: '#ef5350', shape: [[1,1,0],[0,1,1],[0,0,0]] },
                J: { color: '#3161bd', shape: [[1,0,0],[1,1,1],[0,0,0]] },
                L: { color: '#ffa726', shape: [[0,0,1],[1,1,1],[0,0,0]] },
            };
        }
        // ... Other methods for piece handling, dropping, AI, scoring etc

        // === Garbage Line System Implementation === //
        // Main entry after a piece locks/lines clear
        handlePostClearActions(clearInfo) {
            // clearInfo = { linesCleared: n, tspin: 'mini'|'single'|...|null, combo: int, backToBack: bool }
            if (!clearInfo) return;
            const lines = clearInfo.linesCleared || 0;
            const tspin = clearInfo.tspin || null;
            const combo = clearInfo.combo || 0;
            const backToBack = clearInfo.backToBack || false;
            // --- Determine garbage to send ---
            const sent = this.calculateGarbageSent(lines, tspin, combo, backToBack);
            // If there's cancelable incoming garbage, cancel it first
            if (sent > 0 && this.pendingIncomingGarbage > 0) {
                const canceled = Math.min(sent, this.pendingIncomingGarbage);
                this.pendingIncomingGarbage -= canceled;
                this.setGarbageVisualIncoming(this.pendingIncomingGarbage);
                this.visualOutgoingGarbage = sent - canceled;
                this.pendingSentGarbage = sent - canceled;
                if (this.visualOutgoingGarbage > 0) {
                    this.showGarbageSentNotification(this.visualOutgoingGarbage);
                    // In a real multiplayer game, send this.visualOutgoingGarbage to opponent
                }
            } else {
                this.visualOutgoingGarbage = sent;
                this.pendingSentGarbage = sent;
                if (sent > 0) {
                    this.showGarbageSentNotification(sent);
                    // In a real multiplayer game, send sent to opponent
                }
            }
        }
        calculateGarbageSent(lines, tspin, combo, backToBack) {
            // According to formula:
            // - 1 line = 0, 2 lines = 1, 3 lines = 2, 4 lines = 4
            // - T-spin: mini=1, Single=2, Double=4, Triple=6
            // - Combo: +1 per step up to reasonable cap
            // - Back-to-back: +1 bonus for Tetris/T-spin chain
            let garbage = 0;
            // Handle T-spin values:
            // "mini": 1, 1: single = 2, 2: double = 4, 3: triple = 6
            if (tspin === 'mini') garbage += 1;
            else if (tspin === 1) garbage += 2;
            else if (tspin === 2) garbage += 4;
            else if (tspin === 3) garbage += 6;
            // Only add standard line clears if not a T-spin
            if (!tspin) {
                if (lines === 2) garbage += 1;
                else if (lines === 3) garbage += 2;
                else if (lines === 4) garbage += 4;
            }
            // Combo: + (combo - 1) for combo >=2
            if (combo && combo > 1) {
                garbage += combo - 1;
            }
            // Back-to-back bonus: +1 if Tetris OR T-spin and chain
            if ((lines === 4 || tspin) && backToBack) {
                garbage += 1;
            }
            return garbage;
        }
        // Called externally to queue incoming garbage
        receiveGarbage(lines) {
            // Put in pending queue, show bar (red)
            if (!lines || lines < 1) return;
            this.pendingIncomingGarbage += lines;
            this.pendingIncomingQueue.push(lines);
            this.setGarbageVisualIncoming(this.pendingIncomingGarbage);
            this.showGarbageReceivedNotification(lines);
        }
        setGarbageVisualIncoming(amount) {
            this.visualIncomingGarbage = amount;
            this.incomingGarbageBar = amount;
        }
        updateGarbageSystem(dt) {
            // dt in ms, called per game tick
            // 1. Make incoming garbage appear if player did not clear lines in time.
            if (this.pendingIncomingGarbage > 0 && this.canRiseGarbageLines()) {
                this.risePendingGarbage();
            }
            // 2. Outgoing garbage effect timer
            if (this.visualOutgoingGarbage > 0) {
                this.visualOutgoingGarbage -= (dt/400); // animate down
                if (this.visualOutgoingGarbage < 0) this.visualOutgoingGarbage = 0;
            }
            // 3. Incoming bar effect timer (simulate blinking)
            if (this.visualIncomingGarbage > 0) {
                this.garbageVisualBarTimer += dt;
                if (this.garbageVisualBarTimer > 360) this.garbageVisualBarTimer = 0;
            }
            // 4. Garbage rising animation
            if (this.garbageRisingEvent) {
                this.garbageRiseTimer += dt/16;
                if (this.garbageRiseTimer > 24) {
                    this.applyRisingGarbageRows();
                    this.garbageRisingEvent = false;
                    this.garbageRiseTimer = 0;
                    this.garbageRiseRows = [];
                }
            }
            // 5. Notification timers
            if (this.garbageNotify.timer > 0) {
                this.garbageNotify.timer -= dt;
                if (this.garbageNotify.timer < 0) {
                    this.garbageNotify.timer = 0;
                    this.garbageNotify.sent = this.garbageNotify.received = 0;
                }
            }
        }
        canRiseGarbageLines() {
            // Only rise garbage when no piece is locking and player hasn't just cleared lines
            // For now: rise immediately if possible
            if (this.currentPiece && this.cannotInsertGarbage()) return false;
            return true;
        }
        cannotInsertGarbage() {
            // Don't insert garbage if piece is on bottom row or overlapped
            if (!this.currentPiece) return false;
            const gridY = this.currentPiece.y;
            for (let row = 0; row < this.currentPiece.shape.length; row++) {
                for (let col = 0; col < this.currentPiece.shape[row].length; col++) {
                    if (this.currentPiece.shape[row][col]) {
                        const y = gridY + row;
                        if (y >= this.rows-1) return true;
                    }
                }
            }
            return false;
        }
        risePendingGarbage() {
            // Pop oldest from queue, add that many garbage lines from bottom (remove as many from top)
            // Animate the rise
            if (this.pendingIncomingQueue.length === 0) return;
            const lines = this.pendingIncomingQueue.shift();
            if (lines < 1) return;
            let garbageRows = [];
            for (let i = 0; i < lines; i++) {
                garbageRows.push(this.createGarbageLine());
            }
            // Animate
            this.garbageRisingEvent = true;
            this.garbageRiseRows = garbageRows;
            this.garbageRiseTimer = 0;
            // Actually add rows to the board after animation is finished, handled by applyRisingGarbageRows()
            this.pendingIncomingGarbage -= lines;
            this.setGarbageVisualIncoming(this.pendingIncomingGarbage);
        }
        applyRisingGarbageRows() {
            if (!this.garbageRiseRows || this.garbageRiseRows.length === 0) return;
            for (let i = 0; i < this.garbageRiseRows.length; i++) {
                this.grid.shift(); // remove top row
            }
            for (let i = 0; i < this.garbageRiseRows.length; i++) {
                this.grid.push(this.garbageRiseRows[i]);
            }
        }
        // Create a garbage line with a single random hole
        createGarbageLine() {
            let row = [];
            let hole = Math.floor(this.garbagePRNG() * this.cols);
            for (let i = 0; i < this.cols; i++) {
                row.push(i === hole ? 0 : 'garbage');
            }
            return row;
        }
        showGarbageSentNotification(lines) {
            this.garbageNotify.sent += lines;
            this.garbageNotify.timer = 1100;
        }
        showGarbageReceivedNotification(lines) {
            this.garbageNotify.received += lines;
            this.garbageNotify.timer = 1400;
        }
        // Add a method to reset garbage system (on game reset)
        resetGarbageSystem() {
            this.garbageQueue = 0;
            this.visualIncomingGarbage = 0;
            this.visualOutgoingGarbage = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
            this.garbageVisualBarTimer = 0;
            this.garbageCancelTimer = 0;
            this.incomingGarbageBar = 0;
            this.pendingSentGarbage = 0;
            this.pendingIncomingGarbage = 0;
            this.pendingIncomingQueue = [];
            this.garbageNotify = { sent: 0, received: 0, timer: 0 };
        }

        // === Example hooks to integrate with rest of Tetris engine === //
        // Call this after a piece locks, passing detailed clear info:
        //   this.handlePostClearActions(clearInfo)
        // To externally send garbage to this game:
        //   this.receiveGarbage(lines)
        // In the main game update loop, call:
        //   this.updateGarbageSystem(elapsedMs)
    } // class end

    // Node.js compatibility: allow require('./game.js').TetrisGame
    TetrisGame.TetrisGame = TetrisGame;
    return TetrisGame;
}));
