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
        // Garbage system fields
        this.garbageRisingEvent = false; // Animation flag
        this.garbageRisingLines = 0; // How many lines are rising
        this.garbageAnimTime = 0; // Animation timer
        this.maxGarbageAnimTime = 16; // frames
        this.incomingGarbageHistory = [];
        this.visualIncomingGarbage = 0; // for rendering
        this.comboMultiplierChart = [0, 0, 1, 2, 4]; // for 1-4 clears
        this.visualGarbageBar = 0; // outgoing
        this.garbageCancelBuffer = 0; // amount of cancelable garbage
        this.comboStreak = 0; // for combo garbage
        this.visualComboMultiplier = 0;
        this.garbageNotification = {
            sent: 0,
            received: 0,
            timer: 0
        };
        // Combo system additions
        this.comboActive = false;
        this.comboScoreTable = [0, 50, 100, 150];
        this.comboAudio = null;
        this.isMultiplayer = false;
        this.lastComboBreak = false;
        this.incomingGarbageQueue = [];
        this.outgoingGarbageQueue = [];
        this.garbageBarTimer = 0;
        this.receivedGarbage = 0;
        this.sentGarbage = 0;
        this.showGarbageBar = false;
        this.visualGarbageRisingLines = 0;
        // Visual queue for incoming garbage
        this.visualIncomingGarbage = 0;
        this.visualOutgoingGarbage = 0;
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

    // Utility: Add garbage lines from bottom
    addGarbageLines(count) {
        for (let i = 0; i < count; i++) {
            // Remove top line
            this.grid.shift();
            // Random hole
            const hole = Math.floor(Math.random() * this.cols);
            const line = [];
            for (let col = 0; col < this.cols; col++) {
                line.push(col === hole ? 0 : 'garbage');
            }
            this.grid.push(line);
        }
        this.garbageRisingEvent = true;
        this.garbageRisingLines = count;
        this.garbageAnimTime = 0;
        this.visualGarbageRisingLines = count;
        // Notification
        this.garbageNotification.received = count;
        this.garbageNotification.timer = 28;
    }

    // Visual garbage bar
    queueIncomingGarbage(lines) {
        this.visualIncomingGarbage += lines;
        this.incomingGarbageQueue.push(lines);
    }

    // Outgoing garbage bar
    queueOutgoingGarbage(lines) {
        this.visualOutgoingGarbage += lines;
        this.outgoingGarbageQueue.push(lines);
    }

    // When clears happen
    processLineClear(clearDetails) {
        // clearDetails: { lines, tspinType, comboCount, backToBack }
        // Calculate OUTGOING garbage
        let garbageToSend = 0;
        // Multi-line clears
        if (clearDetails.lines >= 2 && clearDetails.tspinType === null) {
            garbageToSend = [0, 0, 1, 2, 4][clearDetails.lines];
        }
        // T-spin bonuses
        if (clearDetails.tspinType === 'mini') {
            garbageToSend = 1;
        } else if (clearDetails.tspinType === 'single') {
            garbageToSend = 2;
        } else if (clearDetails.tspinType === 'double') {
            garbageToSend = 4;
        } else if (clearDetails.tspinType === 'triple') {
            garbageToSend = 6;
        }
        // Combo multiplier (only if combo streak)
        if (clearDetails.comboCount > 1) {
            garbageToSend += clearDetails.comboCount - 1;
        }
        // Back-to-back garbage cancel
        if (clearDetails.backToBack && this.visualIncomingGarbage > 0) {
            const cancel = Math.min(this.visualIncomingGarbage, garbageToSend);
            this.visualIncomingGarbage -= cancel;
            garbageToSend -= cancel;
            this.garbageNotification.timer = 28;
            this.garbageNotification.received = cancel;
        }
        if (garbageToSend > 0) {
            this.queueOutgoingGarbage(garbageToSend);
            this.garbageNotification.sent = garbageToSend;
            this.garbageNotification.timer = 28;
        }
        // Actual line clear, update stats
        this.lines += clearDetails.lines;
        if (clearDetails.comboCount > this.maxCombo) this.maxCombo = clearDetails.comboCount;
        // Combo logic
        this.comboCounter = clearDetails.comboCount;
    }

    // When receiving incoming garbage - for demo, apply from queue every game tick
    processIncomingGarbage() {
        if (this.visualIncomingGarbage > 0 && this.incomingGarbageQueue.length > 0) {
            let lines = this.incomingGarbageQueue.shift();
            this.addGarbageLines(lines);
            this.visualIncomingGarbage -= lines;
        }
    }

    // Call this every game tick to update garbage animations
    updateGarbageAnimation() {
        if (this.garbageRisingEvent) {
            this.garbageAnimTime++;
            if (this.garbageAnimTime >= this.maxGarbageAnimTime) {
                this.garbageRisingEvent = false;
                this.garbageAnimTime = 0;
                this.visualGarbageRisingLines = 0;
            }
        }
        if (this.garbageNotification.timer > 0) {
            this.garbageNotification.timer--;
            if (this.garbageNotification.timer === 0) {
                this.garbageNotification.sent = 0;
                this.garbageNotification.received = 0;
            }
        }
    }

    // Example game tick
    tick() {
        this.processIncomingGarbage();
        this.updateGarbageAnimation();
        // ... (piece movement, collision, etc)
    }

    // Piece locking and line clearing logic to call processLineClear with proper details!
    lockPieceAndClearLines() {
        // Assume: called when a piece lands
        // 1. Place piece
        // 2. Clear lines
        // 3. Determine clear type
        // For demo, suppose last clear info is stored
        const linesCleared = this.getLinesClearedInfo();
        let tspinType = null;
        if (linesCleared.tspin) tspinType = linesCleared.tspinType;
        let combo = this.comboCounter + 1;
        // back-to-back
        let backToBack = this.backToBack;
        // Now process garbage
        this.processLineClear({
            lines: linesCleared.lines,
            tspinType: tspinType,
            comboCount: combo,
            backToBack: backToBack
        });
        // ... other game logic
    }

    // Returns info about recent lines cleared and T-spin
    getLinesClearedInfo() {
        // Dummy implementation
        return {
            lines: 2,
            tspin: false,
            tspinType: null
        };
    }

}
