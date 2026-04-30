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

        this.lockDelay = {
            enabled: false,
            timer: 0,
            maxDelay: 500,
            resets: 0,
            maxResets: 15,
            lastGrounded: false,
            countdown: 0, // ms left
            hardStall: false
        };

        this.pieces = {
            I: { shape: [[1, 1, 1, 1]], color: '#00ffff' },
            O: { shape: [[1, 1], [1, 1]], color: '#ffff00' },
            T: { shape: [[0, 1, 0], [1, 1, 1]], color: '#ff00ff' },
            S: { shape: [[0, 1, 1], [1, 1, 0]], color: '#00ff00' },
            Z: { shape: [[1, 1, 0], [0, 1, 1]], color: '#ff0000' },
            J: { shape: [[1, 0, 0], [1, 1, 1]], color: '#0000ff' },
            L: { shape: [[0, 0, 1], [1, 1, 1]], color: '#ffa500' }
        };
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
        this.lockDelay = {
            enabled: false,
            timer: 0,
            maxDelay: 500,
            resets: 0,
            maxResets: 15,
            lastGrounded: false,
            countdown: 0,
            hardStall: false
        };
    }

    spawnPiece() {
        if (!this.nextPiece) {
            this.nextPiece = this.getRandomPiece();
        }

        this.currentPiece = this.nextPiece;
        this.nextPiece = this.getRandomPiece();

        this.currentPiece.x = Math.floor(this.cols / 2) - Math.floor(this.currentPiece.shape[0].length / 2);
        this.currentPiece.y = 0;

        // Reset lock delay state on new piece
        this.lockDelay.enabled = false;
        this.lockDelay.timer = 0;
        this.lockDelay.resets = 0;
        this.lockDelay.countdown = 0;
        this.lockDelay.lastGrounded = false;
        this.lockDelay.hardStall = false;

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
            y: 0,
            type: type
        };
    }

    collision(offsetX = 0, offsetY = 0, newShape = null) {
        if (!this.currentPiece) return false;
        const shape = newShape || this.currentPiece.shape;
        const x = this.currentPiece.x + offsetX;
        const y = this.currentPiece.y + offsetY;

        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const newX = x + col;
                    const newY = y + row;
                    if (newX < 0 || newX >= this.cols || newY >= this.rows) {
                        return true;
                    }
                    if (newY >= 0 && this.grid[newY][newX]) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    rotate() {
        if (!this.currentPiece) return false;
        const shape = this.currentPiece.shape;
        // Transpose + reverseRows (clockwise rotation)
        const rotated = shape[0].map((_, i) => shape.map(row => row[i])).reverse();
        if (!this.collision(0, 0, rotated)) {
            this.currentPiece.shape = rotated;
            this._lockDelayReset();
            return true;
        }
        // Wall kicks
        for (let dx of [-1, 1, -2, 2]) {
            if (!this.collision(dx, 0, rotated)) {
                this.currentPiece.x += dx;
                this.currentPiece.shape = rotated;
                this._lockDelayReset();
                return true;
            }
        }
        return false;
    }

    move(dx, dy) {
        if (!this.currentPiece) return false;
        if (!this.collision(dx, dy)) {
            this.currentPiece.x += dx;
            this.currentPiece.y += dy;
            this._lockDelayReset();
            return true;
        }
        return false;
    }

    softDrop() {
        if (this.currentPiece && !this.collision(0, 1)) {
            this.currentPiece.y += 1;
            this._lockDelayReset();
            return true;
        }
        return false;
    }

    hardDrop() {
        if (!this.currentPiece) return;
        while (!this.collision(0, 1)) {
            this.currentPiece.y += 1;
        }
        this.lockPiece();
    }

    _lockDelayReset() {
        // Only reset if lockDelay is enabled (piece is grounded)
        if (this.lockDelay.enabled && this.lockDelay.resets < this.lockDelay.maxResets) {
            this.lockDelay.timer = 0;
            this.lockDelay.countdown = this.lockDelay.maxDelay;
            this.lockDelay.resets++;
        }
    }

    updateLockDelay(dt) {
        // Main lock delay handler
        if (!this.currentPiece) return;
        // Is piece grounded now?
        const grounded = this.collision(0, 1);
        // If grounded, manage lock delay state
        if (grounded) {
            if (!this.lockDelay.enabled) {
                this.lockDelay.enabled = true;
                this.lockDelay.timer = 0;
                this.lockDelay.countdown = this.lockDelay.maxDelay;
                this.lockDelay.resets = 0;
                this.lockDelay.hardStall = false;
            }
            if (!this.lockDelay.hardStall) {
                this.lockDelay.timer += dt;
                this.lockDelay.countdown = Math.max(this.lockDelay.maxDelay - this.lockDelay.timer, 0);
                if (this.lockDelay.timer >= this.lockDelay.maxDelay) {
                    this.lockPiece();
                    this.lockDelay.enabled = false;
                    this.lockDelay.timer = 0;
                    this.lockDelay.countdown = 0;
                    this.lockDelay.resets = 0;
                    this.lockDelay.hardStall = false;
                }
            }
        } else {
            // Not grounded: reset lock delay state
            this.lockDelay.enabled = false;
            this.lockDelay.timer = 0;
            this.lockDelay.countdown = 0;
            this.lockDelay.resets = 0;
            this.lockDelay.hardStall = false;
        }
        // If resets hit the max resets, force-piece-lock
        if (this.lockDelay.enabled && this.lockDelay.resets >= this.lockDelay.maxResets) {
            this.lockDelay.hardStall = true;
            this.lockDelay.countdown = 0;
            this.lockDelay.timer = this.lockDelay.maxDelay;
            this.lockPiece();
            this.lockDelay.enabled = false;
        }
    }

    lockPiece() {
        if (!this.currentPiece) return;
        const shape = this.currentPiece.shape;
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const x = this.currentPiece.x + col;
                    const y = this.currentPiece.y + row;
                    if (y >= 0 && y < this.rows && x >= 0 && x < this.cols) {
                        this.grid[y][x] = this.currentPiece.color;
                    }
                }
            }
        }
        // Clear lines
        const newGrid = this.grid.filter(row => row.some(cell => !cell) || row.every(cell => cell === 0));
        const cleared = this.grid.length - newGrid.length;
        this.lines += cleared;
        this.score += cleared * 100;
        while (newGrid.length < this.rows) {
            newGrid.unshift(Array(this.cols).fill(0));
        }
        this.grid = newGrid;
        // Next piece
        this.spawnPiece();
    }
    // Official Tetris guideline: Prevent infinite floor kicks. (Handled by hard cap: lockDelay.maxResets)
}
