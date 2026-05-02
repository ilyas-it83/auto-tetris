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
        this.backToBack = false;
        this.garbageQueue = 0; // Incoming garbage
        this.pendingSentGarbage = 0; // For visual notification
        this.lastClearType = null; // e.g., 'tetris', 'tspin', 'normal'
        this.lastWasTSpin = false;
        this.lastWasMini = false;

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
        this.comboCounter = 0;
        this.backToBack = false;
        this.garbageQueue = 0;
        this.pendingSentGarbage = 0;
        this.lastClearType = null;
        this.lastWasTSpin = false;
        this.lastWasMini = false;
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

    drop() {
        while (!this.collision(0, 1)) {
            this.currentPiece.y += 1;
        }
        this.lockPiece();
    }

    lockPiece() {
        // Merge into grid
        for (let row = 0; row < this.currentPiece.shape.length; row++) {
            for (let col = 0; col < this.currentPiece.shape[row].length; col++) {
                if (this.currentPiece.shape[row][col]) {
                    const gridX = this.currentPiece.x + col;
                    const gridY = this.currentPiece.y + row;
                    if (gridY >= 0 && gridY < this.rows && gridX >= 0 && gridX < this.cols) {
                        this.grid[gridY][gridX] = this.currentPiece.color;
                    }
                }
            }
        }
        // Line clear + garbage logic
        const clearResult = this.checkClear();
        this.applyGarbageLogic(clearResult);
        this.spawnPiece();
    }

    checkClear() {
        // Returns object: {linesCleared, tSpin, mini, combo, backToBack, clearType}
        let linesCleared = 0;
        let clearRows = [];
        for (let row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell !== 0)) {
                clearRows.push(row);
            }
        }
        linesCleared = clearRows.length;
        if (linesCleared > 0) {
            // Remove and add empty rows
            clearRows.reverse().forEach(row => {
                this.grid.splice(row, 1);
            });
            for (let i = 0; i < linesCleared; i++) {
                this.grid.unshift(Array(this.cols).fill(0));
            }
            this.lines += linesCleared;
            this.score += linesCleared * 100;
            this.level = 1 + Math.floor(this.lines / 10);
        }

        // Combo
        if (linesCleared > 0) {
            this.comboCounter++;
        } else {
            this.comboCounter = 0;
        }

        // T-spin detection (simple, no super precise detection)
        let tSpin = false;
        let mini = false;
        if (this.currentPiece.type === 'T') {
            // If last move was rotation and piece is surrounded on 3 sides, consider as T-spin
            const corners = [
                [this.currentPiece.x, this.currentPiece.y],
                [this.currentPiece.x + 2, this.currentPiece.y],
                [this.currentPiece.x, this.currentPiece.y + 2],
                [this.currentPiece.x + 2, this.currentPiece.y + 2]
            ];
            let blocked = 0;
            for (const [cx, cy] of corners) {
                if (cy >= 0 && cy < this.rows && cx >= 0 && cx < this.cols) {
                    if (this.grid[cy][cx]) {
                        blocked++;
                    }
                } else {
                    blocked++;
                }
            }
            if (blocked >= 3 && linesCleared > 0) {
                tSpin = true;
                mini = linesCleared === 1 && blocked === 3;
            }
        }

        // Back-to-back
        let btb = false;
        let clearType = 'normal';
        if ((linesCleared === 4) || tSpin) {
            btb = this.backToBack;
            this.backToBack = true;
            clearType = linesCleared === 4 ? 'tetris' : 'tspin';
        } else if (linesCleared > 0) {
            this.backToBack = false;
        }
        this.lastClearType = clearType;
        this.lastWasTSpin = tSpin;
        this.lastWasMini = mini;
        return {
            linesCleared,
            tSpin,
            mini,
            combo: this.comboCounter,
            backToBack: btb,
            clearType
        };
    }

    applyGarbageLogic(clearResult) {
        // Calculate garbage to send
        let garbage = 0;
        // T-spin bonuses
        if (clearResult.tSpin) {
            if (clearResult.mini) {
                garbage = 1; // Mini = 1
            } else {
                if (clearResult.linesCleared === 1) garbage = 2; // Single = 2
                else if (clearResult.linesCleared === 2) garbage = 4; // Double = 4
                else if (clearResult.linesCleared === 3) garbage = 6; // Triple = 6
            }
        } else {
            const formula = [0, 0, 1, 2, 4];
            garbage = formula[clearResult.linesCleared] || 0;
        }
        // Combo bonus
        if (clearResult.combo > 1 && clearResult.linesCleared > 0) {
            garbage += clearResult.combo - 1; // Each combo step gives +1
        }
        // Back-to-back cancellation
        if (clearResult.backToBack && garbage > 0) {
            garbage = Math.max(0, garbage - 1);
        }
        // Send and visually notify
        if (garbage > 0) {
            this.pendingSentGarbage = garbage;
            setTimeout(() => {
                this.pendingSentGarbage = 0;
            }, 1200);
        }
        // Add incoming garbage if queued
        if (this.garbageQueue > 0 && clearResult.linesCleared === 0) {
            this.addGarbageLines(this.garbageQueue);
            this.garbageQueue = 0;
        } else if (this.garbageQueue > 0 && clearResult.linesCleared > 0) {
            // Cancel some incoming garbage with line clear
            let cancel = Math.min(this.garbageQueue, clearResult.linesCleared);
            this.garbageQueue -= cancel;
            if (this.garbageQueue > 0) {
                this.addGarbageLines(this.garbageQueue);
                this.garbageQueue = 0;
            }
        }
    }

    addGarbageLines(count) {
        for (let i = 0; i < count; i++) {
            // Remove top row (to simulate rising)
            this.grid.shift();
            // Generate garbage row with random hole
            let hole = Math.floor(Math.random() * this.cols);
            let garbageRow = [];
            for (let col = 0; col < this.cols; col++) {
                garbageRow.push(col === hole ? 0 : '#c80000');
            }
            this.grid.push(garbageRow);
        }
        // Animation event for renderer
        this.garbageRisingEvent = true;
        setTimeout(() => {
            this.garbageRisingEvent = false;
        }, 700);
        // If piece overlaps/blocked, game over
        if (this.currentPiece && this.collision()) {
            this.gameOver = true;
        }
    }
}
