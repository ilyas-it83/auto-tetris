// renderer.js
class Renderer {
    constructor(gameCanvas, nextCanvas, game) {
        this.gameCanvas = gameCanvas;
        this.nextCanvas = nextCanvas;
        this.gameCtx = gameCanvas.getContext('2d');
        this.nextCtx = nextCanvas.getContext('2d');
        this.game = game;
        this.blockSize = game.blockSize;
    }
    drawBlock(ctx, x, y, color, size = this.blockSize) {
        ctx.fillStyle = color ? color : '#444';
        ctx.fillRect(x * size, y * size, size, size);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x * size, y * size, size, size);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(x * size + 2, y * size + 2, size / 3, size / 3);
    }
    drawGrid() {
        const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
        const boardBg = theme && theme.boardBg ? theme.boardBg : '#000';
        this.gameCtx.fillStyle = boardBg;
        this.gameCtx.fillRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        for (let row = 0; row < this.game.rows; row++) {
            for (let col = 0; col < this.game.cols; col++) {
                if (this.game.grid[row][col]) {
                    if (this.game.grid[row][col] === 'garbage') {
                        this.drawBlock(this.gameCtx, col, row, '#990000');
                    } else {
                        this.drawBlock(this.gameCtx, col, row, this.game.grid[row][col]);
                    }
                }
            }
        }
        // Draw rising garbage animation, if active
        if (this.game.garbageRisingEvent && this.game.garbageRiseRows.length > 0) {
            let riseRows = this.game.garbageRiseRows.length;
            let progress = Math.max(this.game.garbageRiseTimer / 24, 0);
            for (let i = 0; i < riseRows; i++) {
                let y = this.game.rows - riseRows + i + progress * riseRows;
                for (let col = 0; col < this.game.cols; col++) {
                    if (this.game.garbageRiseRows[i][col] === 'garbage') {
                        this.drawBlock(this.gameCtx, col, y, '#990000');
                    } else {
                        this.drawBlock(this.gameCtx, col, y, '#222');
                    }
                }
            }
        }
        // Draw incoming garbage visual bar
        this.drawGarbageBars();
        // Combo visual/audio feedback
        this.drawComboEffect();
        if (theme && theme.boardFg) {
            this.gameCtx.strokeStyle = theme.boardFg;
            this.gameCtx.lineWidth = 3;
            this.gameCtx.strokeRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        }
    }
    drawPiece() {
        if (!this.game.currentPiece) return;
        const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
        const piece = this.game.currentPiece;
        let color = theme && theme.colors && theme.colors[piece.type] ? theme.colors[piece.type] : piece.color;
        for (let r = 0; r < piece.shape.length; r++) {
            for (let c = 0; c < piece.shape[r].length; c++) {
                if (piece.shape[r][c]) {
                    let x = piece.x + c;
                    let y = piece.y + r;
                    if (y >= 0 && x >= 0 && x < this.game.cols && y < this.game.rows) {
                        this.drawBlock(this.gameCtx, x, y, color);
                    }
                }
            }
        }
    }
    drawNext() {
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        if (!this.game.nextPiece) return;
        let piece = this.game.nextPiece;
        let col = piece.shape[0].length;
        let row = piece.shape.length;
        let startX = Math.floor((this.nextCanvas.width / this.blockSize - col)/2);
        let startY = Math.floor((this.nextCanvas.height / this.blockSize - row)/2);
        for (let r = 0; r < row; r++) {
            for (let c = 0; c < col; c++) {
                if (piece.shape[r][c]) {
                    this.drawBlock(this.nextCtx, startX + c, startY + r, piece.color);
                }
            }
        }
    }
    drawInfoPanel() {
        if (typeof document === 'undefined') return;
        let scoreDiv = document.getElementById('score');
        if (scoreDiv) scoreDiv.textContent = this.game.score;
        let linesDiv = document.getElementById('lines');
        if (linesDiv) linesDiv.textContent = 'Lines: ' + this.game.lines;
        let levelDiv = document.getElementById('level');
        if (levelDiv) levelDiv.textContent = 'Level: ' + this.game.level;
        let comboDiv = document.getElementById('combo');
        if (comboDiv) comboDiv.textContent = this.game.comboCounter;
        let maxComboDiv = document.getElementById('max-combo');
        if (maxComboDiv) maxComboDiv.textContent = 'Max Combo: ' + this.game.maxCombo;
    }
    drawComboEffect() {
        // Visual feedback handled by game.js's triggerComboEffect (to DOM), but add extra visual (glow) for artist flair on high combos
        if (typeof document === 'undefined') return;
        let comboDiv = document.getElementById('combo');
        if (!comboDiv) return;
        if (this.game.comboCounter >= 2) {
            comboDiv.style.textShadow = '0 0 12px #ffd700, 1px 1px 8px #00fffa';
        } else {
            comboDiv.style.textShadow = '';
        }
    }
    drawGarbageBars() {
        // ... (unchanged)
    }
}
if (typeof module !== 'undefined') module.exports = Renderer;