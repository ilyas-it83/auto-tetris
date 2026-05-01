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
    // Core game class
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
            this.garbageQueue = 0; // Lines pending to be received (incoming)
            this.pendingSentGarbage = 0; // Lines recently sent (outgoing, for visual feedback)
            this.visualIncomingGarbage = 0; // # lines to show as bar
            this.visualOutgoingGarbage = 0;
            this.garbageRisingEvent = false; // Is garbage currently rising
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
            this.garbageVisualBarTimer = 0;
            this.garbageCancelTimer = 0;
            this.isMultiplayer = false; // for expansion
            this.incomingGarbageBarColor = '#f55';
            this.garbageNotify = { sent: 0, received: 0, timer: 0 };
            // T-Spin tracking etc ...
            this.lastMoveTSpin = null; // null, 'mini', 'single', 'double', 'triple'
            this.comboActive = false;
            this.tetrisBackToBack = false; // for b2b cancel
            this.lastClearWasTetrisOrTspin = false;
            this.comboMultiplier = 0;
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            this.pieces = {
                I: { shape: [[1,1,1,1]], color: '#00ffff', type: 'I' },
                O: { shape: [[1,1], [1,1]], color: '#ffff00', type: 'O' },
                T: { shape: [[0,1,0], [1,1,1]], color: '#ff00ff', type: 'T' },
                S: { shape: [[0,1,1], [1,1,0]], color: '#00ff00', type: 'S' },
                Z: { shape: [[1,1,0], [0,1,1]], color: '#ff0000', type: 'Z' },
                J: { shape: [[1,0,0],[1,1,1]], color: '#0000ff', type: 'J' },
                L: { shape: [[0,0,1],[1,1,1]], color: '#ffa500', type: 'L' }
            };
            // ... more initializations
        }
        createGrid() {
            let grid = [];
            for (let i = 0; i < this.rows; i++) {
                grid.push(new Array(this.cols).fill(0));
            }
            return grid;
        }
        // --- GARBAGE LINE SYSTEM LOGIC (COMPETITIVE MODE) ---
        // Called after every piece lock: line clear, score, T-spin check done.
        processAttackResult(clearResult, tspinType) {
            // clearResult: {linesCleared, isBackToBack, isCombo, linesClearedArr, wasTetris, comboStreak}
            // tspinType: null | 'mini' | 'single' | 'double' | 'triple'
            const combo = clearResult && clearResult.comboStreak ? clearResult.comboStreak : 0;
            const lines = clearResult && clearResult.linesCleared ? clearResult.linesCleared : 0;
            const b2b = clearResult && clearResult.isBackToBack ? clearResult.isBackToBack : false;
            let garbage = 0;
            // T-spin detection
            if (tspinType) {
                if (tspinType === 'mini') garbage = 1;
                else if (tspinType === 'single') garbage = 2;
                else if (tspinType === 'double') garbage = 4;
                else if (tspinType === 'triple') garbage = 6;
            } else {
                // Standard clears
                if (lines === 2) garbage = 1;
                else if (lines === 3) garbage = 2;
                else if (lines === 4) garbage = 4; // Tetris
                else garbage = 0;
            }
            // Combo multiplier: +1 garbage for combo>=2 and clear
            if (combo >= 2 && lines > 0) {
                garbage += (combo - 1); // +1 per extra combo
            }
            // Back-to-back cancel: If you received incoming garbage in your queue, you can cancel with big clear
            if (b2b && (lines >= 4 || tspinType)) {
                // Cancel garbage first up to what you would have received
                const cancel = Math.min(this.garbageQueue, garbage);
                this.garbageQueue -= cancel;
                garbage -= cancel;
                if (cancel > 0) this._showGarbageCancelEffect(cancel);
            }
            // Send outgoing
            if (garbage > 0) {
                this.pendingSentGarbage = garbage;
                this.garbageNotify.sent = garbage;
                this.garbageNotify.timer = 42; // Show notification for ~0.7s (rendered in renderer.js)
            } else {
                this.pendingSentGarbage = 0;
                this.garbageNotify.sent = 0;
                this.garbageNotify.timer = 0;
            }
        }
        // Called from JS to simulate incoming (or from AI/versus/tournament)
        receiveGarbage(lines) {
            if (!lines || lines <= 0) return;
            this.garbageQueue += lines;
            this.visualIncomingGarbage = this.garbageQueue;
            this.garbageVisualBarTimer = 60; // Show for 1s
            this.garbageNotify.received = lines;
            this.garbageNotify.timer = 42;
        }
        // Checks for incoming garbage for when lock out occurs
        applyIncomingGarbage() {
            // Applied at lowest possible row, check room for piece/top out
            if (this.garbageQueue > 0 && !this.garbageRisingEvent) {
                this.garbageRisingEvent = true;
                this.garbageRiseRows = [];
                let lines = Math.min(this.garbageQueue, 4); // Don't rise more than 4/step
                for (let i = 0; i < lines; i++) {
                    this.garbageRiseRows.push(this.makeGarbageLine());
                }
                this.garbageQueue -= lines;
                this.visualIncomingGarbage = this.garbageQueue;
                this.garbageRiseTimer = 0;
            }
        }
        tickGarbageRising() {
            if (!this.garbageRisingEvent || this.garbageRiseRows.length === 0) return;
            this.garbageRiseTimer++;
            if (this.garbageRiseTimer >= 24) { // Animation: at 24 frames (~0.4s)
                this.doRiseGarbage();
                this.garbageRisingEvent = false;
                this.garbageRiseRows = [];
                this.garbageRiseTimer = 0;
            }
        }
        doRiseGarbage() {
            let riseCount = this.garbageRiseRows.length;
            if (riseCount === 0) return;
            // Remove top rows
            this.grid.splice(0, riseCount);
            // Add new garbage at bottom
            for (let i = 0; i < riseCount; i++) {
                this.grid.push(this.garbageRiseRows[i]);
            }
        }
        makeGarbageLine() {
            // Generates a garbage line with random hole
            let arr = new Array(this.cols).fill('garbage');
            // Guard for deterministic PRNG
            if (!this.garbagePRNG) {
                this.garbagePRNG = mulberry32(this.garbageHoleSeed || 42);
            }
            let hole = Math.floor(this.garbagePRNG()*this.cols);
            arr[hole] = 0;
            return arr;
        }
        // --- Combo logic/state ---
        updateComboState(linesCleared) {
            if (linesCleared > 0) {
                this.comboCounter++;
                if (this.comboCounter > this.maxCombo) this.maxCombo = this.comboCounter;
                this.comboActive = true;
                this.lastComboWas = linesCleared;
            } else {
                this.comboCounter = 0;
                this.comboActive = false;
                this.lastComboWas = 0;
            }
        }
        // For test: force add garbage
        _TEST_forceGarbage(lines) {
            this.receiveGarbage(lines);
            this.applyIncomingGarbage();
        }
        // Visual: red bar shrinks, notification fades
        updateGarbageVisuals() {
            if (this.garbageVisualBarTimer > 0) this.garbageVisualBarTimer--;
            if (this.garbageNotify.timer > 0) this.garbageNotify.timer--;
        }
        // Visual feedback for garbage cancel
        _showGarbageCancelEffect(count) {
            // Could animate/cue flash; for now just notification
            this.garbageNotify.cancel = count;
            this.garbageNotify.timer = 35;
        }
        // To be hooked into game loop so all garbage events/visuals work
        tickAllGarbageSystems() {
            this.updateGarbageVisuals();
            this.tickGarbageRising();
        }
        // --- The following are representative; must be called at the right place in game loop ---
        /* Usage Example (pseudo-code):
          // After line clear check
          let clearObj = { linesCleared, isBackToBack, isCombo, linesClearedArr, wasTetris, comboStreak };
          let tspinType = detectTspin(); // returns null | 'mini', 'single', ...
          game.processAttackResult(clearObj, tspinType);
          game.applyIncomingGarbage();
        */
        // ... rest of game logic omitted for brevity ...
    }
    // Export for browser and Node.js
    if (typeof window !== 'undefined') window.TetrisGame = TetrisGame;
    if (typeof module !== 'undefined' && module.exports) module.exports = TetrisGame;
    return TetrisGame;
}));
