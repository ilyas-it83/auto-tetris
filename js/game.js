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
        this.comboMilestone = false;
        this.comboBreak = false;
        this.comboEffectTimer = 0;
        this.lastComboWas = 0;
        this.comboEffectType = '';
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
        this.comboStreak = 0;
        this.visualComboMultiplier = 0;
        this.garbageCancelBuffer = 0;
        this.visualGarbageBar = 0;
        this.garbageNotification = { sent: 0, received: 0, timer: 0 };
        this.comboActive = false;
        this.lastComboBreak = false;
        if (typeof document !== 'undefined' && document.getElementById('combo')) {
            document.getElementById('combo').textContent = '0';
        }
        if (typeof document !== 'undefined' && document.getElementById('max-combo')) {
            document.getElementById('max-combo').textContent = 'Max Combo: 0';
        }
    }

    // Given number of lines cleared, apply combo logic
    handleComboSystem(lineCleared) {
        // Combo system main logic
        if (lineCleared > 0) {
            this.comboCounter += 1;
            this.comboActive = true;
            this.lastComboBreak = false;
            if (this.comboCounter > this.maxCombo) {
                this.maxCombo = this.comboCounter;
            }
            // Scoring
            let bonus = 0;
            if (this.comboCounter === 1) bonus = this.comboScoreTable[1];
            else if (this.comboCounter === 2) bonus = this.comboScoreTable[2];
            else if (this.comboCounter >= 3) bonus = this.comboScoreTable[3];
            this.score += bonus;
            this.lastComboWas = this.comboCounter;
            this.comboEffectType = 'combo';
            this.comboEffectTimer = 32; // ~0.5s at 60fps
            // Play sound
            if (typeof window !== "undefined" && typeof document !== "undefined") {
                let audioEl = document.getElementById('combo-sound');
                if (audioEl) {
                    try {
                        audioEl.currentTime = 0;
                        audioEl.play();
                    } catch(e){}
                }
            }
            // Multiplayer: send garbage for combo
            if (this.isMultiplayer) {
                const comboGarbage = Math.floor(this.comboCounter / 2);
                if (comboGarbage > 0) {
                    this.sendComboGarbage(comboGarbage);
                }
            }
        } else {
            // Placed piece with NO line clear (combo break)
            if (this.comboActive && this.comboCounter > 0) {
                this.comboActive = false;
                this.lastComboBreak = true;
                this.comboEffectType = 'break';
                this.comboEffectTimer = 24; // break effect duration
            }
            this.comboCounter = 0;
        }
        // Update DOM combo counter
        if (typeof document !== 'undefined' && document.getElementById('combo')) {
            document.getElementById('combo').textContent = this.comboCounter > 0 ? String(this.comboCounter) : '0';
        }
        // Update DOM max combo in stats
        if (typeof document !== 'undefined' && document.getElementById('max-combo')) {
            document.getElementById('max-combo').textContent = `Max Combo: ${this.maxCombo}`;
        }
    }

    // Example placement logic, usually called after locking a piece
    placePiece() {
        // This would include moving the current piece into the grid, clearing lines, etc.
        // ...
        // After actual placement, get line clears
        let linesCleared = this.clearLines();
        // Combo system logic hooked here:
        this.handleComboSystem(linesCleared);
        // ... rest of placement logic
    }

    // Dummy/typical clearLines method, returns number cleared
    clearLines() {
        let linesCleared = 0;
        for (let row = this.rows - 1; row >= 0; row--) {
            if (this.grid[row].every(cell => cell !== 0)) {
                this.grid.splice(row, 1);
                this.grid.unshift(new Array(this.cols).fill(0));
                linesCleared++;
                row++; // Check same row again after removal
            }
        }
        this.lines += linesCleared;
        return linesCleared;
    }

    // (Multiplayer) send combo-induced garbage lines to opponent(s)
    sendComboGarbage(amount) {
        // Extend this logic appropriately with multiplayer handling
        this.pendingSentGarbage += amount;
        this.visualGarbageBar += amount;
        this.garbageNotification.sent += amount;
        this.garbageNotification.timer = 36;
        // Would send via server in real mode
    }
}

if (typeof window !== 'undefined') {
    window.TetrisGame = TetrisGame;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        TetrisGame
    };
}
