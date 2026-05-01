class TetrisGame {
    constructor() {
        this.cols = 10;
        this.rows = 20;
        this.blockSize = 30;
        this.grid = this.createGrid();
        this.currentPiece = null;
        this.nextPieces = [];
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.gameOver = false;
        this.paused = false;

        // Lock delay state
        this.lockDelayMs = 500;
        this.lockTimer = null;
        this.lockResets = 0;
        this.maxLockResets = 15;

        // 7-bag state
        this._bag = [];

        // Stats
        this.piecesPlaced = 0;
        this.startTime = null;
        this.lineCounts = { single: 0, double: 0, triple: 0, tetris: 0 };
        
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
        this.nextPieces = [];
        this._bag = [];
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.gameOver = false;
        this.paused = false;
        this.lockTimer = null;
        this.lockResets = 0;
        this.piecesPlaced = 0;
        this.startTime = null;
        this.lineCounts = { single: 0, double: 0, triple: 0, tetris: 0 };
    }

    // Fisher-Yates shuffle of a 7-bag, returns new shuffled array
    _fillBag() {
        const types = Object.keys(this.pieces);
        for (let i = types.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [types[i], types[j]] = [types[j], types[i]];
        }
        this._bag = types;
    }

    getRandomPiece() {
        if (this._bag.length === 0) this._fillBag();
        const type = this._bag.pop();
        const piece = this.pieces[type];
        return {
            shape: piece.shape.map(row => [...row]),
            color: piece.color,
            x: 0,
            y: 0,
            type: type
        };
    }

    // Keep nextPieces queue filled to `count` pieces
    _refillQueue(count = 3) {
        while (this.nextPieces.length < count) {
            this.nextPieces.push(this.getRandomPiece());
        }
    }

    spawnPiece() {
        this._refillQueue(3);
        this.currentPiece = this.nextPieces.shift();
        this._refillQueue(3);

        this.currentPiece.x = Math.floor(this.cols / 2) - Math.floor(this.currentPiece.shape[0].length / 2);
        this.currentPiece.y = 0;
        this.lockResets = 0;
        this.lockTimer = null;

        if (this.collision()) {
            this.gameOver = true;
        }
    }

    // Legacy accessor for backward compatibility
    get nextPiece() {
        return this.nextPieces[0] || null;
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
            return true;
        }
        return false;
    }

    move(dx, dy) {
        if (!this.collision(dx, dy)) {
            this.currentPiece.x += dx;
            this.currentPiece.y += dy;
            return true;
        }
        return false;
    }

    softDrop() {
        if (this.move(0, 1)) {
            this.score += 1;
            return true;
        }
        return false;
    }

    hardDrop() {
        let cells = 0;
        while (this.move(0, 1)) { cells++; }
        this.score += cells * 2;
        this.lock();
    }

    isGrounded() {
        return this.currentPiece && this.collision(0, 1);
    }

    lock() {
        for (let row = 0; row < this.currentPiece.shape.length; row++) {
            for (let col = 0; col < this.currentPiece.shape[row].length; col++) {
                if (this.currentPiece.shape[row][col]) {
                    const x = this.currentPiece.x + col;
                    const y = this.currentPiece.y + row;
                    if (y >= 0) {
                        this.grid[y][x] = this.currentPiece.color;
                    }
                }
            }
        }
        this.piecesPlaced++;
        this.lockTimer = null;
        this.lockResets = 0;
        this.clearLines();
        this.spawnPiece();
    }

    clearLines() {
        let linesCleared = 0;
        
        for (let row = this.rows - 1; row >= 0; row--) {
            if (this.grid[row].every(cell => cell !== 0)) {
                this.grid.splice(row, 1);
                this.grid.unshift(Array(this.cols).fill(0));
                linesCleared++;
                row++;
            }
        }
        
        if (linesCleared > 0) {
            this.lines += linesCleared;
            const points = [0, 100, 300, 500, 800];
            this.score += points[Math.min(linesCleared, 4)] * this.level;
            this.level = Math.floor(this.lines / 10) + 1;
            if (linesCleared === 1) this.lineCounts.single++;
            else if (linesCleared === 2) this.lineCounts.double++;
            else if (linesCleared === 3) this.lineCounts.triple++;
            else if (linesCleared >= 4) this.lineCounts.tetris++;
        }
    }

    update() {
        if (this.gameOver || this.paused) return false;
        
        if (!this.startTime) this.startTime = Date.now();

        if (!this.currentPiece) {
            this.spawnPiece();
        }
        
        if (!this.move(0, 1)) {
            this.lock();
        }
        
        return !this.gameOver;
    }

    getPPM() {
        if (!this.startTime || this.piecesPlaced === 0) return 0;
        const mins = (Date.now() - this.startTime) / 60000;
        return Math.round(this.piecesPlaced / mins);
    }

    getEfficiency() {
        const total = this.lineCounts.single + this.lineCounts.double * 2 +
                      this.lineCounts.triple * 3 + this.lineCounts.tetris * 4;
        if (total === 0) return 0;
        return Math.round((this.lineCounts.tetris * 4 / total) * 100);
    }
}
