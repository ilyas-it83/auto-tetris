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
        // Multiplayer & garbage logic (unchanged)
        this.isMultiplayer = false;
        this.visualIncomingGarbage = 0; // for rendering
        this.visualOutgoingGarbage = 0;
        // ... (other unchanged fields) ...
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

        // Check for and clear lines
        linesCleared = this.clearLines();

        // Combo system update
        this.updateCombo(linesCleared);

        // scoring (regular line clear, e.g. 100 x n for clears, already handled elsewhere if any)
        // ...

        // Prepare next piece, check for game over etc.
        // ...
    }

    // Modified to notify combo system
    clearLines() {
        let linesToClear = [];
        for (let row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell !== 0 && cell !== 'garbage')) { // Don't count garbage-only rows
                linesToClear.push(row);
            }
        }
        // Remove lines from bottom up (correct indices)
        linesToClear.sort((a, b) => b - a);
        for (let idx of linesToClear) {
            this.grid.splice(idx, 1);
            let newRow = [];
            for (let c = 0; c < this.cols; c++) newRow.push(0);
            this.grid.unshift(newRow);
        }
        if (linesToClear.length > 0) this.lines += linesToClear.length;
        return linesToClear.length; // Return number of lines cleared
    }

    // === Combo System ===
    updateCombo(linesCleared) {
        if (linesCleared > 0) {
            // Combo logic: increment comboCounter only after a previous combo or line clear
            this.comboCounter = (this.comboCounter === 0) ? 1 : this.comboCounter + 1;
            // Track max
            if (this.comboCounter > this.maxCombo) this.maxCombo = this.comboCounter;
            this.comboBreak = false;
            this.lastComboWas = this.comboCounter;
            this.comboEffectType = '';

            // Score bonus
            let bonusPoints = 0;
            if (this.comboCounter === 1) {
                bonusPoints = 50;
            } else if (this.comboCounter === 2) {
                bonusPoints = 100;
            } else if (this.comboCounter >= 3) {
                bonusPoints = 150;
            }
            // Only reward if combo >0
            if (bonusPoints > 0) {
                this.score += bonusPoints;
                this.triggerComboFeedback(bonusPoints);
            }

            // Multiplayer garbage (send bonus garbage)
            if (this.isMultiplayer) {
                let toSend = Math.floor(this.comboCounter / 2); // 1 garbage per 2 combos
                if (toSend > 0) this.sendComboGarbage(toSend);
            }
        } else {
            // Break combo
            if (this.comboCounter > 0) {
                this.comboBreak = true;
                this.comboEffectType = 'break';
            }
            this.comboCounter = 0;
            // No visual if miss, except combo break
        }
    }

    triggerComboFeedback(bonus) {
        // Show visual and play sound
        this.comboDisplayTimer = 800; // ms
        let t = '';
        if (this.lastComboWas >= 10) {
            t = '\uD83D\uDD25 x' + this.lastComboWas + ' COMBO!';
        } else if (this.lastComboWas >= 5) {
            t = '\uD83D\uDCA5 x' + this.lastComboWas + ' COMBO!';
        } else if (this.lastComboWas >= 3) {
            t = 'x' + this.lastComboWas + ' COMBO!';
        } else if (this.lastComboWas === 2) {
            t = 'Double Combo!';
        } else if (this.lastComboWas === 1) {
            t = 'Combo!';
        }
        this.comboEffectType = t;
        // Audio feedback
        if (typeof document !== 'undefined') {
            this.comboAudio = this.comboAudio || document.getElementById('combo-sound');
            if (this.comboAudio) {
                this.comboAudio.currentTime = 0;
                this.comboAudio.volume = Math.min(1, 0.3 + (this.lastComboWas * 0.05));
                this.comboAudio.play();
            }
        }
    }

    sendComboGarbage(lines) {
        // Simplified: queue up garbage to send in multiplayer
        this.pendingSentGarbage += lines;
        this.outgoingGarbageQueue = this.outgoingGarbageQueue || [];
        this.outgoingGarbageQueue.push({ amount: lines, type: 'combo', timer: 60 }); // timer for visual
    }

    // === UI/Stats Helper Methods ===
    getCombo() {
        return this.comboCounter;
    }
    getMaxCombo() {
        return this.maxCombo;
    }
    getComboEffectType() {
        return this.comboEffectType;
    }
    getComboDisplayTimer() {
        return this.comboDisplayTimer;
    }
    breakCombo() {
        this.comboCounter = 0;
    }
    // Call every frame to decrement combo display effect
    updateComboTimer(dt) {
        // Expect dt in ms
        if (this.comboDisplayTimer && this.comboDisplayTimer > 0) {
            this.comboDisplayTimer -= dt;
            if (this.comboDisplayTimer < 0) {
                this.comboDisplayTimer = 0;
                this.comboEffectType = '';
            }
        }
    }
}
