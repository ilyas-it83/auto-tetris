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

        this.pieces = {
            I: { shape: [[1, 1, 1, 1]], color: '#00ffff' },
            O: { shape: [[1, 1], [1, 1]], color: '#ffff00' },
            T: { shape: [[0, 1, 0], [1, 1, 1]], color: '#ff00ff' },
            S: { shape: [[0, 1, 1], [1, 1, 0]], color: '#00ff00' },
            Z: { shape: [[1, 1, 0], [0, 1, 1]], color: '#ff0000' },
            J: { shape: [[1, 0, 0], [1, 1, 1]], color: '#0000ff' },
            L: { shape: [[0, 0, 1], [1, 1, 1]], color: '#ffa500' }
        };

        this.garbageQueue = 0;
        this.garbageAnimation = { active: false, remaining: 0 };
        this.garbagePendingSend = 0;
        this.combo = -1;
        this.lastClearType = null;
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
        this.garbageQueue = 0;
        this.garbageAnimation = { active: false, remaining: 0 };
        this.garbagePendingSend = 0;
        this.combo = -1;
        this.lastClearType = null;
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
            y: 0,
            type: type
        };
    }

    collision(offsetX = 0, offsetY = 0, newShape = null) {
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
        const rotated = this.currentPiece.shape[0].map((_, i) =>
            this.currentPiece.shape.map(row => row[i]).reverse()
        );
        if (!this.collision(0, 0, rotated)) {
            this.currentPiece.shape = rotated;
        }
    }

    move(dx, dy) {
        if (!this.collision(dx, dy)) {
            this.currentPiece.x += dx;
            this.currentPiece.y += dy;
        }
    }

    hardDrop() {
        while (!this.collision(0, 1)) {
            this.currentPiece.y++;
        }
        this.lockPiece();
    }

    lockPiece() {
        const piece = this.currentPiece;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    const gridX = piece.x + col;
                    const gridY = piece.y + row;
                    if (gridY >= 0 && gridX >= 0 && gridX < this.cols && gridY < this.rows) {
                        this.grid[gridY][gridX] = piece.color;
                    }
                }
            }
        }
        this.handleClearsAndGarbage();
        this.spawnPiece();
    }

    handleClearsAndGarbage() {
        // Detect clears
        let clearedLines = [];
        for (let row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell !== 0)) {
                clearedLines.push(row);
            }
        }
        let linesCleared = clearedLines.length;

        // Remove lines
        if (linesCleared > 0) {
            this.score += linesCleared * 100;
            this.lines += linesCleared;
            this.level = Math.floor(this.lines / 10) + 1;

            // Remove lines from grid (from bottom up; must sort descending to avoid index shift!)
            clearedLines.sort((a, b) => b - a);
            for (let row of clearedLines) {
                this.grid.splice(row, 1);
            }
            while (this.grid.length < this.rows) {
                this.grid.unshift(Array(this.cols).fill(0));
            }

            // Garbage calculation
            let garbageSend = 0;
            let clearType = null;
            let tSpin = this.detectTSpin();
            if (tSpin) {
                // T-spin bonuses
                if (tSpin === 'mini') garbageSend = 1;
                else if (tSpin === 'single') garbageSend = 2;
                else if (tSpin === 'double') garbageSend = 4;
                else if (tSpin === 'triple') garbageSend = 6;
                clearType = 'tspin';
            } else {
                // Standard line clears
                if (linesCleared === 2) garbageSend = 1;
                else if (linesCleared === 3) garbageSend = 2;
                else if (linesCleared === 4) garbageSend = 4;
                clearType = linesCleared === 4 ? 'tetris' : linesCleared >= 2 ? 'multi' : 'single';
            }

            // Combo logic: combo starts at -1 and increases by 1 for each consecutive clear
            this.combo = this.combo + 1;
            // Combo bonus adds up to +3 lines, but only for consecutive clears (combo at least 1)
            if (this.combo > 0 && garbageSend > 0) {
                garbageSend += Math.min(3, this.combo);
            }
            // Back-to-back cancels: if last was tetris or tspin, and now another tetris/tspin, cancel 1 incoming garbage
            if ((this.lastClearType === 'tetris' || this.lastClearType === 'tspin') 
                  && (clearType === 'tetris' || clearType === 'tspin')) {
                if (this.garbageQueue > 0) {
                    this.garbageQueue = Math.max(0, this.garbageQueue - 1);
                }
            }
            this.lastClearType = clearType;
            this.garbagePendingSend = garbageSend;
        } else {
            this.combo = -1;
        }

        if (this.garbageQueue > 0 && linesCleared === 0) {
            this.addGarbageLines(this.garbageQueue);
            this.garbageAnimation.active = true;
            this.garbageAnimation.remaining = this.garbageQueue;
            this.garbageQueue = 0;
        }
    }

    detectTSpin() {
        // Simple stub (AI doesn't currently perform T-spins)
        if (this.currentPiece && this.currentPiece.type === 'T') {
            // For demonstration, simulate a random T-Spin
            // Normally you'd use rotation/position/corner check!
            // We'll skip for simplicity as AI does not perform T-spins in current code.
            return null;
        }
        return null;
    }

    addGarbageLines(count) {
        for (let i = 0; i < count; i++) {
            // Random hole index
            const hole = Math.floor(Math.random() * this.cols);
            const garbageRow = [];
            for (let col = 0; col < this.cols; col++) {
                garbageRow.push(col === hole ? 0 : '#ff4444'); // red garbage color
            }
            this.grid.shift(); // remove top row
            this.grid.push(garbageRow); // add garbage at bottom
        }
    }

    sendGarbage() {
        const garbageToSend = this.garbagePendingSend;
        this.garbagePendingSend = 0;
        return garbageToSend;
    }

    receiveGarbage(amount) {
        this.garbageQueue += amount;
    }
}
