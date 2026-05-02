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
    // Expose PRNG for test import (legacy/compat)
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
            // Combo system
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.comboScoreTable = [0,50,100,150];
            this.comboMilestones = [2,3,5,10];
            this.comboMilestoneReached = false;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboDisplayTimer = 0;
            this.comboGarbage = 0;
            this.lastMoveClearedLines = false;
            this.comboActive = false;
            this.comboChain = 0;
            this.comboDisplayText = '';
            // --- Garbage system additions ---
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
            this.garbagePRNG = mulberry32(this.garbageHoleSeed);
            this.incomingGarbageBar = 0;
            this.visualGarbageBarValue = 0;
            this.visualGarbageRiseAnimation = false;
            this.visualGarbageRiseRows = [];
            this.visualGarbageRiseProgress = 0;
        }
        createGrid() {
            const grid = [];
            for (let i = 0; i < this.rows; i++) {
                grid.push(new Array(this.cols).fill(0));
            }
            return grid;
        }
        // -- Garbage API ---
        getIncomingGarbage() {
            return this.pendingIncomingGarbage;
        }
        queueIncomingGarbage(amount) {
            if (amount <= 0) return;
            this.pendingIncomingQueue.push(amount);
            this.pendingIncomingGarbage += amount;
            this.visualIncomingGarbage = this.pendingIncomingGarbage;
            this.incomingGarbageBar = this.pendingIncomingGarbage;
            this.garbageVisualBarTimer = 24;
        }
        processIncomingGarbage() {
            if (this.pendingIncomingGarbage > 0 && !this.garbageRisingEvent) {
                let toRise = this.pendingIncomingGarbage;
                this.pendingIncomingGarbage = 0;
                this.visualIncomingGarbage = 0;
                this.incomingGarbageBar = 0;
                this.garbageRisingEvent = true;
                this.garbageRiseTimer = 0;
                this.garbageRiseRows = [];
                for (let i = 0; i < toRise; i++) {
                    this.garbageRiseRows.push(this.createGarbageRow());
                }
                this.applyGarbageRiseAfterAnimation = toRise;
                this.garbageNotify.received += toRise;
                this.garbageNotify.timer = 54;
            }
        }
        createGarbageRow() {
            let hole = Math.floor(this.garbagePRNG() * this.cols);
            let row = [];
            for (let c = 0; c < this.cols; c++) {
                row.push(c === hole ? 0 : 'garbage');
            }
            return row;
        }
        applyGarbageRiseRows() {
            // Push up existing
            for (let i = 0; i < this.garbageRiseRows.length; i++) {
                this.grid.pop();
                this.grid.unshift(this.garbageRiseRows[i].slice());
            }
            this.garbageRiseRows = [];
            this.garbageRisingEvent = false;
            this.garbageRiseTimer = 0;
        }
        garbageSendFormula(lines, tspinType) {
            let sent = 0;
            if (tspinType) {
                // T-spin bonus: Mini = 1, Single = 2, Double = 4, Triple = 6
                if (tspinType === 'Mini') sent = 1;
                else if (tspinType === 'Single') sent = 2;
                else if (tspinType === 'Double') sent = 4;
                else if (tspinType === 'Triple') sent = 6;
            } else {
                if (lines === 2) sent = 1;
                else if (lines === 3) sent = 2;
                else if (lines === 4) sent = 4;
            }
            return sent;
        }
        sendGarbage(linesCleared, tspinType, comboCount, backToBack) {
            let baseGarbage = this.garbageSendFormula(linesCleared, tspinType);
            let comboMultiplier = comboCount >= 1 ? comboCount : 0;
            let comboBonus = comboMultiplier > 0 ? comboMultiplier : 0;
            if (backToBack && baseGarbage > 0) {
                if (this.pendingIncomingGarbage > 0) {
                    let cancelAmount = Math.min(baseGarbage + comboBonus, this.pendingIncomingGarbage);
                    this.pendingIncomingGarbage -= cancelAmount;
                    this.visualIncomingGarbage = this.pendingIncomingGarbage;
                    this.incomingGarbageBar = this.pendingIncomingGarbage;
                    baseGarbage = Math.max((baseGarbage + comboBonus) - cancelAmount, 0);
                } else {
                    baseGarbage += comboBonus;
                }
            } else {
                baseGarbage += comboBonus;
            }
            if (baseGarbage > 0) {
                this.visualOutgoingGarbage = baseGarbage;
                this.garbageQueue = baseGarbage;
                this.garbageNotify.sent = baseGarbage;
                this.garbageNotify.timer = 54;
            }
            return baseGarbage;
        }
        updateCombo(count) {
            this.comboCounter = count;
            if (count > this.maxCombo) this.maxCombo = count;
        }
        // --- Game engine placeholder ---
        rotate() {/*...*/}
        collision(dx=0, dy=0) {/*...*/}
        /*
         * Trigger this after line clear event
         * Inputs: linesCleared (2,3,4), tspinType (null/'Mini'/'Single'/'Double'/'Triple'), comboCount, backToBack
         */
        onClear(linesCleared, tspinType, comboCount, backToBack) {
            let sent = this.sendGarbage(linesCleared, tspinType, comboCount, backToBack);
            // Multiplayer logic for browser ONLY
            if (this.isMultiplayer && typeof window !== 'undefined' && window.TetrisGameOpponent) {
                window.TetrisGameOpponent.queueIncomingGarbage(sent);
            }
            // For test environments and single player (Node, browser, other)
            else {
                this.queueIncomingGarbage(sent);
            }
            this.updateCombo(comboCount);
            this.processIncomingGarbage();
        }
    }

    // Expose TetrisGame for Node.js and browser
    if (typeof module !== 'undefined' && module.exports) {
        module.exports.TetrisGame = TetrisGame;
    } else if (typeof window !== 'undefined') {
        window.TetrisGame = TetrisGame;
    }

    return TetrisGame;
}));
