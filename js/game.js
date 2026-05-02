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

            // SFX system: Integrate externally if window.TetrisSFX is present
            this.sfx = (typeof window !== 'undefined' && window.TetrisSFX) ? window.TetrisSFX : null;
        }
        // ... (omitted for brevity, game logic methods unchanged)

        // --- SFX HOOKS (new code below) ---
        _playSFX(eventName, details) {
            if (!this.sfx || !this.sfx.isEnabled || !this.sfx.isEnabled()) return;
            switch(eventName) {
            case 'rotate':      this.sfx.play('rotate'); break;
            case 'move':        this.sfx.play('move'); break;
            case 'softdrop':    this.sfx.play('softdrop'); break;
            case 'harddrop':    this.sfx.play('harddrop'); break;
            case 'lineclear':
                let lc = details && details.count ? details.count : 1;
                if (lc===4)      this.sfx.play('lineclear4');
                else if (lc===3)this.sfx.play('lineclear3');
                else if (lc===2)this.sfx.play('lineclear2');
                else             this.sfx.play('lineclear1');
                break;
            case 'levelup':    this.sfx.play('levelup'); break;
            case 'gameover':   this.sfx.play('gameover'); break;
            case 'holdswap':   this.sfx.play('holdswap'); break;
            case 'tspin':      this.sfx.play('tspin'); break;
            }
        }
    }
    // Now: HOOKS for playing SFX on actions
    // We'll monkey-patch TetrisGame in runtime in main.js for existing public methods
    return TetrisGame;
}));
