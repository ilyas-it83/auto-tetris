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
        this.pendingSentGarbage = 0; // Outgoing garbage (for visual notification)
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
        this.visualIncomingGarbage = 0; // for rendering
        this.comboMultiplierChart = [0, 0, 1, 2, 4]; // [0, 0, 1, 2, 4] for 1-4 clears
        // Garbage system extensions
        this.visualGarbageBar = 0; // outgoing
        this.garbageCancelBuffer = 0; // amount of cancelable garbage
        this.comboStreak = 0; // for combo garbage
        this.visualComboMultiplier = 0;
        this.garbageNotification = {
            sent: 0, // for outgoing notification
            received: 0, // for incoming notification
            timer: 0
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
        this.visualGarbageBar = 0;
        this.garbageCancelBuffer = 0;
        this.comboStreak = 0;
        this.visualComboMultiplier = 0;
        this.garbageNotification = {
            sent: 0,
            received: 0,
            timer: 0
        };
    }

    getRandomPieceType() {
        if (!this.bag || this.bag.length === 0) {
            this.bag = Object.keys(this.pieces).concat(Object.keys(this.pieces));
            for (let i = this.bag.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
            }
        }
        return this.bag.pop();
    }

    spawnPiece() {
        if (this.nextPiece == null) {
            this.currentPiece = this.createPiece(this.getRandomPieceType());
            this.nextPiece = this.createPiece(this.getRandomPieceType());
        } else {
            this.currentPiece = this.nextPiece;
            this.nextPiece = this.createPiece(this.getRandomPieceType());
        }
        this.currentPiece.x = Math.floor(this.cols / 2) - Math.floor(this.currentPiece.shape[0].length / 2);
        this.currentPiece.y = 0;
        if (this.collision()) {
            this.gameOver = true;
        }
    }

    createPiece(type) {
        const piece = {};
        piece.type = type;
        piece.shape = this.pieces[type].shape.map(row => row.slice());
        piece.color = this.pieces[type].color;
        piece.x = 0;
        piece.y = 0;
        return piece;
    }

    rotate(direction = 1) {
        const shape = this.currentPiece.shape;
        const N = shape.length;
        let rotated = [];
        for (let y = 0; y < N; y++) {
            rotated[y] = [];
            for (let x = 0; x < N; x++) {
                rotated[y][x] = direction > 0 ? shape[N - x - 1]?.[y] || 0 : shape[x]?.[N - y - 1] || 0;
            }
        }
        const oldShape = this.currentPiece.shape;
        this.currentPiece.shape = rotated;
        if (this.collision()) {
            this.currentPiece.shape = oldShape;
            return false;
        }
        return true;
    }

    collision(dx = 0, dy = 0) {
        const piece = this.currentPiece;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    let newX = piece.x + col + dx;
                    let newY = piece.y + row + dy;
                    if (newX < 0 || newX >= this.cols || newY < 0 || newY >= this.rows)
                        return true;
                    if (this.grid[newY][newX])
                        return true;
                }
            }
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
            return true;
        } else {
            this.lockPiece();
            return false;
        }
    }

    move(dx) {
        if (!this.collision(dx, 0)) {
            this.currentPiece.x += dx;
        }
    }

    lockPiece() {
        let piece = this.currentPiece;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    let x = piece.x + col;
                    let y = piece.y + row;
                    if (y < 0 || y >= this.rows || x < 0 || x >= this.cols) continue;
                    this.grid[y][x] = piece.color;
                }
            }
        }
        // Handle line clears and update scoring, garbage, etc.
        this.handleLineCompletion();
        this.spawnPiece();
    }

    // Determines line clear type, triggers scoring & garbage logic
    handleLineCompletion() {
        let fullRows = [];
        for (let row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell && cell !== 'garbage')) {
                fullRows.push(row);
            }
        }
        let numCleared = fullRows.length;
        let tSpin = this.detectTSpin();
        let mini = tSpin && this.isMiniTSpin();

        let garbageSent = 0;
        let clearType = null;
        // Determine clear type
        if (numCleared >= 1 && tSpin) {
            clearType = 'tspin';
        } else if (numCleared === 4) {
            clearType = 'tetris';
        } else if (numCleared > 0) {
            clearType = 'normal';
        } else {
            clearType = null;
        }

        // Combo Handling
        if (numCleared > 0) {
            this.comboCounter++;
            this.comboStreak++;
            if (this.comboCounter > this.maxCombo) {
                this.maxCombo = this.comboCounter;
            }
        } else {
            this.comboCounter = 0;
            this.comboStreak = 0;
        }

        // Back-to-back check (used for garbage cancel)
        let currentIsB2B = (
            (clearType === 'tetris' || (clearType === 'tspin')) && numCleared >= 2
        ) || (
            tSpin && numCleared >= 1
        );

        if (currentIsB2B && this.backToBack) {
            this.backToBack = true;
        } else if (currentIsB2B) {
            this.backToBack = true;
        } else {
            this.backToBack = false;
        }

        // Apply scoring (not shown here: maintain original style)
        // ...
        this.lastClearType = clearType;
        this.lastWasTSpin = tSpin;
        this.lastWasMini = mini;
        // Compute garbage sent (formula per requirements)
        if (numCleared > 0) {
            garbageSent += this.garbageAmount(numCleared, tSpin, mini);
            // Combo multiplier
            if (this.comboStreak > 1) {
                garbageSent += this.comboGarbageAmount(this.comboStreak - 1);
            }
            // Back-to-back cancel: allow (simulate only, as this is 1P, but support)
            if (this.backToBack && (clearType === 'tetris' || (tSpin && numCleared >= 1))) {
                // Cancel incoming with sent
                let cancel = Math.min(this.garbageQueue, garbageSent);
                this.garbageQueue -= cancel;
                garbageSent -= cancel;
            }

            // Send garbage
            if (garbageSent > 0) {
                this.pendingSentGarbage += garbageSent;
                this.visualGarbageBar += garbageSent;
                this.garbageNotification.sent += garbageSent;
                this.garbageNotification.timer = 32;
            }
        }

        // Remove full lines
        for (let i = 0; i < numCleared; i++) {
            this.grid.splice(fullRows[i] - i, 1);
            this.grid.unshift(new Array(this.cols).fill(0));
        }
    }

    // Returns number of garbage lines sent for given clear
    garbageAmount(lineCleared, tSpin, mini) {
        // line formula: 1->0, 2->1, 3->2, 4->4
        // tspin: mini 1, single 2, double 4, triple 6
        if (tSpin) {
            if (mini) return 1;
            if (lineCleared === 1) return 2;
            if (lineCleared === 2) return 4;
            if (lineCleared === 3) return 6;
        } else {
            if (lineCleared === 2) return 1;
            if (lineCleared === 3) return 2;
            if (lineCleared === 4) return 4;
        }
        return 0;
    }

    // Returns combo bonus garbage
    comboGarbageAmount(combo) {
        if (combo <= 0) return 0;
        if (combo === 1) return 1;
        if (combo === 2) return 1;
        if (combo === 3) return 2;
        if (combo >= 4) return 4;
        return 0;
    }

    // T-Spin detection (stub, should use more logic)
    detectTSpin() {
        // Simple check: if piece is T and last move was rotation and it's surrounded on 3/4 corners
        if (!this.currentPiece) return false;
        if (this.currentPiece.type !== 'T') return false;

        // This very basic check works for most auto-play. Improvements welcome!
        let corners = 0;
        const px = this.currentPiece.x;
        const py = this.currentPiece.y;
        const cornersPos = [
            [px, py],
            [px + 2, py],
            [px, py + 2],
            [px + 2, py + 2]
        ];
        for (const [cx, cy] of cornersPos) {
            if (
                cy < 0 || cy >= this.rows || cx < 0 || cx >= this.cols ||
                (this.grid[cy][cx] && this.grid[cy][cx] !== 0)
            ) {
                corners++;
            }
        }
        if (corners >= 3) return true;
        return false;
    }

    // Mini T-spin pattern stub
    isMiniTSpin() {
        // This is a stub for demo: T-piece, only clears 1 line.
        return this.lastWasTSpin && this.lastClearType === 'tspin' && this.comboStreak <= 1;
    }

    // Handle garbage receiving: called in game loop or on incoming
    processIncomingGarbage() {
        if (this.garbageQueue > 0 && !this.garbageRisingEvent) {
            const lines = Math.min(this.garbageQueue, 1);
            this.garbageQueue -= lines;
            this.garbageRisingLines = lines;
            this.garbageRisingEvent = true;
            this.garbageAnimTime = 0;
            this.visualIncomingGarbage = Math.max(this.garbageQueue, 0);
            this.garbageNotification.received += lines;
            this.garbageNotification.timer = 32;
        }
    }

    // Called after garbage rising animation
    addGarbageLines(lines = 1) {
        for (let l = 0; l < lines; l++) {
            // Remove top row
            this.grid.shift();
            // Create random garbage row with 1 empty cell
            let row = new Array(this.cols).fill('garbage');
            let hole = Math.floor(Math.random() * this.cols);
            row[hole] = 0;
            this.grid.push(row);
        }
    }

    // Called in main game update/render loop
    updateGarbageEffects() {
        if (this.garbageRisingEvent) {
            // Animate rising animation
            this.garbageAnimTime++;
            if (this.garbageAnimTime >= this.maxGarbageAnimTime) {
                this.addGarbageLines(this.garbageRisingLines);
                this.garbageRisingEvent = false;
                this.garbageRisingLines = 0;
                this.garbageAnimTime = 0;
            }
        }
        // Visual outgoing bar decay
        if (this.visualGarbageBar > 0) {
            this.visualGarbageBar -= 0.08;
            if (this.visualGarbageBar < 0) this.visualGarbageBar = 0;
        }
        // Visual notification timer
        if (this.garbageNotification.timer > 0) {
            this.garbageNotification.timer--;
        } else {
            this.garbageNotification.sent = 0;
            this.garbageNotification.received = 0;
        }
    }

    receiveGarbage(lines) {
        // Add lines to the incoming garbage queue
        this.garbageQueue += lines;
        this.visualIncomingGarbage = this.garbageQueue;
        this.garbageNotification.received += lines;
        this.garbageNotification.timer = 32;
    }

    sendGarbage(lines) {
        // For demo: instantly shows as pending outgoing
        this.pendingSentGarbage += lines;
        this.visualGarbageBar += lines;
        this.garbageNotification.sent += lines;
        this.garbageNotification.timer = 32;
    }
}
