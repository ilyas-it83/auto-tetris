/*
 * 7-Bag Tetris Randomizer System implementation for TetrisGame (Vanilla JS)
 * Replaces getRandomPiece() with bag randomizer supporting preview & drought prevention
 */
class TetrisBag {
    constructor(pieces) {
        this.pieces = Object.keys(pieces);
        this.bag = [];
        this.history = [];
        this.droughtCounter = {};
        this.reloadBag();
    }

    reloadBag() {
        // Fill a bag with all 7 pieces and shuffle with Fisher-Yates
        this.bag = this.pieces.slice();
        for (let i = this.bag.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
        }
        // Drought enforcement: place any drought piece at earliest position if gap would exceed 12
        // Find last occurrence of each piece in history
        const lastIndices = {};
        for (let i = this.history.length - 1; i >= 0; i--) {
            if (lastIndices[this.history[i]] === undefined) {
                lastIndices[this.history[i]] = i;
                if (Object.keys(lastIndices).length === this.pieces.length)
                    break;
            }
        }
        // For each type, check how long ago drawn
        let toSwap = -1;
        for (let i = 0; i < this.bag.length; i++) {
            const t = this.bag[i];
            let last = lastIndices.hasOwnProperty(t) ? lastIndices[t] : -1000;
            let gap = (this.history.length - last);
            // This piece will come after i draws
            if ((gap + i) > 12) {
                toSwap = i;
                break;
            }
        }
        if (toSwap > 0) {
            // Place the problematic piece at the start (soonest draw)
            [this.bag[0], this.bag[toSwap]] = [this.bag[toSwap], this.bag[0]];
        }
    }

    nextType() {
        // 7-Bag ensures never more than 12 between repeats for any type.
        // However, if a piece is drawn at the end of one bag, and again at the end of the next bag, the gap could be 13, which is not allowed. Enforcement above in reloadBag.
        if (this.bag.length === 0) {
            this.reloadBag();
        }
        const type = this.bag.shift();
        this.history.push(type);
        // Remove earliest history if longer than needed
        if (this.history.length > 100) {
            // Maintain a reasonable history length (not strictly necessary for drought enforcement, but helps memory)
            this.history.shift();
        }
        this.updateDrought(type);
        return type;
    }

    updateDrought(gotten) {
        for (let t of this.pieces) {
            if (!this.droughtCounter.hasOwnProperty(t)) {
                this.droughtCounter[t] = 0;
            }
            this.droughtCounter[t]++;
        }
        this.droughtCounter[gotten] = 0;
    }

    // Preview system: guarantee next n types always available
    preview(n) {
        while (this.bag.length < n) {
            this.reloadBag();
        }
        return this.bag.slice(0, n);
    }
}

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
        // Bag system
        this.bag = new TetrisBag(this.pieces);
        this.previewQueue = [];
        this.previewCount = 1; // You can increase for multi-preview support (not used in classic renderer)
        this._refillPreviewIfNeeded();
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
        // Bag reset and preview queue
        this.bag = new TetrisBag(this.pieces);
        this.previewQueue = [];
        this._refillPreviewIfNeeded();
    }

    spawnPiece() {
        // Use previewQueue to manage current/next piece
        this._refillPreviewIfNeeded();
        if (!this.nextPiece) {
            this.nextPiece = this._makePiece(this.previewQueue.shift());
            this._refillPreviewIfNeeded();
        }
        this.currentPiece = this.nextPiece;
        this.nextPiece = this._makePiece(this.previewQueue.shift());
        this._refillPreviewIfNeeded();
        this.currentPiece.x = Math.floor(this.cols / 2) - Math.floor(this.currentPiece.shape[0].length / 2);
        this.currentPiece.y = 0;
        if (this.collision()) {
            this.gameOver = true;
        }
    }

    _makePiece(type) {
        const piece = this.pieces[type];
        return {
            shape: piece.shape.map(row => [...row]),
            color: piece.color,
            x: 0,
            y: 0,
            type: type
        };
    }

    _refillPreviewIfNeeded() {
        while (this.previewQueue.length < this.previewCount) {
            this.previewQueue.push(this.bag.nextType());
        }
    }

    // The old getRandomPiece is not referenced anymore
    // collision, rotate, ... // (Existing methods unchanged)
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

    // ... Rest of the TetrisGame methods remain unchanged ...
    // (not provided for brevity, but assumed present and compatible)
}
