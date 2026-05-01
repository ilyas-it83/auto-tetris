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
        this.visualIncomingGarbage = 0; // Tracks how much visual garbage is being shown
        this.comboMultiplierChart = [0, 0, 1, 2, 4]; // Combo bonus as [0,0,1,2,4] for 1-4 lines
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
    }

    getRandomPieceType() {
        // Bag randomizer for more fairness
        if (!this._bag || this._bag.length === 0) {
            this._bag = Object.keys(this.pieces).sort(() => Math.random() - 0.5);
        }
        return this._bag.pop();
    }

    spawnPiece() {
        let type = this.getRandomPieceType();
        let piece = this.pieces[type];
        let shape = piece.shape.map(row => [...row]); // Deep copy
        let color = piece.color;
        this.currentPiece = {
            type,
            shape,
            color,
            x: Math.floor(this.cols / 2) - Math.floor(shape[0].length / 2),
            y: 0
        };
        if (!this.nextPiece) {
            this.nextPiece = this.createPiece(this.getRandomPieceType());
        }
    }

    createPiece(type) {
        let piece = this.pieces[type];
        let shape = piece.shape.map(row => [...row]);
        let color = piece.color;
        return {
            type,
            shape,
            color,
            x: Math.floor(this.cols / 2) - Math.floor(shape[0].length / 2),
            y: 0
        };
    }

    collision(dx = 0, dy = 0, shape = null) {
        let piece = this.currentPiece;
        let testShape = shape || piece.shape;
        for (let row = 0; row < testShape.length; row++) {
            for (let col = 0; col < testShape[row].length; col++) {
                if (testShape[row][col]) {
                    let x = piece.x + col + dx;
                    let y = piece.y + row + dy;
                    if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) return true;
                    if (this.grid[y] && this.grid[y][x]) return true;
                }
            }
        }
        return false;
    }

    rotate() {
        let shape = this.currentPiece.shape;
        let newShape = shape[0].map((_, idx) => shape.map(row => row[idx])).reverse();
        if (!this.collision(0, 0, newShape)) {
            this.currentPiece.shape = newShape;
        }
    }

    hardDrop() {
        while (!this.collision(0, 1)) {
            this.currentPiece.y++;
        }
        this.lockPiece();
    }

    move(dx) {
        if (!this.collision(dx, 0)) {
            this.currentPiece.x += dx;
        }
    }

    tick() {
        if (this.paused || this.gameOver) return;
        if (!this.currentPiece) {
            this.spawnPiece();
            return;
        }
        if (!this.collision(0, 1)) {
            this.currentPiece.y++;
        } else {
            this.lockPiece();
        }
    }

    lockPiece() {
        let piece = this.currentPiece;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    let x = piece.x + col;
                    let y = piece.y + row;
                    if (y < 0) {
                        this.gameOver = true;
                        return;
                    }
                    this.grid[y][x] = piece.color;
                }
            }
        }
        // --- COMBO/LINE CLEARS ---
        let linesCleared = this.clearLines();
        if (linesCleared > 0) {
            // Combo logic: increment, reward, play effect
            this.comboCounter++;
            if (this.comboCounter > this.maxCombo) {
                this.maxCombo = this.comboCounter;
            }
            this.lastComboWas = this.comboCounter;
            // Scoring: Grant combo bonus
            let comboScore = 0;
            if (this.comboCounter === 1) comboScore = 50;
            else if (this.comboCounter === 2) comboScore = 100;
            else if (this.comboCounter >= 3) comboScore = 150;
            this.score += comboScore;
            this.comboEffectType = comboScore > 0 ? 'combo' : '';
            this.comboEffectTimer = 32; // frames for visual feedback
            // In multiplayer: send bonus garbage
            this.comboGarbage = Math.floor(this.comboCounter / 2);
            this.pendingSentGarbage += this.comboGarbage;
            // Play audio if milestone
            if (this.comboCounter === 2 || this.comboCounter === 3) this.comboMilestone = true;
        } else {
            // No lines cleared: break combo
            if (this.comboCounter > 0) {
                this.comboBreak = true;
                this.comboEffectType = 'break';
                this.comboEffectTimer = 32;
            }
            this.comboCounter = 0;
            this.lastComboWas = 0;
            this.comboGarbage = 0;
        }
        // Next piece
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.createPiece(this.getRandomPieceType());
    }

    clearLines() {
        let fullRows = [];
        for (let row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell !== 0)) {
                fullRows.push(row);
            }
        }
        if (fullRows.length > 0) {
            for (let idx of fullRows) {
                this.grid.splice(idx, 1);
                this.grid.unshift(Array(this.cols).fill(0));
            }
            this.lines += fullRows.length;
            this.score += fullRows.length * 100;
        }
        return fullRows.length;
    }
}
