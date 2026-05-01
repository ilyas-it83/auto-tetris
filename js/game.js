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
        this.incomingGarbageQueue = [];
        this.outgoingGarbageQueue = [];
        this.garbageBarTimer = 0;
        this.receivedGarbage = 0;
        this.sentGarbage = 0;
        this.showGarbageBar = false;
        this.visualGarbageRisingLines = 0;
    }

    createGrid() {
        return Array.from({ length: this.rows }, () => Array(this.cols).fill(0));
    }

    spawnPiece() {
        const keys = Object.keys(this.pieces);
        const type = keys[Math.floor(Math.random() * keys.length)];
        const shape = JSON.parse(JSON.stringify(this.pieces[type].shape));
        const color = this.pieces[type].color;
        this.currentPiece = {
            shape: shape,
            color: color,
            x: Math.floor(this.cols / 2) - Math.ceil(shape[0].length / 2),
            y: 0
        };
        if (this.collision()) {
            this.gameOver = true;
        }
    }

    rotate() {
        if (!this.currentPiece) return;
        const originalShape = JSON.parse(JSON.stringify(this.currentPiece.shape));
        this.currentPiece.shape = this.currentPiece.shape[0].map((_, idx) => this.currentPiece.shape.map(row => row[idx])).reverse();
        if (this.collision()) {
            this.currentPiece.shape = originalShape; // revert
        }
    }

    move(dx, dy) {
        if (!this.currentPiece) return;
        this.currentPiece.x += dx;
        this.currentPiece.y += dy;
        if (this.collision()) {
            this.currentPiece.x -= dx;
            this.currentPiece.y -= dy;
        }
    }

    collision(offsetX = 0, offsetY = 0) {
        if (!this.currentPiece) return false;
        const { shape, x, y } = this.currentPiece;
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const gridX = x + col + offsetX;
                    const gridY = y + row + offsetY;
                    if (
                        gridX < 0 ||
                        gridX >= this.cols ||
                        gridY >= this.rows ||
                        (gridY >= 0 && this.grid[gridY][gridX])
                    ) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    lockPiece() {
        const { shape, color, x, y } = this.currentPiece;
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const gridX = x + col;
                    const gridY = y + row;
                    if (gridY >= 0 && gridY < this.rows && gridX >= 0 && gridX < this.cols) {
                        this.grid[gridY][gridX] = color;
                    }
                }
            }
        }
    }

    drop() {
        if (!this.currentPiece) return;
        while (!this.collision(0, 1)) {
            this.currentPiece.y++;
        }
        this.hardDrop();
    }

    hardDrop() {
        if (!this.currentPiece) return;
        this.lockPiece();
        let linesCleared = this.clearLines();
        this.handleCombo(linesCleared);
        if (this.isMultiplayer && linesCleared > 0) {
            this.sendComboGarbage();
        }
        this.spawnPiece();
    }

    clearLines() {
        let linesCleared = 0;
        for (let row = this.rows - 1; row >= 0; row--) {
            if (this.grid[row].every(cell => cell)) {
                this.grid.splice(row, 1);
                this.grid.unshift(Array(this.cols).fill(0));
                linesCleared++;
                row++; // Stay at the same row
            }
        }
        this.lines += linesCleared;
        if (linesCleared > 0) {
            this.lastClearType = (linesCleared === 4 ? 'tetris' : 'normal');
        } else {
            this.lastClearType = null;
        }
        return linesCleared;
    }

    // --- Combo system core logic ---

    handleCombo(linesCleared) {
        // Combo increases only if linesCleared > 0. If not, break combo.
        if (linesCleared > 0) {
            this.comboCounter++;
            this.comboActive = true;
            // Max combo tracking
            if (this.comboCounter > this.maxCombo) {
                this.maxCombo = this.comboCounter;
            }
            // Visual/audio effect trigger
            this.comboMilestone = (this.comboCounter > 1);
            this.comboEffectTimer = 42;
            if (this.comboAudio) {
                try { this.comboAudio.currentTime = 0; } catch (e) {}
                this.comboAudio.play().catch(()=>{});
            }
            // Combo scoring
            let bonus = 0;
            if (this.comboCounter === 1) bonus = this.comboScoreTable[1];
            else if (this.comboCounter === 2) bonus = this.comboScoreTable[2];
            else if (this.comboCounter >= 3) bonus = this.comboScoreTable[3];
            this.score += bonus;
            this.lastComboWas = this.comboCounter;
            // Track for garbage
            this.comboGarbage = Math.floor(this.comboCounter / 2);
        } else {
            // Combo break
            this.comboActive = false;
            this.lastComboWas = 0;
            if (this.comboCounter > 1) {
                this.comboBreak = true;
                this.comboEffectTimer = 32;
                this.lastComboBreak = true;
            }
            this.comboCounter = 0;
            this.comboGarbage = 0;
        }
    }

    sendComboGarbage() {
        if (!this.isMultiplayer) return;
        if (this.comboGarbage > 0) {
            // This would interface with the multiplayer game logic
            // Outgoing garbage packet (simulate):
            this.sentGarbage += this.comboGarbage;
            // Optionally queue or signal to multiplayer engine
            this.garbageNotification.sent = this.comboGarbage;
            this.garbageNotification.timer = 24;
        }
    }

    // Call this in statistics panel update
    getMaxCombo() {
        return this.maxCombo;
    }

    // For rendering combo visually
    getCurrentCombo() {
        return this.comboCounter;
    }

    // Assign the combo sound effect externally
    setComboAudio(el) {
        this.comboAudio = el || null;
    }

    // Manual AI/multiplayer hook
    setIsMultiplayer(flag) {
        this.isMultiplayer = !!flag;
    }
}
