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
        // Draw incoming/outgoing garbage visual bar
        this.drawGarbageBars();
        // Combo visual/audio feedback
        this.drawComboEffect && this.drawComboEffect();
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
        let color = theme && theme.colors ? theme.colors[piece.type] || piece.color : piece.color;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    let x = piece.x + col;
                    let y = piece.y + row;
                    if (y >= 0) this.drawBlock(this.gameCtx, x, y, color);
                }
            }
        }
    }
    drawGarbageBars() {
        // Visual incoming garbage (red bar on left)
        const rows = this.game.rows;
        const barWidth = 8;
        const padY = 2;
        // Incoming
        let incoming = Math.ceil(this.game.visualIncomingGarbage || 0);
        if (incoming > 0) {
            let h = (this.gameCanvas.height - padY*2) * Math.min(incoming, rows) / rows;
            this.gameCtx.save();
            this.gameCtx.globalAlpha = 0.63;
            this.gameCtx.fillStyle = this.game.incomingGarbageBarColor || '#f55';
            this.gameCtx.fillRect(0, this.gameCanvas.height - h - padY, barWidth, h);
            this.gameCtx.restore();
        }
        // Notify (if canceled or sent)
        let gn = this.game.garbageNotify;
        if (gn && gn.timer > 0) {
            // Canceled/blocked: green bar
            if (gn.received) {
                let h = (this.gameCanvas.height - padY*2) * Math.min(gn.received, rows) / rows;
                this.gameCtx.save();
                this.gameCtx.globalAlpha = 0.6;
                this.gameCtx.fillStyle = '#14e044';
                this.gameCtx.fillRect(barWidth+1, this.gameCanvas.height - h - padY, barWidth, h);
                this.gameCtx.restore();
            }
            // Sent: yellow bar on right
            if (gn.sent) {
                let h = (this.gameCanvas.height - padY*2) * Math.min(gn.sent, rows) / rows;
                this.gameCtx.save();
                this.gameCtx.globalAlpha = 0.6;
                this.gameCtx.fillStyle = '#ffba24';
                this.gameCtx.fillRect(this.gameCanvas.width - barWidth-2, this.gameCanvas.height - h - padY, barWidth, h);
                this.gameCtx.restore();
            }
        } else if (this.game.visualOutgoingGarbage > 0) {
            let h = (this.gameCanvas.height - padY*2) * Math.min(this.game.visualOutgoingGarbage, rows) / rows;
            this.gameCtx.save();
            this.gameCtx.globalAlpha = 0.5;
            this.gameCtx.fillStyle = '#ffba24';
            this.gameCtx.fillRect(this.gameCanvas.width - barWidth-2, this.gameCanvas.height - h - padY, barWidth, h);
            this.gameCtx.restore();
        }
    }
    drawComboEffect() {
        // (Hook for combo animation if implemented)
    }
    drawNext() {
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        const piece = this.game.nextPiece;
        if (!piece) return;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(this.nextCtx, col + 1, row + 1, piece.color, 24);
                }
            }
        }
    }
}
