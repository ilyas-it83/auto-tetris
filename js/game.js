// --- js/game.js ---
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
        // For T-spin detection
        this.lastMoveRotation = false;
        this.tSpinType = null; // null, "mini", "regular"
        this.tSpinNotification = null;
        this.tSpinNotificationTimer = 0;
        // T-spin statistics
        this.tSpinStats = {
            total: 0,
            mini: 0,
            single: 0,
            double: 0,
            triple: 0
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
        this.lastMoveRotation = false;
        this.tSpinType = null;
        this.tSpinNotification = null;
        this.tSpinNotificationTimer = 0;
        this.tSpinStats = {
            total: 0,
            mini: 0,
            single: 0,
            double: 0,
            triple: 0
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

        this.lastMoveRotation = false;
        this.tSpinType = null;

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
        const piece = this.currentPiece;
        const shape = newShape || piece.shape;
        const x = piece.x + offsetX;
        const y = piece.y + offsetY;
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
        const piece = this.currentPiece;
        const shape = piece.shape;
        // matrix transpose + reverse each row
        const rotated = shape[0].map((_, i) => shape.map(row => row[i])).reverse();
        if (!this.collision(0, 0, rotated)) {
            piece.shape = rotated;
            if (piece.type === 'T') {
                this.lastMoveRotation = true;
            } else {
                this.lastMoveRotation = false;
            }
            return true;
        } else {
            this.lastMoveRotation = false;
        }
        return false;
    }

    move(offsetX) {
        if (!this.currentPiece) return false;
        if (!this.collision(offsetX, 0)) {
            this.currentPiece.x += offsetX;
            // only a T-piece could possibly T-spin, so clear rotation marker
            this.lastMoveRotation = false;
            return true;
        }
        return false;
    }

    softDrop() {
        if (!this.currentPiece) return false;
        if (!this.collision(0, 1)) {
            this.currentPiece.y += 1;
            // only a T-piece could possibly T-spin, so clear rotation marker
            this.lastMoveRotation = false;
            return true;
        }
        return false;
    }

    hardDrop() {
        if (!this.currentPiece) return;
        while (!this.collision(0, 1)) {
            this.currentPiece.y++;
        }
        this.lockPiece();
    }

    lockPiece() {
        const piece = this.currentPiece;
        // Place blocks
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    const x = piece.x + col;
                    const y = piece.y + row;
                    if (y >= 0 && y < this.rows && x >= 0 && x < this.cols) {
                        this.grid[y][x] = piece.color;
                    }
                }
            }
        }
        // T-Spin check: must be after piece is locked
        let tSpinData = this.checkTSpin();
        let linesCleared = this.clearLines();
        // T-Spin bonus logic: score and notification
        if (tSpinData.tSpin) {
            this.tSpinStats.total++;
            if (tSpinData.mini) {
                // T-Spin Mini
                this.tSpinStats.mini++;
                if (linesCleared > 0) {
                    // T-spin mini with line clear is extremely rare
                    let pts = 100;
                    this.score += pts;
                    this.tSpinNotification = `T-SPIN MINI! +${pts}`;
                    this.tSpinNotificationTimer = 60;
                }
            } else {
                // Regular T-spin
                let pts = 0;
                if (linesCleared === 1) { pts = 800; this.tSpinStats.single++; this.tSpinNotification = 'T-SPIN SINGLE! +800';}
                else if (linesCleared === 2) { pts = 1200; this.tSpinStats.double++; this.tSpinNotification = 'T-SPIN DOUBLE! +1200';}
                else if (linesCleared === 3) { pts = 1600; this.tSpinStats.triple++; this.tSpinNotification = 'T-SPIN TRIPLE! +1600';}
                else { this.tSpinNotification = 'T-SPIN!'; }
                this.score += pts;
                if (pts) this.tSpinNotificationTimer = 120;
            }
        }
        this.spawnPiece();
    }

    clearLines() {
        let lines = 0;
        for (let row = this.rows - 1; row >= 0; ) {
            if (this.grid[row].every(cell => cell !== 0)) {
                this.grid.splice(row, 1);
                this.grid.unshift(Array(this.cols).fill(0));
                lines++;
            } else {
                row--;
            }
        }
        if (lines > 0) {
            this.lines += lines;
            this.score += [0, 100, 300, 500, 800][lines];
            this.level = Math.floor(this.lines / 10) + 1;
        }
        return lines;
    }

    // Returns {tSpin: boolean, mini: boolean}
    checkTSpin() {
        // Ref: https://tetris.wiki/T-Spin#Recognition
        // Requirements:
        // 1: Last piece placed was a T
        // 2: Last action before locking was rotation
        // 3: Piece is touching 3 of 4 corners after placement
        // 4: If last movement wall kick but not full rotation (mini)
        if (!this.currentPiece || this.currentPiece.type !== 'T' || !this.lastMoveRotation) {
            this.tSpinType = null;
            return { tSpin: false, mini: false };
        }
        // Where is the center?
        const piece = this.currentPiece;
        // The center is always at piece.x+1, piece.y+1 for T shape
        const cx = piece.x + 1;
        const cy = piece.y + 1;
        // 4 corners around center
        let corners = [
            [cx-1, cy-1], [cx+1, cy-1], [cx-1, cy+1], [cx+1, cy+1]
        ];
        let filled = 0;
        for (let i = 0; i < 4; i++) {
            let [x, y] = corners[i];
            if (x < 0 || x >= this.cols || y < 0 || y >= this.rows || this.grid[y][x]) {
                filled++;
            }
        }
        // needs 3 or 4 corners filled
        if (filled < 3) {
            this.tSpinType = null;
            return { tSpin: false, mini: false };
        }
        // Check for mini
        // For simplicity: If rotate direction was a simple spin and not a wall kick, it's a regular. If wall kick, but only one line or no line, it's mini.
        // In classic guideline: T-spin mini only possible in certain rotation cases, but we'll check for wall kicks.
        // To track this strictly, we'd need to refine rotation method, but for minimal spec:
        let isMini = false;
        // We'll treat cases with only 3 corners and no lines as T-spin mini for this implementation
        if (filled === 3) {
            isMini = true;
        }
        this.tSpinType = isMini ? "mini" : "regular";
        return { tSpin: true, mini: isMini };
    }

    update() {
        if (this.tSpinNotificationTimer > 0) {
            this.tSpinNotificationTimer--;
            if (this.tSpinNotificationTimer === 0) {
                this.tSpinNotification = null;
            }
        }
    }
}
