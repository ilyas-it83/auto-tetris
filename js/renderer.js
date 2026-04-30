// --- js/renderer.js ---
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
        ctx.fillStyle = color;
        ctx.fillRect(x * size, y * size, size, size);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x * size, y * size, size, size);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.fillRect(x * size + 2, y * size + 2, size / 3, size / 3);
    }

    drawGrid() {
        this.gameCtx.fillStyle = '#000';
        this.gameCtx.fillRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        for (let row = 0; row < this.game.rows; row++) {
            for (let col = 0; col < this.game.cols; col++) {
                if (this.game.grid[row][col]) {
                    this.drawBlock(this.gameCtx, col, row, this.game.grid[row][col]);
                }
            }
        }
    }

    drawPiece() {
        if (!this.game.currentPiece) return;
        const piece = this.game.currentPiece;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(
                        this.gameCtx,
                        piece.x + col,
                        piece.y + row,
                        piece.color
                    );
                }
            }
        }
    }

    drawGhost() {
        if (!this.game.currentPiece) return;
        const piece = this.game.currentPiece;
        let ghostY = piece.y;
        while (!this.game.collision(0, ghostY - piece.y + 1)) {
            ghostY++;
        }
        this.gameCtx.globalAlpha = 0.3;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(
                        this.gameCtx,
                        piece.x + col,
                        ghostY + row,
                        piece.color
                    );
                }
            }
        }
        this.gameCtx.globalAlpha = 1.0;
    }

    drawNextPiece() {
        this.nextCtx.fillStyle = '#000';
        this.nextCtx.fillRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        if (!this.game.nextPiece) return;
        const piece = this.game.nextPiece;
        const offsetX = (4 - piece.shape[0].length) / 2;
        const offsetY = (4 - piece.shape.length) / 2;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(
                        this.nextCtx,
                        offsetX + col,
                        offsetY + row,
                        piece.color,
                        this.blockSize
                    );
                }
            }
        }
    }

    drawTSpinNotification() {
        if (this.game.tSpinNotification) {
            // Draw notification at top of playfield
            this.gameCtx.save();
            this.gameCtx.font = 'bold 32px Arial';
            this.gameCtx.textAlign = 'center';
            this.gameCtx.lineWidth = 4;
            this.gameCtx.strokeStyle = '#000';
            this.gameCtx.fillStyle = '#ffd700';
            const text = this.game.tSpinNotification;
            const x = this.gameCanvas.width / 2;
            const y = 48;
            this.gameCtx.strokeText(text, x, y);
            this.gameCtx.fillText(text, x, y);
            this.gameCtx.restore();
        }
    }

    drawTSpinStats() {
        const statBox = document.getElementById('tspin-stats');
        if (!statBox) return;
        const stats = this.game.tSpinStats;
        statBox.innerHTML =
            `T-Spins: ${stats.total}<br>` +
            `Singles: ${stats.single} Doubles: ${stats.double} Triples: ${stats.triple} Mini: ${stats.mini}`;
    }

    render() {
        this.drawGrid();
        this.drawGhost();
        this.drawPiece();
        this.drawTSpinNotification();
        this.drawNextPiece();
    }

    updateStats() {
        document.getElementById('score').textContent = this.game.score;
        document.getElementById('lines').textContent = `Lines: ${this.game.lines}`;
        document.getElementById('level').textContent = `Level: ${this.game.level}`;
        this.drawTSpinStats();
    }
}
