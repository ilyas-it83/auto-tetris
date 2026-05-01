// game.js
// Export for test harness compatibility (e.g., window.TetrisGame or module.exports)
(function(global) {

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
        // Combo System
        this.comboCounter = 0; // Consecutive line clear streak: resets on no clear
        this.maxCombo = 0; // Highest combo achieved
        this.comboBreak = false; // True if combo broke last drop
        this.lastComboWas = 0; // Last combo value for feedback
        this.comboEffectTimer = 0;
        this.comboMilestone = false;
        this.comboScoreTable = [0, 50, 100, 150]; // [none, 1, 2, 3+]
        this.comboAudio = null;
        this.comboDisplayTimer = 0; // ms remaining for combo effect display
        this.comboMilestones = [2, 3, 5, 10]; // Milestones for feedback
        this.comboEffectType = '';
        // Garbage System
        this.garbageQueue = 0; // Incoming garbage lines
        this.pendingSentGarbage = 0; // Outgoing garbage (for visual notification)
        this.visualIncomingGarbage = 0; // for rendering
        this.visualOutgoingGarbage = 0;
        this.garbageRisingEvent = false; // Used for animation
        this.garbageRiseTimer = 0;
        this.garbageRiseRows = [];
        this.garbageVisualBarTimer = 0;
        this.garbageCancelTimer = 0;
        this.garbageComboMultiplier = 0;
        this.lastClearType = null; // e.g., 'tetris', 'tspin', 'normal'
        this.lastWasTSpin = false;
        this.lastWasMini = false;
        this.comboGarbage = 0; // last combo multiplier
        this.isMultiplayer = false;
        // Piece definitions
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
        let grid = [];
        for (let row = 0; row < this.rows; row++) {
            let arr = [];
            for (let col = 0; col < this.cols; col++) arr.push(0);
            grid.push(arr);
        }
        return grid;
    }

    // Place the current piece; call this when the piece lands
    placePiece() {
        let linesCleared = 0;
        // Place the blocks into the grid
        if (!this.currentPiece) return;
        for (let row = 0; row < this.currentPiece.shape.length; row++) {
            for (let col = 0; col < this.currentPiece.shape[row].length; col++) {
                if (this.currentPiece.shape[row][col]) {
                    const x = this.currentPiece.x + col;
                    const y = this.currentPiece.y + row;
                    if (y >= 0 && y < this.rows && x >= 0 && x < this.cols) {
                        this.grid[y][x] = this.currentPiece.color;
                    }
                }
            }
        }
        // Clearing lines and garbage calculation
        const clearInfo = this.checkLineClears();
        linesCleared = clearInfo.linesCleared;
        const tSpin = clearInfo.tSpin;
        const tSpinMini = clearInfo.tSpinMini;

        // Garbage system call
        let sentGarbage = 0;
        let lastSentType = null;
        if (linesCleared > 0) {
            sentGarbage = this.calculateSentGarbage(linesCleared, tSpin, tSpinMini);
            lastSentType = tSpin ? 'tspin' : (linesCleared === 4 ? 'tetris' : 'normal');
            this.lastClearType = lastSentType;
            this.lastWasTSpin = tSpin;
            this.lastWasMini = tSpinMini;
            this.handleCombo(linesCleared);
        } else {
            this.comboCounter = 0;
            this.comboBreak = true;
        }

        // Combo multiplier for garbage
        if (this.comboCounter > 1 && sentGarbage > 0) {
            this.garbageComboMultiplier = Math.min(this.comboCounter - 1, 3);
            sentGarbage += this.garbageComboMultiplier; // Combo adds extra
        } else {
            this.garbageComboMultiplier = 0;
        }
        // Cancel logic: Back-to-back (tetrises/tspins)
        if ((this.lastClearType === 'tetris' || this.lastClearType === 'tspin') && this.comboBreak === false && this.garbageQueue > 0) {
            sentGarbage = Math.max(sentGarbage - this.garbageQueue, 0);
            this.garbageQueue = Math.max(this.garbageQueue - sentGarbage, 0);
            this.garbageCancelTimer = 10;
        }
        if (sentGarbage > 0) this.visualOutgoingGarbage = sentGarbage;
        this.sendGarbageLines(sentGarbage);
        // Visual notification
        this.pendingSentGarbage = sentGarbage;

        // Garbage received: apply from queue if lines cleared < incoming
        if (this.garbageQueue > 0 && linesCleared === 0) {
            this.applyIncomingGarbage(); // Garbage rise event
        }

        // Level, score, etc
        this.lines += linesCleared;
        this.score += linesCleared * 100;
        if (tSpin) {
            this.score += (tSpinMini ? 150 : 400) * linesCleared;
        }
        if (this.lines > this.level * 10) {
            this.level++;
        }
        // Next piece
        this.spawnNextPiece();
    }

    // Check for line clears, t-spin, t-spin mini
    checkLineClears() {
        let linesCleared = 0;
        let fullRows = [];
        for (let row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell !== 0)) {
                fullRows.push(row);
            }
        }
        linesCleared = fullRows.length;
        // Remove rows from bottom to top to avoid index shift
        fullRows.reverse().forEach(r => this.grid.splice(r, 1));
        for (let i = 0; i < fullRows.length; i++) {
            this.grid.unshift(new Array(this.cols).fill(0));
        }
        // Simple T-spin detection (stub: can improve)
        let tSpin = false;
        let tSpinMini = false;
        if (this.currentPiece && this.currentPiece.type === 'T') { // minimal check
            // If T piece landed and rotated after placement
            if (this.lastWasTSpin || this.lastWasMini) {
                tSpin = this.lastWasTSpin;
                tSpinMini = this.lastWasMini;
            }
        }
        return { linesCleared, tSpin, tSpinMini };
    }

    // Calculate garbage to send (returns count)
    calculateSentGarbage(linesCleared, tSpin, tSpinMini) {
        // Formula: 1 line = 0, 2 = 1, 3 = 2, 4 = 4
        let sent = 0;
        if (!tSpin) {
            if (linesCleared === 2) sent = 1;
            else if (linesCleared === 3) sent = 2;
            else if (linesCleared === 4) sent = 4;
        }
        // T-spin bonuses
        if (tSpin) {
            if (linesCleared === 1) sent = tSpinMini ? 1 : 2;
            else if (linesCleared === 2) sent = 4;
            else if (linesCleared === 3) sent = 6;
        }
        return sent;
    }

    // Handle combo count and record
    handleCombo(linesCleared) {
        if (linesCleared > 0) {
            this.comboCounter++;
            if (this.comboCounter > this.maxCombo) this.maxCombo = this.comboCounter;
            this.comboBreak = false;
        } else {
            this.comboCounter = 0;
            this.comboBreak = true;
        }
        this.lastComboWas = this.comboCounter;
    }

    // Send garbage lines to opponent (for single-player, queue up incoming)
    sendGarbageLines(count) {
        if (count <= 0) return;
        // In multiplayer, would send to opponent
        // Here, queue up incoming (simulate opponent)
        this.garbageQueue += count;
        this.visualIncomingGarbage = this.garbageQueue;
        this.garbageVisualBarTimer = 20;
    }

    // Apply incoming garbage (rising effect)
    applyIncomingGarbage() {
        if (this.garbageQueue <= 0) return;
        const rows = [];
        for (let i = 0; i < this.garbageQueue; i++) {
            let hole = Math.floor(Math.random() * this.cols);
            let row = [];
            for (let c = 0; c < this.cols; c++) {
                row.push(c === hole ? 0 : 'garbage');
            }
            rows.push(row);
        }
        // Rise animation event
        this.garbageRiseRows = rows;
        this.garbageRisingEvent = true;
        this.garbageRiseTimer = 10;
        // Actually add after animation
        // Browser-compatible, but if not in browser, run immediately for TESTS!
        if (typeof setTimeout === 'function') {
            setTimeout(() => {
                for (let i = 0; i < rows.length; i++) {
                    // Remove top row, add garbage to bottom
                    this.grid.shift();
                    this.grid.push(rows[i]);
                }
                this.garbageQueue = 0;
                this.garbageRisingEvent = false;
            }, 450);
        } else {
            // In non-browser/test, apply immediately
            for (let i = 0; i < rows.length; i++) {
                this.grid.shift();
                this.grid.push(rows[i]);
            }
            this.garbageQueue = 0;
            this.garbageRisingEvent = false;
        }
    }

    // Next piece
    spawnNextPiece() {
        // Compatibility: do nothing in engine
        // Game loop is responsible for setting currentPiece
    }

    // Called by main.js/game loop to display garbage bar
    getPendingGarbage() {
        return this.visualIncomingGarbage || this.garbageQueue;
    }

    // Called by renderer.js to show rising animation
    isGarbageRising() {
        return this.garbageRisingEvent;
    }

    // Show outgoing garbage notification
    getSentGarbage() {
        return this.visualOutgoingGarbage || this.pendingSentGarbage;
    }

    // Cancel logic: called when back-to-back clear cancels incoming
    cancelGarbage() {
        this.garbageQueue = 0;
        this.visualIncomingGarbage = 0;
        this.garbageCancelTimer = 8;
    }

    // Compatibility: implement all original methods as needed (not shown)
}

// Export for browser & node
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TetrisGame;
}
if (typeof global !== 'undefined') {
    global.TetrisGame = TetrisGame;
}
if (typeof window !== 'undefined') {
    window.TetrisGame = TetrisGame;
}

})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
