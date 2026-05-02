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
        // Zen Mode: Draw behind grid overlay if enabled (done below)
        for (let row = 0; row < this.game.rows; row++) {
            for (let col = 0; col < this.game.cols; col++) {
                if (this.game.grid[row][col]) {
                    if (this.game.grid[row][col] === 'garbage') {
                        this.drawBlock(this.gameCtx, col, row, '#990000');
                    } else {
                        let color = this.game.grid[row][col];
                        if (typeof window !== 'undefined' && window.TetrisTheme) {
                            let t = window.TetrisTheme.currentTheme();
                            let key = findPieceColorKey(color, t);
                            if (t && t.pieceColors && key in t.pieceColors) color = t.pieceColors[key];
                        }
                        this.drawBlock(this.gameCtx, col, row, color);
                    }
                }
            }
        }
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
        this.drawGarbageBars();
        if (typeof this.drawComboEffect === 'function') {
            this.drawComboEffect();
        }
        // --- Zen Mode grid overlay ---
        if (
            this.game.zenMode && this.game.zenShowGrid
        ) {
            this.gameCtx.save();
            this.gameCtx.globalAlpha = 0.38;
            this.gameCtx.strokeStyle = '#eee';
            for (let x=0; x<=this.game.cols; ++x) {
                this.gameCtx.beginPath();
                this.gameCtx.moveTo(x * this.blockSize, 0);
                this.gameCtx.lineTo(x * this.blockSize, this.game.rows * this.blockSize);
                this.gameCtx.stroke();
            }
            for (let y=0; y<=this.game.rows; ++y) {
                this.gameCtx.beginPath();
                this.gameCtx.moveTo(0, y * this.blockSize);
                this.gameCtx.lineTo(this.game.cols * this.blockSize, y * this.blockSize);
                this.gameCtx.stroke();
            }
            this.gameCtx.restore();
        }
        // Zen Mode: draw T-spin positions
        if (this.game.zenMode && this.game.zenShowTspinGuides) {
            let tspins = this.game.getPossibleTspinPositions();
            this.gameCtx.save();
            this.gameCtx.globalAlpha = 0.55;
            for (let i=0; i<tspins.length; ++i) {
                this.gameCtx.fillStyle = '#09fdc2';
                this.gameCtx.beginPath();
                this.gameCtx.arc((tspins[i].x+0.5)*this.blockSize, (tspins[i].y+0.5)*this.blockSize, this.blockSize/3, 0, Math.PI*2);
                this.gameCtx.fill();
                this.gameCtx.strokeStyle = '#134c3a';
                this.gameCtx.stroke();
            }
            this.gameCtx.restore();
        }
        // Draw current/next piece/ghost etc handled elsewhere
    }
    drawGhostPiece() {
        // Always show ghost if enabled in Zen
        if (
            this.game.zenMode && !this.game.zenShowGhost
        ) return;
        if (!this.game.currentPiece) return;
        let ghost = JSON.parse(JSON.stringify(this.game.currentPiece));
        while (!this.game.collisionPiece(ghost, 0, 1)) {
            ghost.y++;
        }
        // Draw with transparency
        this.gameCtx.save();
        this.gameCtx.globalAlpha = 0.3;
        const shape = ghost.shape;
        for (let y = 0; y < shape.length; y++) {
            for (let x = 0; x < shape[y].length; x++) {
                if (shape[y][x]) {
                    this.drawBlock(this.gameCtx, ghost.x + x, ghost.y + y, ghost.color);
                }
            }
        }
        this.gameCtx.restore();
    }
    // ... rest of renderer
}
if (typeof module !== 'undefined' && module.exports) module.exports = Renderer;
if (typeof window !== 'undefined') window.Renderer = Renderer;
