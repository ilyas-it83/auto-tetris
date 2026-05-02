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
    if (typeof module !== 'undefined' && module.exports) {
        module.exports.mulberry32 = mulberry32;
    } else if (typeof window !== 'undefined') {
        window.mulberry32 = mulberry32;
    }

    // ---- Invisible Mode Config ----
    const INVISIBLE_MODE_TYPES = ['off', 'easy', 'medium', 'hard', 'memory'];
    const INVISIBLE_MODE_SETTINGS = {
        off:     { visible: true, fade: false, ghost: true, showFlash: false, pieceOpacity: 1.0 },
        easy:    { visible: false, fade: true, ghost: true, fadeTime: 120, minOpacity: 0.5, showFlash: false, pieceOpacity: 1.0 },
        medium:  { visible: false, fade: false, ghost: true, showFlash: false, pieceOpacity: 0.0 },
        hard:    { visible: false, fade: false, ghost: false, showFlash: false, pieceOpacity: 0.0 },
        memory:  { visible: false, fade: false, ghost: true, showFlash: true, flashEvery: 10, flashFrames: 30, pieceOpacity: 0.0 }
    };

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

            // Combo and multiplayer vars, ...
            // (unchanged, truncated for brevity)
            this.comboCounter = 0;
            this.maxCombo = 0;
            this.comboScoreTable = [0,50,100,150];
            this.comboMilestones = [2,3,5,10];
            this.comboMilestoneReached = false;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
            this.comboGarbage = 0;
            this.lastMoveClearedLines = false;
            this.comboActive = false;
            this.comboDisplayText = '';
            this.comboDisplayTimer = 0;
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
            // (end of truncated)

            // -------- Invisible Mode State --------
            this.invisibleMode = 'off'; // one of INVISIBLE_MODE_TYPES
            this.invisibleGrid = this.createInvisibleGrid(); // stores {visible:bool,fade:0..1,placedAt:int}
            this.invisibleFlashTimer = 0; // Frame count for memory flash
            this._piecesPlaced = 0; // Counter for memory mode
            this._lastFlashPiecesCount = 0; // To track flash intervals
            this.highScore = 0; // Session only
            // For fade mode: keep placedAt frame/time
            this.frame = 0;
        }

        createGrid() {
            let arr = [];
            for (let row = 0; row < this.rows; row++) {
                arr.push(new Array(this.cols).fill(0));
            }
            return arr;
        }
        createInvisibleGrid() {
            let arr = [];
            for (let row = 0; row < this.rows; row++) {
                arr.push(new Array(this.cols).fill({ visible: true, fade: 1, placedAt: null, justCleared: false }));
            }
            return arr;
        }

        resetInvisibleGrid() {
            this.invisibleGrid = this.createInvisibleGrid();
        }

        // ---- Invisible Mode API ----
        setInvisibleMode(mode) {
            if (!INVISIBLE_MODE_SETTINGS.hasOwnProperty(mode)) mode = 'off';
            this.invisibleMode = mode;
            this.resetInvisibleGrid();
            this.invisibleFlashTimer = 0;
            this._piecesPlaced = 0;
            this._lastFlashPiecesCount = 0;
        }
        getInvisibleModeSettings() {
            return INVISIBLE_MODE_SETTINGS[this.invisibleMode] || INVISIBLE_MODE_SETTINGS.off;
        }

        // Called after locking a piece
        onPiecePlaced() {
            if (this.invisibleMode === 'off') return;
            let settings = this.getInvisibleModeSettings();
            this._piecesPlaced++;
            if (this.invisibleMode === 'memory') {
                // Memory: trigger flash if multiple of flashEvery
                if (settings.showFlash && (this._piecesPlaced % settings.flashEvery === 0)) {
                    this.invisibleFlashTimer = settings.flashFrames; // In frames
                }
            }
        }

        // Updates invisibility state (called every game frame)
        updateInvisibleGrid() {
            let settings = this.getInvisibleModeSettings();
            // Fade pieces for 'easy' mode
            if (this.invisibleMode === 'easy' && settings.fade) {
                for (let row = 0; row < this.rows; row++) {
                    for (let col = 0; col < this.cols; col++) {
                        let cell = this.invisibleGrid[row][col];
                        // Not fading yet?
                        if (this.grid[row][col] && typeof cell.placedAt === 'number') {
                            let dt = this.frame - cell.placedAt;
                            let fadePercent = 1;
                            if (dt < settings.fadeTime) {
                                fadePercent = 1 - (dt / settings.fadeTime) * (1 - settings.minOpacity);
                                cell.fade = fadePercent;
                            } else {
                                cell.fade = settings.minOpacity;
                            }
                        } else {
                            cell.fade = 1;
                        }
                    }
                }
            }
            // Decrement memory flash timer
            if (this.invisibleMode === 'memory' && this.invisibleFlashTimer > 0) {
                this.invisibleFlashTimer--;
            }
        }

        // Called when locking a piece
        lockPieceToGrid() {
            // Usual lock logic... (existing code inserting piece into grid)
            if (!this.currentPiece) return;
            const shape = this.currentPiece.shape;
            const color = this.currentPiece.color;
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col]) {
                        const gridX = this.currentPiece.x + col;
                        const gridY = this.currentPiece.y + row;
                        if (gridY >= 0 && gridY < this.rows && gridX >= 0 && gridX < this.cols) {
                            this.grid[gridY][gridX] = color;
                            // --- Invisible Mode meta ---
                            if (this.invisibleMode !== 'off') {
                                let invcell = { visible: true, fade: 1, justCleared: false };
                                invcell.placedAt = this.frame;
                                this.invisibleGrid[gridY][gridX] = invcell;
                            }
                        }
                    }
                }
            }
            // callback for invisible mode
            this.onPiecePlaced();
        }

        // For rendering, tell which cells should be shown
        getCellVisibility(row, col) {
            let settings = this.getInvisibleModeSettings();
            if (this.invisibleMode === 'off') return { visible: true, opacity: 1};
            const invcell = this.invisibleGrid[row][col];
            // Cleared lines: flash all cells if just cleared
            if (invcell && invcell.justCleared) {
                return { visible: true, opacity: 1 };
            }
            // Show flash: for memory mode or full reveal
            if ((settings.showFlash && this.invisibleFlashTimer > 0) || (settings.visible)) {
                return { visible: !!this.grid[row][col], opacity: 1 };
            }
            // Easy fade
            if (this.invisibleMode === 'easy' && typeof invcell.fade === 'number') {
                return { visible: !!this.grid[row][col], opacity: invcell.fade };
            }
            // Medium: instant invisible after placed
            if (this.invisibleMode === 'medium' || this.invisibleMode === 'hard' || this.invisibleMode === 'memory') {
                return { visible: false, opacity: 0 };
            }
            // Default
            return { visible: !!this.grid[row][col], opacity: 1 };
        }

        getGhostEnabled() {
            if (this.invisibleMode === 'hard') return false;
            return true;
        }
        // For Renderer: when a line is cleared, mark cells to flash briefly
        markClearedLines(flashFrameCount = 12) {
            // Find full lines, mark justCleared
            let clearedLines = [];
            for (let row = 0; row < this.rows; row++) {
                if (this.grid[row].every(cell => cell !== 0)) {
                    clearedLines.push(row);
                }
            }
            for (const row of clearedLines) {
                for (let col = 0; col < this.cols; col++) {
                    if (this.invisibleGrid[row][col]) {
                        this.invisibleGrid[row][col].justCleared = flashFrameCount;
                    } else {
                        this.invisibleGrid[row][col] = {justCleared: flashFrameCount, visible:true, fade:1};
                    }
                }
            }
            return clearedLines;
        }
        // Call every frame (in game loop) to update flashing
        updateClearedLineFlashes() {
            for (let row = 0; row < this.rows; row++) {
                for (let col = 0; col < this.cols; col++) {
                    let cell = this.invisibleGrid[row][col];
                    if (cell && cell.justCleared) {
                        cell.justCleared--;
                        if (cell.justCleared < 0) cell.justCleared = 0;
                    }
                }
            }
        }
        // High Score: works per session only
        getHighScore() {
            if (typeof window !== 'undefined' && window.localStorage) {
                let val = window.localStorage.getItem('tetris-invisible-highscore');
                return val ? parseInt(val,10) : 0;
            }
            return this.highScore || 0;
        }
        setHighScore(val) {
            if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.setItem('tetris-invisible-highscore', val+'' );
            } else {
                this.highScore = val;
            }
        }

        // =========== [ Existing Tetris engine methods below ... add integration ] ===========
        // ... (All other game functionality: spawn, drop, rotate, line clear, scoring, etc)
        // Example of where invisible mode hooks in:
        stepGameFrame() {
            // Called every frame
            this.frame++;
            this.updateInvisibleGrid();
            this.updateClearedLineFlashes();
            // ... then AI, then gravity, etc.
        }

        clearLinesAndScore() {
            // Call markClearedLines before removing them
            let cleared = this.markClearedLines();
            // ... standard logic to remove, cascade lines, etc ...
            // After removing, reset invisibleGrid rows
            for (const row of cleared) {
                this.grid.splice(row, 1);
                this.grid.unshift(new Array(this.cols).fill(0));
                this.invisibleGrid.splice(row, 1);
                this.invisibleGrid.unshift(new Array(this.cols).fill({ visible: true, fade: 1, placedAt: null, justCleared: false }));
            }
        }

        // ...All other unchanged game logic...
    }

    // Expose for renderer
    TetrisGame.INVISIBLE_MODE_TYPES = INVISIBLE_MODE_TYPES;
    TetrisGame.INVISIBLE_MODE_SETTINGS = INVISIBLE_MODE_SETTINGS;

    return TetrisGame;
}));
