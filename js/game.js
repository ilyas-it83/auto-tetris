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
            I: { shape: [[1, 1, 1, 1]], color: (window.TetrisTheme ? TetrisTheme.getCurrent().colors.I : '#00ffff') },
            O: { shape: [[1, 1], [1, 1]], color: (window.TetrisTheme ? TetrisTheme.getCurrent().colors.O : '#ffff00') },
            T: { shape: [[0, 1, 0], [1, 1, 1]], color: (window.TetrisTheme ? TetrisTheme.getCurrent().colors.T : '#ff00ff') },
            S: { shape: [[0, 1, 1], [1, 1, 0]], color: (window.TetrisTheme ? TetrisTheme.getCurrent().colors.S : '#00ff00') },
            Z: { shape: [[1, 1, 0], [0, 1, 1]], color: (window.TetrisTheme ? TetrisTheme.getCurrent().colors.Z : '#ff0000') },
            J: { shape: [[1, 0, 0], [1, 1, 1]], color: (window.TetrisTheme ? TetrisTheme.getCurrent().colors.J : '#0000ff') },
            L: { shape: [[0, 0, 1], [1, 1, 1]], color: (window.TetrisTheme ? TetrisTheme.getCurrent().colors.L : '#ffa500') }
        };
        this.garbageRisingEvent = false; // Animation flag
        this.garbageRisingLines = 0; // How many lines are rising
        this.garbageAnimTime = 0; // Animation timer
        this.maxGarbageAnimTime = 16; // frames
        this.incomingGarbageHistory = [];
        document.addEventListener('tetris-theme-change', (e)=>{
            let colors = e.detail.colors;
            Object.keys(this.pieces).forEach(k=>{if(this.pieces[k]) this.pieces[k].color=colors[k];});
        });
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
    }
    spawnPiece() {
        if (!this.nextPiece) {
            this.nextPiece = this.getRandomPiece();
        }
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.getRandomPiece();
        this.currentPiece.x = Math.floor(this.cols / 2) - Math.floor(this.currentPiece.shape[0].length / 2);
        this.currentPiece.y = 0;
        if (this.collision()) this.gameOver = true;
    }
    getRandomPiece() {
        let types = Object.keys(this.pieces);
        let type = types[Math.floor(Math.random() * types.length)];
        let piece = JSON.parse(JSON.stringify(this.pieces[type]));
        piece.type = type;
        return piece;
    }
    // ... (rest unchanged for brevity)
}
