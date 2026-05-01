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
        var grid = [];
        for (var row = 0; row < this.rows; row++) {
            var arr = [];
            for (var col = 0; col < this.cols; col++) arr.push(0);
            grid.push(arr);
        }
        return grid;
    }

    // Place the current piece; call this when the piece lands
    placePiece() {
        var linesCleared = 0;
        // Place the blocks into the grid
        if (!this.currentPiece) return;
        for (var row = 0; row < this.currentPiece.shape.length; row++) {
            for (var col = 0; col < this.currentPiece.shape[row].length; col++) {
                if (this.currentPiece.shape[row][col]) {
                    var gridRow = this.currentPiece.y + row;
                    var gridCol = this.currentPiece.x + col;
                    if (
                        gridRow >= 0 &&
                        gridRow < this.rows &&
                        gridCol >= 0 &&
                        gridCol < this.cols
                    ) {
                        this.grid[gridRow][gridCol] = this.currentPiece.color;
                    }
                }
            }
        }
        // Check for clears
        var fullRows = [];
        for (var r = 0; r < this.rows; r++) {
            if (this.grid[r].every(function(cell) {return cell !== 0;})) {
                fullRows.push(r);
            }
        }
        linesCleared = fullRows.length;
        if (linesCleared > 0) {
            // Remove lines
            for (var i = fullRows.length - 1; i >= 0; i--) {
                this.grid.splice(fullRows[i], 1);
                this.grid.unshift(new Array(this.cols).fill(0));
            }
            // Scoring (lines + combo handled below)
            this.lines += linesCleared;
        }
        // Combo logic
        this.updateCombo(linesCleared);
        // New piece
        this.spawnNextPiece();
        // Handle game over
        if (this.collision(0, 0)) {
            this.gameOver = true;
        }
    }

    // Returns true if currentPiece would collide if placed at (dx,dy)
    collision(dx, dy) {
        if (typeof dx === 'undefined') dx = 0;
        if (typeof dy === 'undefined') dy = 0;
        if (!this.currentPiece) return false;
        var x = this.currentPiece.x + dx;
        var y = this.currentPiece.y + dy;
        for (var row = 0; row < this.currentPiece.shape.length; row++) {
            for (var col = 0; col < this.currentPiece.shape[row].length; col++) {
                if (this.currentPiece.shape[row][col]) {
                    var gridRow = y + row;
                    var gridCol = x + col;
                    if (
                        gridCol < 0 || gridCol >= this.cols ||
                        gridRow >= this.rows ||
                        (gridRow >= 0 && this.grid[gridRow][gridCol])
                    ) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    rotate() {
        if (!this.currentPiece) return;
        var oldShape = this.currentPiece.shape;
        var newShape = this.rotateMatrix(this.currentPiece.shape);
        this.currentPiece.shape = newShape;
        if (this.collision()) {
            this.currentPiece.shape = oldShape;
        }
    }

    rotateMatrix(matrix) {
        var N = matrix.length;
        var result = [];
        for (var i = 0; i < N; i++) {
            result.push([]);
            for (var j = 0; j < N; j++) {
                result[i][j] = (matrix[N - j - 1] && matrix[N - j - 1][i]) ? matrix[N - j - 1][i] : 0;
            }
        }
        return result;
    }

    spawnNextPiece() {
        this.currentPiece = this.nextPiece ? this._clonePiece(this.nextPiece) : this.randomPiece();
        this.nextPiece = this.randomPiece();
        this.currentPiece.x = Math.floor(this.cols / 2) - Math.ceil(this.currentPiece.shape[0].length / 2);
        this.currentPiece.y = 0;
    }

    _clonePiece(piece) {
        return {
            type: piece.type,
            shape: piece.shape.map(function(row) { return row.slice(); }),
            color: piece.color,
            x: piece.x || 0,
            y: piece.y || 0
        };
    }

    randomPiece() {
        var keys = Object.keys(this.pieces);
        var t = keys[Math.floor(Math.random() * keys.length)];
        var shape = this.pieces[t].shape.map(function(row){return row.slice();});
        var color = this.pieces[t].color;
        return { type: t, shape: shape, color: color, x: 0, y: 0 };
    }

    // --- COMBO SYSTEM ---
    updateCombo(linesCleared) {
        var bonus = 0;
        if (linesCleared > 0) {
            this.comboCounter++;
            this.lastComboWas = this.comboCounter;
            this.comboBreak = false;
            // scoring and visual bonus
            if (this.comboCounter === 1) bonus = this.comboScoreTable[1];
            else if (this.comboCounter === 2) bonus = this.comboScoreTable[2];
            else if (this.comboCounter >= 3) bonus = this.comboScoreTable[3];
            this.score += bonus;
            this.comboDisplayTimer = 70 * Math.max(1, this.comboCounter);

            if (this.comboCounter > this.maxCombo) {
                this.maxCombo = this.comboCounter;
                this.updateMaxCombo();
            }

            // If a milestone (milestone value reached exactly)
            if (this.comboMilestones.indexOf(this.comboCounter) !== -1) {
                this.comboMilestone = true;
                this.comboEffectType = 'milestone';
            } else {
                this.comboMilestone = false;
                this.comboEffectType = 'combo';
            }
            // Play sound (if browser)
            if (typeof window !== 'undefined' && typeof document !== 'undefined') {
                var audio = document.getElementById('combo-sound');
                if (audio) {
                    try { audio.currentTime = 0; audio.play(); } catch (e) { }
                }
            }
            // Garbage for multiplayer
            if (this.isMultiplayer) {
                var garbageToSend = Math.floor(this.comboCounter / 2); // 1 per 2 combo count
                if (garbageToSend > 0) {
                    this.sendComboGarbage(garbageToSend);
                }
            }
        } else {
            // Break combo if it was running
            if (this.comboCounter > 0) {
                this.comboBreak = true;
                this.lastComboWas = this.comboCounter;
                this.comboDisplayTimer = 32;
            }
            this.comboCounter = 0;
            this.comboEffectType = '';
        }
        this.updateComboDisplay();
    }

    updateComboDisplay() {
        if (typeof document !== 'undefined' && typeof window !== 'undefined') {
            var comboDiv = document.getElementById('combo');
            if (comboDiv) comboDiv.textContent = this.comboCounter;
        }
    }
    updateMaxCombo() {
        if (typeof document !== 'undefined' && typeof window !== 'undefined') {
            var maxComboDiv = document.getElementById('max-combo');
            if (maxComboDiv) maxComboDiv.textContent = 'Max Combo: ' + this.maxCombo;
        }
    }
    sendComboGarbage(lines) {
        // Multiplayer: notify outgoing garbage (UI) and protocol
        this.pendingSentGarbage += lines;
        this.visualOutgoingGarbage = lines;
        // Network send should occur here (stub for now)
    }

    // To be called every render frame
    tickVisualEffects() {
        // Combo popup effect
        if (this.comboDisplayTimer > 0) {
            this.comboDisplayTimer--;
            if (typeof document !== 'undefined') {
                var ce = document.getElementById('combo-effect');
                if (ce) {
                    ce.style.display = 'block';
                    ce.textContent =
                        this.comboMilestone ?
                            'Milestone! Combo ' + this.lastComboWas + '!' :
                            (this.comboBreak
                                ? 'Combo Break! (' + (this.lastComboWas || 0) + ')' :
                                (this.lastComboWas > 0
                                    ? 'Combo x' + this.lastComboWas + '!' : ''));
                    ce.style.color = this.comboMilestone ? '#ffd700' : (this.comboBreak ? '#ff6262' : '#00ffa0');
                    ce.style.textShadow = this.comboBreak
                        ? '0 0 6px #ff477b, 2px 2px 8px #222'
                        : '0 0 8px #ffd700, 2px 2px 8px #222';
                }
            }
        } else {
            if (typeof document !== 'undefined') {
                var ce2 = document.getElementById('combo-effect');
                if (ce2) ce2.style.display = 'none';
            }
        }
        this.comboMilestone = false;
    }

    // Called in main loop/render
    getComboState() {
        return {
            combo: this.comboCounter,
            last: this.lastComboWas,
            max: this.maxCombo,
            break: this.comboBreak,
            effectType: this.comboEffectType,
            displayTimer: this.comboDisplayTimer
        };
    }
}

if (typeof window !== "undefined" && window) window.TetrisGame = TetrisGame;
if (typeof module !== "undefined" && module.exports) module.exports = TetrisGame;

})(typeof global !== 'undefined' ? global : (typeof window !== 'undefined' ? window : this));
