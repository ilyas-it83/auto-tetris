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
                    if (
                        newX < 0 || newX >= this.cols ||
                        newY >= this.rows ||
                        (newY >= 0 && this.grid[newY][newX])
                    ) { return true; }
                }
            }
        }
        return false;
    }
    // Basic movement logic
    move(dx) {
        if (this.collision(dx, 0)) return;
        this.currentPiece.x += dx;
    }
    down() {
        if (!this.collision(0, 1)) {
            this.currentPiece.y++;
        } else {
            this.lockPiece();
        }
    }
    hardDrop() {
        while (!this.collision(0, 1)) {
            this.currentPiece.y++;
        }
        this.lockPiece();
    }
    rotate() {
        const shape = this.currentPiece.shape;
        const N = shape.length;
        // transpose + reverse rows
        let newShape = Array(N).fill(0).map(() => Array(N).fill(0));
        for (let r = 0; r < N; r++) {
            for (let c = 0; c < N; c++) {
                newShape[c][N - 1 - r] = shape[r][c] || 0;
            }
        }
        if (!this.collision(0, 0, newShape)) {
            this.currentPiece.shape = newShape;
        }
    }

    // Helper for T-spin detect
    isTSpin() {
        // Check if last move was with T piece and rotated into tight space
        if (!this.currentPiece || this.currentPiece.type !== 'T') return false;
        const corners = [
            [this.currentPiece.x, this.currentPiece.y],
            [this.currentPiece.x + 2, this.currentPiece.y],
            [this.currentPiece.x, this.currentPiece.y + 2],
            [this.currentPiece.x + 2, this.currentPiece.y + 2]
        ];
        let occupied = 0;
        for (const [cx, cy] of corners) {
            if (
                cy < 0 ||
                cx < 0 ||
                cx >= this.cols ||
                cy >= this.rows ||
                this.grid[cy]?.[cx]
            ) {
                occupied++;
            }
        }
        // Three or four corners occupied
        return occupied >= 3;
    }

    // Garbage formula for competitive play
    static getGarbageForClear(clearInfo) {
        let { linesCleared, isTSpin, isMini, isBackToBack, combo } = clearInfo;
        let garbage = 0;
        // Base
        if (isTSpin) {
            if (isMini) {
                if (linesCleared === 1) garbage = 1; // T-spin mini single
            } else {
                if (linesCleared === 1) garbage = 2;
                else if (linesCleared === 2) garbage = 4;
                else if (linesCleared === 3) garbage = 6;
            }
        } else {
            if (linesCleared === 2) garbage = 1;
            else if (linesCleared === 3) garbage = 2;
            else if (linesCleared === 4) garbage = 4;
        }
        // Combo bonus: +1 per combo after first clear
        if (combo && combo > 1) {
            garbage += combo - 1;
        }
        // B2B bonus: add +1 if this is B2B on Tetris or T-spin
        if (isBackToBack && ((isTSpin && linesCleared > 0) || linesCleared === 4)) {
            garbage += 1;
        }
        return garbage;
    }

    calcLinesAndProcess(lockTSpinResult, linesCleared) {
        // lockTSpinResult: {isTSpin, isMini}
        // Used after piece locks
        const isTSpin = lockTSpinResult?.isTSpin;
        const isMini = lockTSpinResult?.isMini;
        // Used for last clear type
        let clearType = 'normal';
        if (isTSpin && linesCleared > 0) clearType = 'tspin';
        else if (linesCleared === 4) clearType = 'tetris';
        else if (linesCleared > 0) clearType = 'normal';

        // Combo logic: Only if previous line also cleared
        if (linesCleared > 0) {
            this.comboCounter++;
        } else {
            this.comboCounter = 0;
        }

        // Back-to-back logic
        let wasBackToBackClear = false;
        if ((isTSpin && linesCleared > 0) || linesCleared === 4) {
            wasBackToBackClear = true;
        }
        let b2bBonusUsed = false;
        if (wasBackToBackClear) {
            if (this.backToBack) {
                b2bBonusUsed = true;
            }
            this.backToBack = true;
        } else if (linesCleared > 0) {
            this.backToBack = false;
        }

        // Compute garbage (simulate sending to opponent)
        let clearInfo = {
            linesCleared,
            isTSpin: !!isTSpin,
            isMini: !!isMini,
            isBackToBack: b2bBonusUsed,
            combo: this.comboCounter > 1 ? this.comboCounter : 0,
        };
        let sendGarbage = TetrisGame.getGarbageForClear(clearInfo);
        this.pendingSentGarbage = sendGarbage;
        if (sendGarbage > 0) {
            setTimeout(() => {
                this.pendingSentGarbage = 0;
            }, 800);
        }
        // B2B cancel incoming
        if (b2bBonusUsed && this.garbageQueue > 0) {
            this.garbageQueue = Math.max(0, this.garbageQueue - sendGarbage);
        }
        // Track for visuals
        if (sendGarbage > 0) {
            this.incomingGarbageHistory.push({ from: 'out', amount: sendGarbage, ts: Date.now() });
            while (this.incomingGarbageHistory.length > 20) {
                this.incomingGarbageHistory.shift();
            }
        }
        // For visual feedback of received
garbage
        if (this.garbageRisingEvent) {
            this.garbageAnimTime--;
            if (this.garbageAnimTime <= 0) {
                this.garbageRisingEvent = false;
                this.garbageRisingLines = 0;
            }
        }
        return {
            clearType,
            sendGarbage,
            combo: this.comboCounter,
            b2b: this.backToBack,
            tSpin: isTSpin
        };
    }

    lockPiece() {
        const {shape, color, x, y, type} = this.currentPiece;
        // Place piece
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const gridY = y + row;
                    const gridX = x + col;
                    if (gridY >= 0 && gridY < this.rows && gridX >= 0 && gridX < this.cols) {
                        this.grid[gridY][gridX] = color;
                    }
                }
            }
        }
        // Detect T-spin
        const didTSpin = this.isTSpin();
        let isMini = false; // For expansion
        // Check lines
        const linesCleared = this.clearLines();
        const processRes = this.calcLinesAndProcess({isTSpin: didTSpin, isMini: isMini}, linesCleared);
        // Add received garbage lines if needed
        this.applyGarbageIfPending();
        this.spawnPiece();
    }

    clearLines() {
        let lines = [];
        for (let row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell !== 0)) {
                lines.push(row);
            }
        }
        if (lines.length > 0) {
            for (const row of lines) {
                this.grid.splice(row, 1);
                this.grid.unshift(Array(this.cols).fill(0));
            }
            this.score += lines.length * 100;
            this.lines += lines.length;
        }
        return lines.length;
    }

    applyGarbageIfPending() {
        if (this.garbageQueue > 0) {
            let linesToAdd = Math.min(this.garbageQueue, 4); // show animation for max 4 at once
            this.garbageQueue -= linesToAdd;
            this.garbageRisingLines = linesToAdd;
            this.garbageRisingEvent = true;
            this.garbageAnimTime = this.maxGarbageAnimTime;
            setTimeout(() => {
                this.addGarbageLines(linesToAdd);
                this.garbageRisingEvent = false;
                this.garbageRisingLines = 0;
            }, 260);
            this.incomingGarbageHistory.push({ from: 'in', amount: linesToAdd, ts: Date.now() });
            while (this.incomingGarbageHistory.length > 20) {
                this.incomingGarbageHistory.shift();
            }
        }
    }

    addGarbageLines(numLines) {
        for (let i = 0; i < numLines; i++) {
            // Remove top row
            this.grid.shift();
            // Make garbage line
            const garRow = Array(this.cols).fill('garbage');
            const hole = Math.floor(Math.random() * this.cols);
            garRow[hole] = 0;
            this.grid.push(garRow);
        }
    }
}
