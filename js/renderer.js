class Renderer {
    constructor(gameCanvas, nextCanvas, game) {
        this.gameCanvas = gameCanvas;
        this.nextCanvas = nextCanvas;
        this.gameCtx = gameCanvas.getContext('2d');
        this.nextCtx = nextCanvas.getContext('2d');
        this.game = game;
        this.blockSize = game.blockSize;
        this.garbageAnimY = null;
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
        // Draw garbage rising animation
        if (this.game.garbageRisingEvent) {
            this.renderGarbageRise();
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
                        this.blockSize / 1.2
                    );
                }
            }
        }
    }

    render() {
        this.drawGrid();
        this.drawGhost();
        this.drawPiece();
        this.drawNextPiece();
        this.renderGarbageQueue();
        this.renderSentGarbage();
    }

    updateStats() {
        document.getElementById('score').textContent = this.game.score;
        document.getElementById('lines').textContent = 'Lines: ' + this.game.lines;
        document.getElementById('level').textContent = 'Level: ' + this.game.level;
    }

    renderGarbageQueue() {
        // Draw red bar for incoming garbage
        const ctx = this.gameCtx;
        if (this.game.garbageQueue > 0) {
            ctx.save();
            ctx.globalAlpha = 0.7;
            ctx.fillStyle = '#ff2222';
            ctx.fillRect(0, 0, 10, this.game.garbageQueue * this.blockSize);
            ctx.restore();
            // Draw text
            ctx.save();
            ctx.font = 'bold 18px Arial';
            ctx.fillStyle = '#fff';
            ctx.fillText('Garbage: ' + this.game.garbageQueue, 12, 22);
            ctx.restore();
        }
    }

    renderSentGarbage() {
        // Notification for garbage sent
        if (this.game.pendingSentGarbage > 0) {
            const ctx = this.gameCtx;
            ctx.save();
            ctx.globalAlpha = 0.8;
            ctx.fillStyle = '#ff4444';
            ctx.font = 'bold 20px Arial';
            ctx.fillText('Sent: ' + this.game.pendingSentGarbage + ' Garbage', this.gameCanvas.width - 180, 30);
            ctx.restore();
        }
    }

    renderGarbageRise() {
        // Animate the rising of garbage lines from bottom
        const ctx = this.gameCtx;
        ctx.save();
        let animHeight = Math.min(60, this.blockSize * 3);
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#e62800';
        ctx.fillRect(0, this.gameCanvas.height - animHeight, this.gameCanvas.width, animHeight);
        ctx.restore();
        ctx.save();
        ctx.font = 'bold 18px Arial';
        ctx.fillStyle = '#fff';
        ctx.globalAlpha = 0.85;
        ctx.fillText('Garbage Rising!', this.gameCanvas.width / 2 - 65, this.gameCanvas.height - animHeight + 25);
        ctx.restore();
    }
}
