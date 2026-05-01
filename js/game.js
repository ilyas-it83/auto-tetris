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
        if (!this.currentPiece) return;
        for (var row = 0; row < this.currentPiece.shape.length; row++) {
            for (var col = 0; col < this.currentPiece.shape[row].length; col++) {
                if (this.currentPiece.shape[row][col]) {
                    var x = this.currentPiece.x + col;
                    var y = this.currentPiece.y + row;
                    if (y < 0 || y >= this.rows || x < 0 || x >= this.cols) continue;
                    this.grid[y][x] = this.currentPiece.color;
                }
            }
        }
        // Check for line clears
        var clearedRows = [];
        for (var row = 0; row < this.rows; row++) {
            if (this.grid[row].every(cell => cell !== 0)) {
                clearedRows.push(row);
            }
        }
        linesCleared = clearedRows.length;
        if (linesCleared > 0) {
            this.lines += linesCleared;
            // Remove cleared lines
            for (var i = clearedRows.length - 1; i >= 0; i--) {
                this.grid.splice(clearedRows[i], 1);
            }
            while (this.grid.length < this.rows) {
                var arr = [];
                for (var col = 0; col < this.cols; col++) arr.push(0);
                this.grid.unshift(arr);
            }
            // Scoring (classic Tetris: single/double/triple/tetris, not relevant for combo)
            this.score += linesCleared * 100;
            // Combo System
            this.incrementCombo(linesCleared);
        } else {
            this.breakCombo();
        }
        this.currentPiece = null;
    }

    incrementCombo(linesCleared) {
        if (linesCleared > 0) {
            this.comboCounter++;
            if (this.comboCounter > this.maxCombo) {
                this.maxCombo = this.comboCounter;
            }
            // Score combo bonus
            let bonus = 0;
            if (this.comboCounter === 1) bonus = this.comboScoreTable[1];
            else if (this.comboCounter === 2) bonus = this.comboScoreTable[2];
            else if (this.comboCounter >= 3) bonus = this.comboScoreTable[3];
            this.score += bonus;
            this.comboBreak = false;
            this.lastComboWas = this.comboCounter;
            // Combo effect state (show visual/audio for milestones)
            if (this.comboMilestones.indexOf(this.comboCounter) !== -1 || this.comboCounter >= 3) {
                this.comboMilestone = true;
                this.comboEffectType = 'milestone';
                this.comboDisplayTimer = 1000; // ms (example)
            } else {
                this.comboMilestone = false;
                this.comboEffectType = 'normal';
                this.comboDisplayTimer = 700; // ms
            }
            // Multiplayer garbage
            if (this.isMultiplayer) {
                let garbageToSend = Math.floor(this.comboCounter / 2);
                if (garbageToSend > 0) {
                    this.pendingSentGarbage += garbageToSend;
                    this.visualOutgoingGarbage = garbageToSend;
                    this.comboGarbage = garbageToSend;
                    // Callback to actual multiplayer networking would go here
                }
            }
            // Play combo milestone sound
            if (typeof document !== 'undefined') {
                let snd = document.getElementById('combo-sound');
                if (snd) {
                    snd.currentTime = 0;
                    snd.play();
                }
            }
        }
        this.updateComboUI(); // always update
    }

    breakCombo() {
        if (this.comboCounter > 0) {
            this.comboBreak = true;
            this.lastComboWas = this.comboCounter;
        }
        this.comboCounter = 0;
        this.comboMilestone = false;
        this.comboEffectType = '';
        this.comboDisplayTimer = 0;
        this.comboGarbage = 0;
        this.updateComboUI();
    }

    updateComboUI() {
        if (typeof document !== 'undefined') {
            let el = document.getElementById('combo');
            if (el) el.innerText = this.comboCounter;
            let maxEl = document.getElementById('max-combo');
            if (maxEl) maxEl.innerText = 'Max Combo: ' + this.maxCombo;
            // Combo effect div for feedback
            let comboFx = document.getElementById('combo-effect');
            if (comboFx) {
                if (this.comboCounter > 1 && this.comboDisplayTimer > 0 && (this.comboMilestone || this.comboEffectType === 'normal')) {
                    comboFx.style.display = 'block';
                    comboFx.innerText = 'Combo x' + this.comboCounter + (this.comboMilestone ? '!' : '');
                    comboFx.style.color = this.comboMilestone ? '#ffd700' : '#00ffa0';
                    comboFx.style.textShadow = this.comboMilestone ? '0 0 16px #ffd700, 2px 2px 8px #222' : '0 0 8px #00ffa0';
                } else {
                    comboFx.style.display = 'none';
                }
            }
        }
    }

    // Call every frame in main loop
    tickComboDisplay(dt) {
        if (this.comboDisplayTimer && this.comboDisplayTimer > 0) {
            this.comboDisplayTimer -= dt;
            if (this.comboDisplayTimer <= 0 && typeof document !== 'undefined') {
                let comboFx = document.getElementById('combo-effect');
                if (comboFx) comboFx.style.display = 'none';
            }
        }
    }

    // For multiplayer, call on garbage sent/received
    receiveGarbage(numRows) {
        this.garbageQueue += numRows;
        this.visualIncomingGarbage = numRows;
    }
    
    // Other original TetrisGame engine methods: move, rotate, collision, newPiece, etc.
    // ...
    // To preserve backward compatibility, other methods remain unchanged...
}

if (typeof window !== "undefined") {
    window.TetrisGame = TetrisGame;
}
if (typeof module !== "undefined" && module.exports) {
    module.exports = TetrisGame;
}

})(typeof global !== "undefined" ? global : window);
