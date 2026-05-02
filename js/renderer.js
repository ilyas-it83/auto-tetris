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
        if (typeof this.drawComboEffect === 'function') {
            this.drawComboEffect();
        }
        if (theme && theme.boardFg) {
            this.gameCtx.strokeStyle = theme.boardFg;
            this.gameCtx.lineWidth = 3;
            this.gameCtx.strokeRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        }
    }
    drawPiece() {
        if (!this.game.currentPiece) return;
        const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
        // ... omitted for brevity ...
    }

    // NEW: Visual garbage queue indicators (red bar and notifications)
    drawGarbageBars() {
        const barHeight = 16;
        const barMargin = 6;
        // Incoming garbage bar
        const incoming = this.game.getIncomingGarbageBar ? this.game.getIncomingGarbageBar() : 0;
        if (incoming > 0) {
            this.gameCtx.save();
            this.gameCtx.globalAlpha = 0.8;
            this.gameCtx.fillStyle = '#f55';
            this.gameCtx.fillRect(0, this.gameCanvas.height - incoming * barHeight - barMargin, barHeight, incoming * barHeight);
            this.gameCtx.restore();
        }
        // Outgoing garbage bar (right side)
        const outgoing = this.game.getOutgoingGarbage ? this.game.getOutgoingGarbage() : 0;
        if (outgoing > 0) {
            this.gameCtx.save();
            this.gameCtx.globalAlpha = 0.8;
            this.gameCtx.fillStyle = '#a3ff00';
            this.gameCtx.fillRect(this.gameCanvas.width - barHeight, this.gameCanvas.height - outgoing * barHeight - barMargin, barHeight, outgoing * barHeight);
            this.gameCtx.restore();
        }
        // Notification (sent/received garbage)
        const gn = this.game.getGarbageNotify ? this.game.getGarbageNotify() : {sent:0,received:0,timer:0};
        if (gn.timer > 0) {
            this.gameCtx.save();
            this.gameCtx.globalAlpha = Math.min(gn.timer/36, 0.95);
            this.gameCtx.font = 'bold 22px Arial';
            this.gameCtx.textAlign = 'center';
            this.gameCtx.textBaseline = 'middle';
            if (gn.sent > 0) {
                this.gameCtx.fillStyle = '#a3ff00';
                this.gameCtx.fillText('Garbage Sent: ' + gn.sent, this.gameCanvas.width - 60, 40);
            }
            if (gn.received > 0) {
                this.gameCtx.fillStyle = '#f55';
                this.gameCtx.fillText('Garbage Received: ' + gn.received, 60, 40);
            }
            this.gameCtx.restore();
            // Decrement timer
            gn.timer--;
        }
    }
    // ...rest of Renderer code...
}
