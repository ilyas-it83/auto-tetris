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
        if (!this.remainingBag || this.remainingBag.length === 0) {
            this.remainingBag = Object.keys(this.pieces)
                .sort(() => 0.5 - Math.random());
        }
        return this.remainingBag.pop();
    }

    getRandomPiece() {
        const type = this.getRandomPieceType();
        const piece = JSON.parse(JSON.stringify(this.pieces[type]));
        piece.type = type;
        piece.x = Math.floor(this.cols / 2) - Math.floor(piece.shape[0].length / 2);
        piece.y = 0;
        piece.rotation = 0;
        return piece;
    }

    spawnPiece() {
        if (!this.nextPiece) {
            this.nextPiece = this.getRandomPiece();
        }
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.getRandomPiece();
        this.currentPiece.x = Math.floor(this.cols / 2) - Math.floor(this.currentPiece.shape[0].length / 2);
        this.currentPiece.y = 0;
        // If collision on spawn, it's game over
        if (this.collision()) {
            this.gameOver = true;
        }
    }

    collision(offsetX = 0, offsetY = 0, testShape = null) {
        if (!this.currentPiece) return false;
        let { shape, x, y } = this.currentPiece;
        if (testShape) shape = testShape;
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (!shape[row][col]) continue;
                let newX = x + col + offsetX;
                let newY = y + row + offsetY;
                if (
                    newX < 0 ||
                    newX >= this.cols ||
                    newY < 0 ||
                    newY >= this.rows ||
                    this.grid[newY] && this.grid[newY][newX]
                ) {
                    return true;
                }
            }
        }
        return false;
    }

    rotate() {
        const shape = this.currentPiece.shape;
        const rotated = shape[0].map((_, idx) => shape.map(row => row[idx])).reverse();
        // Wall kick logic: try left/right
        if (!this.collision(0, 0, rotated)) {
            this.currentPiece.shape = rotated;
            return true;
        } else if (!this.collision(-1, 0, rotated)) {
            this.currentPiece.x -= 1;
            this.currentPiece.shape = rotated;
            return true;
        } else if (!this.collision(1, 0, rotated)) {
            this.currentPiece.x += 1;
            this.currentPiece.shape = rotated;
            return true;
        }
        return false;
    }

    hardDrop() {
        while (!this.collision(0, 1)) {
            this.currentPiece.y++;
        }
        this.lockPiece();
    }

    softDrop() {
        if (!this.collision(0, 1)) {
            this.currentPiece.y++;
        } else {
            this.lockPiece();
        }
    }

    move(dx) {
        if (!this.collision(dx, 0)) {
            this.currentPiece.x += dx;
        }
    }

    isTSpin(lastMoveRotate = false) {
        // Simplified T-spin detection
        if (!this.currentPiece || this.currentPiece.type !== 'T') return false;
        // Must have just rotated for a possible T-spin
        if (!lastMoveRotate) return false;
        // Count corners
        let corners = 0;
        let px = this.currentPiece.x;
        let py = this.currentPiece.y;
        const testShape = this.currentPiece.shape;
        // Check 4 corners of 3x3 around the T piece center
        [
            [px, py],
            [px + 2, py],
            [px, py + 2],
            [px + 2, py + 2],
        ].forEach(pos => {
            const [cx, cy] = pos;
            if (cy < 0 || cy >= this.rows || cx < 0 || cx >= this.cols || this.grid[cy][cx]) {
                corners++;
            }
        });
        // T-spin is generally detected if 3+ corners are occupied
        return corners >= 3;
    }

    lockPiece(extraInfo = {}) {
        if (!this.currentPiece) return;
        const shape = this.currentPiece.shape;
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const gridX = this.currentPiece.x + col;
                    const gridY = this.currentPiece.y + row;
                    if (
                        gridY >= 0 &&
                        gridY < this.rows &&
                        gridX >= 0 &&
                        gridX < this.cols
                    ) {
                        this.grid[gridY][gridX] = this.currentPiece.color;
                    }
                }
            }
        }
        // Detect line clears, T-spins, combos, send/receive garbage, etc
        const clearResult = this.checkLineClear(extraInfo);
        this.spawnPiece();
        return clearResult;
    }

    checkLineClear(extraInfo = {}) {
        // Returns info: { linesCleared, isTSpin, isMini, combo, backToBack, sendGarbage, receiveGarbage, tSpinType }
        // See Competitive rules for all effects
        let linesCleared = [];
        for (let row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell && cell !== 'garbage')) {
                linesCleared.push(row);
            }
        }
        let tSpinType = null;
        let isTSpin = false, isMini = false;
        // For improved detection, pass extraInfo { rotated: boolean, softDrop: boolean }
        if (this.currentPiece.type === 'T' && extraInfo.rotated) {
            isTSpin = this.isTSpin(true);
            // For now, no T-spin Mini detection in standard mode
        }
        // Handle combo
        if (linesCleared.length > 0) {
            this.comboCounter++;
            if (this.comboCounter > this.maxCombo) this.maxCombo = this.comboCounter;
            this.comboBreak = false;
        } else {
            this.comboBreak = this.comboCounter > 0;
            this.comboCounter = 0;
        }
        let backToBackAwarded = false;
        let clearType = null;
        if (isTSpin) {
            clearType = 'tspin_' + linesCleared.length;
            tSpinType = ['Mini', 'Single', 'Double', 'Triple'][linesCleared.length] || 'Mini';
            backToBackAwarded = linesCleared.length > 0; // B2B for any T-spin line clear
        } else if (linesCleared.length === 4) {
            clearType = 'tetris';
            backToBackAwarded = true;
        } else if (linesCleared.length >= 2) {
            clearType = 'multi';
        } else if (linesCleared.length === 1) {
            clearType = 'single';
        }
        // Handle back-to-back
        if (backToBackAwarded) {
            if (this.backToBack) {
                // Remain in B2B state
            } else {
                this.backToBack = true;
            }
        } else if (linesCleared.length > 0) {
            if (this.backToBack) {
                this.backToBack = false;
            }
        }
        // Scoring (not detailed here)
        // Remove cleared lines, add empty lines on top
        for (let i = 0; i < linesCleared.length; i++) {
            this.grid.splice(linesCleared[i], 1);
            this.grid.unshift(Array(this.cols).fill(0));
        }
        // SEND GARBAGE CALCULATION
        let sendGarbage = 0;
        if (linesCleared.length === 2) sendGarbage = 1;
        if (linesCleared.length === 3) sendGarbage = 2;
        if (linesCleared.length === 4) sendGarbage = 4;
        if (isTSpin) {
            if (linesCleared.length === 0) sendGarbage = 1; // Mini
            if (linesCleared.length === 1) sendGarbage = 2; // Single
            if (linesCleared.length === 2) sendGarbage = 4; // Double
            if (linesCleared.length === 3) sendGarbage = 6; // Triple
        }
        // Combo multiplier: +1 garbage per combo beyond first clear
        let comboMult = Math.max(0, this.comboCounter - 1);
        let comboGarbage = comboMult > 0 && linesCleared.length > 0 ? comboMult : 0;
        sendGarbage += comboGarbage;
        this.comboGarbage = comboGarbage;
        // B2B bonus: send 1 extra if Tetris or T-spin, not every time (optional)
        if (this.backToBack && backToBackAwarded && linesCleared.length > 0) {
            sendGarbage++;
        }
        // Visual effect for garbage outgoing
        this.pendingSentGarbage = sendGarbage;
        // CANCEL INCOMING GARBAGE if lines cleared, else receive queued
        let cancelledGarbage = 0;
        let receiveGarbage = 0;
        if (linesCleared.length > 0) {
            // Cancel as much incoming as possible
            cancelledGarbage = Math.min(this.garbageQueue, linesCleared.length);
            this.garbageQueue -= cancelledGarbage;
            if (this.garbageQueue < 0) this.garbageQueue = 0;
        }
        // If garbage left after cancelling, receive the rest
        if (this.garbageQueue > 0 && linesCleared.length > 0) {
            receiveGarbage = this.garbageQueue;
            this.garbageQueue = 0;
            // Trigger garbage rise animation
            this.triggerGarbageRising(receiveGarbage);
        } else if (this.garbageQueue > 0 && linesCleared.length === 0) {
            // No clear, garbage rises
            receiveGarbage = this.garbageQueue;
            this.garbageQueue = 0;
            this.triggerGarbageRising(receiveGarbage);
        }
        this.lastClearType = clearType;
        // For UI: log incoming garbage
        if (receiveGarbage) {
            this.incomingGarbageHistory.push({ amount: receiveGarbage, at: Date.now() });
            this.visualIncomingGarbage = Math.max(this.visualIncomingGarbage, receiveGarbage);
        }
        // Check game over after garbage rises next tick
        return {
            linesCleared: linesCleared.length,
            isTSpin,
            isMini,
            combo: this.comboCounter,
            backToBack: this.backToBack,
            sendGarbage,
            receiveGarbage,
            clearType: this.lastClearType,
            tSpinType,
            comboGarbage
        };
    }

    triggerGarbageRising(lines) {
        if (lines <= 0) return;
        this.garbageRisingEvent = true;
        this.garbageRisingLines = lines;
        this.garbageAnimTime = this.maxGarbageAnimTime;
    }

    applyGarbage(lines) {
        // Shift grid up, insert garbage lines at bottom with random hole
        for (let i = 0; i < lines; i++) {
            this.grid.shift(); // remove top
            // Build garbage row
            let garbageRow = Array(this.cols).fill('garbage');
            let hole = Math.floor(Math.random() * this.cols);
            garbageRow[hole] = 0;
            this.grid.push(garbageRow);
        }
    }

    update() {
        // Handle rising animation
        if (this.garbageRisingEvent) {
            if (this.garbageAnimTime <= 0) {
                // Animation over, add garbage
                this.applyGarbage(this.garbageRisingLines);
                this.garbageRisingEvent = false;
                this.garbageAnimTime = 0;
                this.garbageRisingLines = 0;
                // After garbage is applied, check for game over
                if (this.grid[0].some(cell => cell && cell !== 'garbage')) {
                    this.gameOver = true;
                }
            } else {
                this.garbageAnimTime--;
            }
        }
        // Tick down pending sent garbage visual
        if (this.pendingSentGarbage > 0) {
            this.pendingSentGarbage--;
        }
        // Visual incoming bar decay
        if (this.visualIncomingGarbage > 0 && !this.garbageRisingEvent) {
            this.visualIncomingGarbage--;
        }
    }
}
