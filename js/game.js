// game.js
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
        this.comboCounter = 0;
        this.maxCombo = 0;
        this.comboMilestone = false;
        this.comboBreak = false;
        this.comboEffectTimer = 0;
        this.lastComboWas = 0;
        this.comboEffectType = '';
        this.backToBack = false;
        this.garbageQueue = 0; // Incoming garbage lines
        this.pendingSentGarbage = 0; // Outgoing garbage (for visual notification)
        this.lastClearType = null; // e.g., 'tetris', 'tspin', 'normal'
        this.lastWasTSpin = false;
        this.lastWasMini = false;
        this.comboGarbage = 0; // last combo multiplier
        this.pieces = {
            I: { shape: [[1, 1, 1, 1]], color: '#00ffff' },
            O: { shape: [[1, 1], [1, 1]], color: '#ffff00' },
            T: { shape: [[0, 1, 0], [1, 1, 1]], color: '#ff00ff' },
            S: { shape: [[0, 1, 1], [1, 1, 0]], color: '#00ff00' },
            Z: { shape: [[1, 1, 0], [0, 1, 1]], color: '#ff0000' },
            J: { shape: [[1, 0, 0], [1, 1, 1]], color: '#0000ff' },
            L: { shape: [[0, 0, 1], [1, 1, 1]], color: '#ffa500' }
        };
        this.garbageRisingEvent = false; // Animation flag
        this.garbageRisingLines = 0; // How many lines are rising
        this.garbageAnimTime = 0; // Animation timer
        this.maxGarbageAnimTime = 16; // frames
        this.incomingGarbageHistory = [];
        this.visualIncomingGarbage = 0; // for rendering
        this.comboMultiplierChart = [0, 0, 1, 2, 4]; // [0, 0, 1, 2, 4] for 1-4 clears
        // Garbage system extensions
        this.visualGarbageBar = 0; // outgoing
        this.garbageCancelBuffer = 0; // amount of cancelable garbage
        this.comboStreak = 0; // for combo garbage
        this.visualComboMultiplier = 0;
        this.garbageNotification = {
            sent: 0, // for outgoing notification
            received: 0, // for incoming notification
            timer: 0
        };

        // Combo system additions
        this.comboActive = false; // Whether a combo is currently active
        this.comboScoreTable = [0, 50, 100, 150]; // Combo 1: +50, Combo 2: +100, Combo 3+: +150
        this.comboAudio = null; // Audio element (assigned externally or via DOM)
        this.isMultiplayer = false; // Multiplayer flag, set externally
        this.lastComboBreak = false; // For effect rendering
        // --- Garbage tracking ---
        this.incomingGarbageQueue = [];
        this.outgoingGarbageQueue = [];
        this.garbageBarTimer = 0;
        this.receivedGarbage = 0;
        this.sentGarbage = 0;
        this.showGarbageBar = false;
        this.visualGarbageRisingLines = 0;
    }

    createGrid() {
        return Array(this.rows).fill(null).map(() => Array(this.cols).fill(0));
    }

    reset() {
        this.grid = this.createGrid();
        this.currentPiece = null;
        this.nextPiece = null;
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.gameOver = false;
        this.paused = false;
        this.comboCounter = 0;
        this.maxCombo = 0;
        this.backToBack = false;
        this.garbageQueue = 0;
        this.pendingSentGarbage = 0;
        this.lastClearType = null;
        this.lastWasTSpin = false;
        this.lastWasMini = false;
        this.comboGarbage = 0;
        this.garbageRisingEvent = false;
        this.garbageRisingLines = 0;
        this.garbageAnimTime = 0;
        this.incomingGarbageHistory = [];
        this.visualIncomingGarbage = 0;
        this.visualGarbageBar = 0;
        this.garbageCancelBuffer = 0;
        this.comboStreak = 0;
        this.visualComboMultiplier = 0;
        this.garbageNotification = {
            sent: 0,
            received: 0,
            timer: 0
        };
        this.comboActive = false;
        this.lastComboBreak = false;
        this.incomingGarbageQueue = [];
        this.outgoingGarbageQueue = [];
        this.garbageBarTimer = 0;
        this.receivedGarbage = 0;
        this.sentGarbage = 0;
        this.showGarbageBar = false;
        this.visualGarbageRisingLines = 0;
    }

    //--- Garbage System ---//
    /**
     * Call this when player clears lines or performs special moves
     * Returns number of garbage lines to send, and applies combo/back-to-back/cancel logic
     */
    calculateGarbage(linesCleared, clearType, tspinType, comboCount, backToBack) {
        let garbage = 0;
        // Standard clears
        if (clearType === 'normal') {
            if (linesCleared === 2) garbage = 1;
            else if (linesCleared === 3) garbage = 2;
            else if (linesCleared === 4) garbage = 4; // Tetris
        }
        // T-spin
        else if (clearType === 'tspin') {
            if (tspinType === 'mini') {
                garbage = 1;
            } else if (tspinType === 'single') {
                garbage = 2;
            } else if (tspinType === 'double') {
                garbage = 4;
            } else if (tspinType === 'triple') {
                garbage = 6;
            }
        }
        // Combo bonus: after a previous clear, if not interrupted
        if (comboCount > 1) {
            // Combo multiplier: +1 garbage for combos 2 or higher
            garbage += comboCount - 1;
        }
        // Back-to-back cancels incoming garbage
        let cancelAmount = 0;
        if (backToBack && garbage > 0 && this.garbageQueue > 0) {
            cancelAmount = Math.min(this.garbageQueue, garbage);
            this.garbageQueue -= cancelAmount;
            garbage -= cancelAmount;
            this.visualIncomingGarbage = this.garbageQueue;
            this.garbageCancelBuffer = cancelAmount;
            if (cancelAmount > 0) {
                this.garbageNotification.received = cancelAmount;
                this.garbageNotification.timer = 24;
            }
        }
        return garbage;
    }

    /**
     * Call this to send garbage lines to the opponent (in solo, visualize only)
     */
    sendGarbage(garbageLines) {
        if (garbageLines > 0) {
            this.pendingSentGarbage += garbageLines;
            this.visualGarbageBar = garbageLines;
            this.garbageNotification.sent = garbageLines;
            this.garbageNotification.timer = 24;
        }
    }

    /**
     * Queue incoming garbage lines (for multiplayer), or add immediately for solo/visual
     */
    queueIncomingGarbage(lines) {
        if (lines > 0) {
            this.garbageQueue += lines;
            this.visualIncomingGarbage = this.garbageQueue;
            this.incomingGarbageQueue.push(lines);
            this.garbageNotification.received = lines;
            this.garbageNotification.timer = 24;
        }
    }

    /**
     * Apply garbage lines from incoming queue, bottom up with random holes
     */
    applyGarbageLines() {
        if (this.garbageQueue > 0) {
            let linesToRise = Math.min(this.garbageQueue, 4); // max 4 at once for visual
            for (let i = 0; i < linesToRise; i++) {
                let hole = Math.floor(Math.random() * this.cols);
                let line = [];
                for (let col = 0; col < this.cols; col++) {
                    line.push(col === hole ? 0 : 'garbage');
                }
                this.grid.pop();
                this.grid.unshift(line);
            }
            this.garbageQueue -= linesToRise;
            this.visualIncomingGarbage = this.garbageQueue;
            this.garbageRisingEvent = true;
            this.visualGarbageRisingLines = linesToRise;
            this.garbageAnimTime = this.maxGarbageAnimTime;
            // Notification effect
        }
    }

    /**
     * Show visual bar for pending sent garbage
     */
    updateGarbageBars() {
        if (this.visualGarbageBar > 0) {
            this.visualGarbageBar--;
        }
        if (this.garbageNotification.timer > 0) {
            this.garbageNotification.timer--;
            if (this.garbageNotification.timer === 0) {
                this.garbageNotification.sent = 0;
                this.garbageNotification.received = 0;
            }
        }
    }

    /**
     * Garbage mechanics entrypoint: handle after a piece drops
     * Should be called by main game loop or scoring
     * Args: linesCleared: Number, clearType: 'normal'|'tspin', tspinType: null|'mini'|'single'|'double'|'triple', comboCount, backToBack
     */
    handleGarbage(linesCleared, clearType, tspinType, comboCount, backToBack) {
        let linesSent = this.calculateGarbage(linesCleared, clearType, tspinType, comboCount, backToBack);
        this.sendGarbage(linesSent);
        // In solo: simulate garbage received every N moves (demo)
        // In competitive: apply garbage lines from queue when possible
    }

    /**
     * Logic for rising garbage lines animation (called by renderer)
     */
    tickGarbageAnimation() {
        if (this.garbageRisingEvent) {
            if (this.garbageAnimTime > 0) {
                this.garbageAnimTime--;
            }
            if (this.garbageAnimTime === 0) {
                this.garbageRisingEvent = false;
                this.visualGarbageRisingLines = 0;
            }
        }
    }

    // --- Game logic functions (not shown: spawnPiece, move, rotate, collision, line clear, scoring, etc.) ---
    // Placeholders: update these to call handleGarbage as appropriate
    dropPiece() {
        /* ... */
        // After piece is placed & lines cleared, call:
        // this.handleGarbage(linesCleared, clearType, tspinType, comboCounter, this.backToBack)
        // then check if incoming garbage should be applied:
        // this.applyGarbageLines()
        /* ... */
    }
}

if (typeof window !== 'undefined') window.TetrisGame = TetrisGame;
if (typeof module !== 'undefined') module.exports = TetrisGame;
