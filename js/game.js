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
            this.comboBreak = false;
            this.comboScoreTable = [0, 50, 100, 150]; // [none, 1, 2, 3+]
            this.comboMilestones = [2, 3, 5, 10];
            this.lastComboWas = 0;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboDisplayTimer = 0;
            this.comboMilestoneReached = false;
            // Multiplayer combo garbage
            this.comboGarbage = 0;
            // Garbage System
            this.garbageQueue = 0; // Lines pending to be received (incoming)
            this.pendingSentGarbage = 0; // Lines recently sent (outgoing)
            this.visualIncomingGarbage = 0;
            this.visualOutgoingGarbage = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
            this.garbageVisualBarTimer = 0;
            this.garbageCancelTimer = 0;
            this.isMultiplayer = false; // for expansion
            this.incomingGarbageBarColor = '#f55';
            this.garbageNotify = { sent: 0, received: 0, timer: 0 };
            this.comboMultiplier = 0;
            // T-Spin tracking
            this.lockInWasTSpin = false;
            this.lockInWasMini = false;
            this.lockInTSpinLines = 0;
            this.lastClearType = null;
            this.lastLinesCleared = 0;
            // Garbage Cancel System
            this.b2bActive = false; // Back-to-back
            this.b2bChain = 0;
            this.wasB2BLast = false;
            this.lastWasClear = false;
            // Seed for RNG holes
            this.garbageHoleSeed = Math.floor(Math.random()*100000) || 42;
            this.pieces = {
                I: { shape: [[1,1,1,1]], color: '#00ffff', type: 'I' },
                O: { shape: [[1,1], [1,1]], color: '#ffff00', type: 'O' },
                T: { shape: [[0,1,0], [1,1,1]], color: '#ff00ff', type: 'T' },
                S: { shape: [[0,1,1], [1,1,0]], color: '#00ff00', type: 'S' },
                Z: { shape: [[1,1,0], [0,1,1]], color: '#ff0000', type: 'Z' },
                J: { shape: [[1,0,0], [1,1,1]], color: '#0000ff', type: 'J' },
                L: { shape: [[0,0,1], [1,1,1]], color: '#ffa500', type: 'L' }
            };
            // For garbage visual red bar
            this.visualGarbageBar = 0;
            this.visualBarDisplayTimer = 0;
        }
        createGrid() {
            var grid = [];
            for(var row = 0; row < this.rows; row++){
                var arr=[]; for(var col=0; col<this.cols; col++)arr.push(0);
                grid.push(arr);
            }
            return grid;
        }
        reset() {
            this.grid = this.createGrid();
            this.score = 0;
            this.lines = 0;
            this.level = 1;
            this.gameOver = false;
            this.paused = false;
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.comboBreak = false;
            this.lastComboWas = 0;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboDisplayTimer = 0;
            this.comboMilestoneReached = false;
            this.comboGarbage = 0;
            this.garbageQueue = 0;
            this.pendingSentGarbage = 0;
            this.visualIncomingGarbage = 0;
            this.visualOutgoingGarbage = 0;
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0;
            this.garbageRiseRows = [];
            this.garbageVisualBarTimer = 0;
            this.garbageNotify = { sent: 0, received: 0, timer: 0 };
            this.comboMultiplier = 0;
            this.lockInWasTSpin = false;
            this.lockInWasMini = false;
            this.lockInTSpinLines = 0;
            this.lastClearType = null;
            this.lastLinesCleared = 0;
            this.b2bActive = false;
            this.b2bChain = 0;
            this.wasB2BLast = false;
            this.lastWasClear = false;
            this.visualGarbageBar = 0;
            this.visualBarDisplayTimer = 0;
        }

        // Entry-point for main game loop to be called after player/AI piece locked in
        onLinesCleared(comboCount, linesCleared, clearType, isTSpin, isMini) {
            // Track B2B, combos
            let sentGarbage = 0;
            let wasB2B = false;
            // T-spin and line garbage rules
            if (linesCleared > 0) {
                // COMBO SYSTEM
                this.comboCounter = (this.lastWasClear ? this.comboCounter+1 : 0);
                this.maxCombo = Math.max(this.comboCounter, this.maxCombo);
                this.lastWasClear = true;
            } else {
                this.comboCounter = -1;
                this.lastWasClear = false;
            }
            // Check for T-spin or line clear
            if (linesCleared === 0) {
                this.lockInWasTSpin = false;
                this.lockInWasMini = false;
                this.lockInTSpinLines = 0;
                this.lastClearType = null;
                this.lastLinesCleared = 0;
            }
            let garbage = 0;
            // --- Garbage formula logic ---
            if(isTSpin) {
                if (isMini) {
                    // T-spin mini, only if lines > 0 (otherwise don't award garbage)
                    if (linesCleared > 0) {
                        garbage = 1; // T-spin Mini
                    }
                } else {
                    if (linesCleared === 1) garbage = 2; // T-spin Single
                    else if (linesCleared === 2) garbage = 4; // T-spin Double
                    else if (linesCleared === 3) garbage = 6; // T-spin Triple
                }
                wasB2B = this.b2bActive;
                this.b2bActive = true;
            } else if (linesCleared === 4) {
                garbage = 4;
                wasB2B = this.b2bActive;
                this.b2bActive = true;
            } else if (linesCleared === 3) {
                garbage = 2;
                this.b2bActive = false;
            } else if (linesCleared === 2) {
                garbage = 1;
                this.b2bActive = false;
            } else {
                this.b2bActive = false;
            }
            // Combo multiplier (applies for 2+ clears in a row)
            // Only if linesCleared > 0
            if (linesCleared > 0 && this.comboCounter >= 1) {
                garbage += Math.max(0, this.comboCounter - 1); // +1 garbage per extra combo
            }
            // Back-to-back cancels incoming garbage ONLY if b2b event just happened
            if (wasB2B && (isTSpin || linesCleared === 4)) {
                let cancel = Math.min(this.garbageQueue, garbage);
                this.garbageQueue -= cancel;
                // Visual feedback for garbage cancel
                if (cancel > 0) {
                    this.garbageNotify.timer = 40;
                    this.garbageNotify.received = -cancel; // show as green bar
                }
                garbage -= cancel;
            }
            // Visual outgoing garbage notification
            if (garbage > 0) {
                this.pendingSentGarbage = garbage;
                this.visualOutgoingGarbage = garbage;
                this.garbageNotify.sent = garbage;
                this.garbageNotify.timer = 50;
            } else {
                this.pendingSentGarbage = 0;
                this.visualOutgoingGarbage = 0;
                this.garbageNotify.sent = 0;
            }
            // Pending outgoing garbage for competitive
            // In real multiplayer send to server/opponent; here, simulate = just add to own incoming for demo/testing
            // (Replace this logic in networked mode)
            if (garbage > 0) {
                // In a real match, would send to the opponent; here, add to own queue for demo
                this.addIncomingGarbage(garbage);
            }
        }
        // Garbage received from opponent (or sent to self in solo/AI mode)
        addIncomingGarbage(lines) {
            this.garbageQueue += lines;
            this.visualIncomingGarbage = this.garbageQueue;
            this.visualGarbageBar = this.garbageQueue;
            this.visualBarDisplayTimer = 120; // time in frames for the red bar
            if (lines > 0) {
                // notification to render
                this.garbageNotify.received = lines;
                this.garbageNotify.timer = 50;
            }
        }
        // Called at start of lock next piece, to handle garbage drop before new piece falls
        applyIncomingGarbage() {
            if (this.garbageQueue > 0) {
                let linesToAdd = this.garbageQueue;
                let holeCol = this.randomGarbageHole();
                let garbageRows = [];
                for (let l=0; l<linesToAdd; l++) {
                    let row = [];
                    for (let c=0; c<this.cols; c++) row.push(c === holeCol ? 0 : 'garbage');
                    garbageRows.push(row);
                }
                // Remove the top N rows of grid
                for (let l=0; l<linesToAdd; l++) {
                    this.grid.shift();
                }
                // Add new garbage to bottom
                for (let l=0; l<garbageRows.length; l++) {
                    this.grid.push(garbageRows[l]);
                }
                // Animate -- need rising effect
                this.garbageRisingEvent = true;
                this.garbageRiseRows = garbageRows;
                this.garbageRiseTimer = 0;
                // Visual incoming bar
                this.visualInboxRows = linesToAdd;
                // Reset queue
                this.garbageQueue = 0;
                this.visualIncomingGarbage = 0;
                // Notify
                if (linesToAdd > 0) {
                    this.garbageNotify.received = linesToAdd;
                    this.garbageNotify.timer = 50;
                }
            }
        }
        // Helper: get random hole position for garbage
        randomGarbageHole() {
            // Simple RNG: PRNG based on seed
            this.garbageHoleSeed = (this.garbageHoleSeed * 9301 + 49297) % 233280;
            return Math.floor((this.garbageHoleSeed / 233280) * this.cols);
        }
        // Called every frame from renderer/game loop to animate rising
        tick() {
            // Animate garbage rising event
            if (this.garbageRisingEvent) {
                this.garbageRiseTimer++;
                if (this.garbageRiseTimer > 24) {
                    // Remove visual rows after animation finished
                    this.garbageRisingEvent = false;
                    this.garbageRiseRows = [];
                    this.garbageRiseTimer = 0;
                }
            }
            // Visual garbage bar/decrement
            if (this.visualGarbageBar > this.garbageQueue) {
                this.visualGarbageBar -= 0.04;
                if (this.visualGarbageBar < this.garbageQueue) {
                    this.visualGarbageBar = this.garbageQueue;
                }
            }
            if (this.visualBarDisplayTimer > 0) {
                this.visualBarDisplayTimer--;
            }
            // Garbage notification
            if (this.garbageNotify && this.garbageNotify.timer > 0) {
                this.garbageNotify.timer--;
                if (this.garbageNotify.timer === 0) {
                    this.garbageNotify.sent = 0;
                    this.garbageNotify.received = 0;
                }
            }
        }
        // API for renderer.js to acquire visual bar length (pending incoming)
        getVisualGarbageBar() {
            // Show animation if bar display timer -- else snap
            if (this.visualBarDisplayTimer > 0) {
                return Math.max(0, Math.round(this.visualGarbageBar));
            }
            return this.garbageQueue;
        }
        // For tests
        forceGarbage(lines, hole) {
            let col = typeof hole === 'number' ? hole : 0;
            let rowArr = [];
            for (let c=0; c<this.cols; c++) rowArr.push(c === col ? 0 : 'garbage');
            this.grid.shift();
            this.grid.push(rowArr);
        }
        // ... rest of TetrisGame implementation ...
    }
    return TetrisGame;
}));
