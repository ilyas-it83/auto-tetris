class TetrisGame {
    constructor() {
        this.cols = 10;
        this.rows = 20;
        this.blockSize = 30;
        this.grid = this.createGrid();
        this.currentPiece = null;
        this.nextPiece = null;
        this.heldPiece = null;
        this.canHold = true;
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
    }

    createGrid() {
        return Array(this.rows).fill(null).map(() => Array(this.cols).fill(0));
    }

    reset() {
        this.grid = this.createGrid();
        this.currentPiece = null;
        this.nextPiece = null;
        this.heldPiece = null;
        this.canHold = true;
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.gameOver = false;
        this.paused = false;
    }

    spawnPiece() {
        if (!this.nextPiece) {
            this.nextPiece = this.getRandomPiece();
        }
        
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.getRandomPiece();
        
        this.currentPiece.x = Math.floor(this.cols / 2) - Math.floor(this.currentPiece.shape[0].length / 2);
        this.currentPiece.y = 0;
        this.canHold = true;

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

    hardDrop() {
        while (!this.collision(0, 1)) {
            this.currentPiece.y++;
        }
        this.lockPiece();
    }

    move(dir) {
        if (!this.collision(dir, 0)) {
            this.currentPiece.x += dir;
        }
    }

    stepDown() {
        if (!this.collision(0, 1)) {
            this.currentPiece.y++;
        } else {
            this.lockPiece();
        }
    }

    lockPiece() {
        const piece = this.currentPiece;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    const x = piece.x + col;
                    const y = piece.y + row;
                    if (y >= 0 && x >= 0 && x < this.cols && y < this.rows) {
                        this.grid[y][x] = piece.color;
                    }
                }
            }
        }
        this.clearLines();
        this.spawnPiece();
    }

    clearLines() {
        let linesCleared = 0;
        for (let row = this.rows - 1; row >= 0; ) {
            if (this.grid[row].every(v => v)) {
                this.grid.splice(row, 1);
                this.grid.unshift(Array(this.cols).fill(0));
                linesCleared++;
            } else {
                row--;
            }
        }
        if (linesCleared > 0) {
            this.lines += linesCleared;
            this.score += [0, 40, 100, 300, 1200][linesCleared] * this.level;
            this.level = Math.floor(this.lines / 10) + 1;
        }
    }
    
    holdPiece() {
        if (!this.canHold || !this.currentPiece || this.gameOver) {
            return;
        }
        const temp = this.heldPiece;
        this.heldPiece = {
            shape: this.currentPiece.shape.map(row => [...row]),
            color: this.currentPiece.color,
            type: this.currentPiece.type
        };
        if (temp) {
            this.currentPiece = {
                shape: temp.shape.map(row => [...row]),
                color: temp.color,
                x: Math.floor(this.cols / 2) - Math.floor(temp.shape[0].length / 2),
                y: 0,
                type: temp.type
            };
        } else {
            this.currentPiece = this.nextPiece;
            this.nextPiece = this.getRandomPiece();
            this.currentPiece.x = Math.floor(this.cols / 2) - Math.floor(this.currentPiece.shape[0].length / 2);
            this.currentPiece.y = 0;
        }
        this.canHold = false;
        if (this.collision()) {
            this.gameOver = true;
        }
    }
}
