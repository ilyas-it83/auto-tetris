class TetrisGame {
    constructor(settings = {}) {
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
        this.comboCounter = 0; // Tracks ongoing combo
        this.maxCombo = 0;    // Tracks max combo
        this.comboDisplayTime = 0; // ms left for combo feedback
        this.comboWasDisplayed = false;
        this.comboMilestone = false;
        this.comboAudioPending = false;
        this.comboVisualEffect = 0; // For animation
        this.comboLastClear = false;
        this.comboBonusThisDrop = 0; // How many lines in current drop
        this.garbageQueue = 0;
        this.pendingSentGarbage = 0;
        this.lastClearType = null;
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
        this.isMultiplayer = settings.multiplayer || false;
        // For multiplayer garbage messages
        this.garbageToSend = 0;
        this.lastComboVisualMilestone = 0;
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
        this.comboDisplayTime = 0;
        this.comboWasDisplayed = false;
        this.comboMilestone = false;
        this.comboAudioPending = false;
        this.comboVisualEffect = 0;
        this.comboLastClear = false;
        this.comboBonusThisDrop = 0;
        this.garbageQueue = 0;
        this.pendingSentGarbage = 0;
        this.lastClearType = null;
        this.lastWasTSpin = false;
        this.lastWasMini = false;
        this.garbageToSend = 0;
        this.lastComboVisualMilestone = 0;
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
        // Combo status gets set/broken after this piece is locked and line clear handled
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
                        newX < 0 ||
                        newX >= this.cols ||
                        newY >= this.rows ||
                        (newY >= 0 && this.grid[newY][newX])
                    ) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    rotate() {
        const newShape = this.rotateMatrix(this.currentPiece.shape);
        if (!this.collision(0, 0, newShape)) {
            this.currentPiece.shape = newShape;
        }
    }

    rotateMatrix(matrix) {
        // Clockwise rotation
        return matrix[0].map((_, i) => matrix.map(row => row[i]).reverse());
    }

    softDrop() {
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

    lockPiece() {
        // Place current piece in grid
        const p = this.currentPiece;
        for (let row = 0; row < p.shape.length; row++) {
            for (let col = 0; col < p.shape[row].length; col++) {
                if (p.shape[row][col]) {
                    const gridX = p.x + col;
                    const gridY = p.y + row;
                    if (gridY >= 0) {
                        this.grid[gridY][gridX] = p.color;
                    } else {
                        this.gameOver = true;
                    }
                }
            }
        }
        // Handle clearing, scoring, combo
        const linesCleared = this.clearLines();
        if (linesCleared > 0) {
            this.updateCombo(linesCleared);
        } else {
            this.breakCombo();
        }
        // Advance to next piece
        this.spawnPiece();
    }

    clearLines() {
        let linesCleared = 0;
        for (let row = this.rows - 1; row >= 0; ) {
            if (this.grid[row].every(cell => cell !== 0)) {
                this.grid.splice(row, 1);
                this.grid.unshift(Array(this.cols).fill(0));
                linesCleared++;
            } else {
                row--;
            }
        }
        if (linesCleared > 0) {
            this.lines += linesCleared;
            this.score += linesCleared * 100;
            this.lastClearType = 'normal';
        }
        return linesCleared;
    }

    updateCombo(linesCleared) {
        // Accepts only if at least one line is cleared
        this.comboCounter++;
        if (this.comboCounter > this.maxCombo) this.maxCombo = this.comboCounter;
        this.comboBonusThisDrop = linesCleared;
        this.comboLastClear = true;
        this.comboWasDisplayed = true;
        this.comboDisplayTime = 60; // frames for feedback
        this.comboMilestone = this.comboCounter > 1; // Visual/audio cues for combo >= 2
        // Bonus scoring
        let bonus = 0;
        if (this.comboCounter === 1) {
            bonus = 50;
        } else if (this.comboCounter === 2) {
            bonus = 100;
        } else if (this.comboCounter >= 3) {
            bonus = 150;
        }
        this.score += bonus;
        this.comboBonus = bonus;
        // Multiplayer: combo garbage (1 per 2 combo count)
        if (this.isMultiplayer) {
            const garbage = Math.floor(this.comboCounter / 2);
            this.garbageToSend = garbage > 0 ? garbage : 0;
        }
        // Visual/Audio milestone for combos >= 2 or at 3+
        this.comboAudioPending = (this.comboCounter === 2 || this.comboCounter === 3) ? true : false;
        if (this.comboCounter > this.lastComboVisualMilestone && this.comboCounter >= 2) {
            this.comboVisualEffect = 1;
            this.lastComboVisualMilestone = this.comboCounter;
        } else {
            this.comboVisualEffect = 0;
        }
    }

    breakCombo() {
        // Break combo when piece placed without line clear
        if (this.comboCounter > 0) {
            this.comboDisplayTime = 30; // Feedback that combo ended
        }
        this.comboCounter = 0;
        this.comboLastClear = false;
        this.comboBonusThisDrop = 0;
        this.garbageToSend = 0;
    }

    // For stats screen
    getMaxCombo() {
        return this.maxCombo || 0;
    }

    getCombo() {
        return this.comboCounter;
    }
}
