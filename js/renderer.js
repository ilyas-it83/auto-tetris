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
                        // Draw hole as dark color
                        this.drawBlock(this.gameCtx, col, y, '#222');
                    }
                }
            }
        }
        // Draw incoming garbage visual bar
        this.drawGarbageBars();
        // Combo effect overlay...
        // ... (unchanged)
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
        const pieceColor = theme && theme.pieces && theme.pieces[piece.type] ? theme.pieces[piece.type] : piece.color;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(
                        this.gameCtx,
                        piece.x + col,
                        piece.y + row,
                        pieceColor
                    );
                }
            }
        }
    }
    drawGarbageBars() {
        // Draw garbage bar on left for incoming, right for outgoing
        let garbageIncoming = this.game.visualIncomingGarbage || this.game.garbageQueue;
        let garbageOutgoing = this.game.visualOutgoingGarbage || this.game.pendingSentGarbage;
        // Incoming bar (left, red)
        if (garbageIncoming > 0) {
            let h = Math.min(garbageIncoming, this.game.rows) * this.blockSize;
            this.gameCtx.save();
            this.gameCtx.fillStyle = '#e74c3c';
            this.gameCtx.globalAlpha = 0.65;
            this.gameCtx.fillRect(0, this.gameCanvas.height - h, 10, h);
            this.gameCtx.restore();
        }
        // Outgoing bar (right, orange)
        if (garbageOutgoing > 0) {
            let h = Math.min(garbageOutgoing, this.game.rows) * this.blockSize;
            this.gameCtx.save();
            this.gameCtx.fillStyle = '#ffa500';
            this.gameCtx.globalAlpha = 0.65;
            this.gameCtx.fillRect(this.gameCanvas.width - 10, this.gameCanvas.height - h, 10, h);
            this.gameCtx.restore();
        }
        // Clear notification text
        if (this.game.garbageNotify.timer > 0) {
            if (this.game.garbageNotify.sent > 0) {
                this.gameCtx.save();
                this.gameCtx.font = 'bold 1.4em Arial';
                this.gameCtx.fillStyle = '#ffa500';
                this.gameCtx.textAlign = 'right';
                this.gameCtx.fillText('Sent ' + this.game.garbageNotify.sent + '!', this.gameCanvas.width - 12, 50);
                this.gameCtx.restore();
            }
            if (this.game.garbageNotify.received > 0) {
                this.gameCtx.save();
                this.gameCtx.font = 'bold 1.4em Arial';
                this.gameCtx.fillStyle = '#e74c3c';
                this.gameCtx.textAlign = 'left';
                this.gameCtx.fillText('Received ' + this.game.garbageNotify.received + '!', 16, 50);
                this.gameCtx.restore();
            }
        }
    }
}
if (typeof window !== 'undefined') window.Renderer = Renderer;
if (typeof module !== 'undefined' && module.exports) module.exports = Renderer;
