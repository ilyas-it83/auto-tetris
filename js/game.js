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
        this.pendingSentGarbage = 0; // For visual notification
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
    }

    spawnPiece() {
        if (!this.nextPiece) {
            this.nextPiece = this.getRandomPiece();
        }
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.getRandomPiece();
        this.currentPiece.x = Math.floor(this.cols / 2) - Math.floor(this.currentPiece.shape[0].length / 2);
        this.currentPiece.y = 0;
        if (this.collision()) {
            this.gameOver = true;
        }
    }

    getRandomPiece() {
        const types = Object.keys(this.pieces);
        const type = types[Math.floor(Math.random() * types.length)];
        const piece = this.pieces[type];
        return {
            shape: piece.shape.map(row => [...row]),
            color: piece.color,
            x: 0,
            y: 0
        };
    }

    // ... other collision, move, rotate, drop piece methods ...

    // Core: After placing a piece, clear lines and update combo/scoring
    placePiece() {
        // Place currentPiece into grid
        for (let row = 0; row < this.currentPiece.shape.length; row++) {
            for (let col = 0; col < this.currentPiece.shape[row].length; col++) {
                if (this.currentPiece.shape[row][col]) {
                    let gx = this.currentPiece.x + col;
                    let gy = this.currentPiece.y + row;
                    if (gx >= 0 && gx < this.cols && gy >= 0 && gy < this.rows) {
                        this.grid[gy][gx] = this.currentPiece.color;
                    }
                }
            }
        }
        // Check line cleares
        let clearedLines = this.clearLines();
        this.updateCombo(clearedLines);
        this.spawnPiece();
    }

    updateCombo(clearedLines) {
        if (clearedLines > 0) {
            // Combo continues
            this.comboCounter++;
            if (this.comboCounter > this.maxCombo) {
                this.maxCombo = this.comboCounter;
            }
            // Score bonuses
            if (this.comboCounter === 1) {
                this.score += 50;
                this.lastComboWas = 1;
                this.comboEffectType = 'combo1';
            } else if (this.comboCounter === 2) {
                this.score += 100;
                this.lastComboWas = 2;
                this.comboEffectType = 'combo2';
            } else if (this.comboCounter >= 3) {
                this.score += 150;
                this.lastComboWas = 3;
                this.comboEffectType = 'combo3';
            } else {
                this.lastComboWas = 0;
                this.comboEffectType = '';
            }
            // Combo milestone visual/audio feedback
            this.comboMilestone = this.comboCounter === 2 || this.comboCounter >= 3;
            this.comboBreak = false;
            this.comboEffectTimer = 32; // ~0.5s
            // Multiplayer: bonus garbage
            let toSendGarbage = Math.floor(this.comboCounter / 2);
            this.pendingSentGarbage = toSendGarbage;
            this.comboGarbage = toSendGarbage;
        } else {
            // Combo breaks
            if (this.comboCounter > 0) {
                this.comboBreak = true;
                this.comboEffectType = 'break';
                this.comboEffectTimer = 24;
            }
            this.comboCounter = 0;
            this.pendingSentGarbage = 0;
            this.comboMilestone = false;
            this.comboGarbage = 0;
        }
    }

    // Example line clear detection (simple, can be extended for spins etc)
    clearLines() {
        let cleared = 0;
        for (let row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell !== 0)) {
                this.grid.splice(row, 1);
                this.grid.unshift(Array(this.cols).fill(0));
                cleared++;
            }
        }
        this.lines += cleared;
        return cleared;
    }

    // ... Other methods for move, rotate, collision...

    collision(dx = 0, dy = 0) {
        if (!this.currentPiece) return false;
        const piece = this.currentPiece;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    const x = piece.x + col + dx;
                    const y = piece.y + row + dy;
                    if (x < 0 || x >= this.cols || y >= this.rows) return true;
                    if (y >= 0 && this.grid[y][x]) return true;
                }
            }
        }
        return false;
    }

    rotate() {
        if (!this.currentPiece) return;
        const piece = this.currentPiece;
        const oldShape = piece.shape.map(row => [...row]);
        let newShape = [];
        for (let col = 0; col < oldShape[0].length; col++) {
            let newRow = [];
            for (let row = oldShape.length - 1; row >= 0; row--) {
                newRow.push(oldShape[row][col]);
            }
            newShape.push(newRow);
        }
        piece.shape = newShape;
        if (this.collision()) {
            piece.shape = oldShape;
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

    drop() {
        if (!this.currentPiece) return;
        while (!this.collision(0, 1)) {
            this.currentPiece.y++;
        }
        this.placePiece();
    }

    hardDrop() {
        this.drop();
    }
}
