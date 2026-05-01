// renderer.js
class Renderer {
    constructor(gameCanvas, nextCanvas, game) {
        this.gameCanvas = gameCanvas;
        this.nextCanvas = nextCanvas;
        this.gameCtx = gameCanvas.getContext('2d');
        this.nextCtx = nextCanvas.getContext('2d');
        this.game = game;
        this.blockSize = game.blockSize;
        this.garbageAnimY = null;
        this.comboEffectShowTimer = 0;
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
        const theme = window.TetrisTheme ? window.TetrisTheme.currentTheme() : null;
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
        if (this.game.garbageRisingEvent) {
            this.renderGarbageRise();
        }
        this.drawIncomingGarbageBar();
        this.drawOutgoingGarbageBar();
        this.drawGarbageNotifications();
        // Draw board border if theme
        if (theme && theme.boardFg) {
            this.gameCtx.strokeStyle = theme.boardFg;
            this.gameCtx.lineWidth = 3;
            this.gameCtx.strokeRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        }
    }

    drawPiece() {
        if (!this.game.currentPiece) return;
        const theme = window.TetrisTheme ? window.TetrisTheme.currentTheme() : null;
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

    drawGhost() {
        if (!this.game.currentPiece) return;
        const theme = window.TetrisTheme ? window.TetrisTheme.currentTheme() : null;
        // ... ghost piece rendering remains unchanged
    }

    // Visual: red bar for incoming garbage
    drawIncomingGarbageBar() {
        if (this.game.visualIncomingGarbage > 0) {
            const x = this.gameCanvas.width - 12;
            const y = this.gameCanvas.height - (this.game.visualIncomingGarbage * this.blockSize);
            const w = 10;
            const h = this.game.visualIncomingGarbage * this.blockSize;
            this.gameCtx.save();
            this.gameCtx.fillStyle = 'rgba(255,0,0,0.75)';
            this.gameCtx.fillRect(x, y, w, h);
            this.gameCtx.restore();
        }
    }

    // Visual: red bar for outgoing garbage
    drawOutgoingGarbageBar() {
        if (this.game.visualOutgoingGarbage > 0) {
            const x = 2;
            const y = this.gameCanvas.height - (this.game.visualOutgoingGarbage * this.blockSize);
            const w = 10;
            const h = this.game.visualOutgoingGarbage * this.blockSize;
            this.gameCtx.save();
            this.gameCtx.fillStyle = 'rgba(255,60,0,0.65)';
            this.gameCtx.fillRect(x, y, w, h);
            this.gameCtx.restore();
        }
    }

    // Garbage rising animation
    renderGarbageRise() {
        let progress = this.game.garbageAnimTime / this.game.maxGarbageAnimTime;
        let lines = this.game.visualGarbageRisingLines || this.game.garbageRisingLines;
        if (!lines) return;
        let rise = lines * this.blockSize * progress;
        let y = this.gameCanvas.height - lines * this.blockSize;
        this.gameCtx.save();
        this.gameCtx.globalAlpha = 0.66;
        this.gameCtx.fillStyle = '#ff2222';
        this.gameCtx.fillRect(0, y + rise, this.gameCanvas.width, lines * this.blockSize - rise);
        this.gameCtx.restore();
    }

    drawGarbageNotifications() {
        if (this.game.garbageNotification.timer > 0) {
            this.gameCtx.save();
            this.gameCtx.globalAlpha = 0.85;
            let msg = '';
            if (this.game.garbageNotification.sent > 0) {
                msg = '+' + this.game.garbageNotification.sent + ' Garbage Sent!';
                this.gameCtx.fillStyle = '#ff8a00';
                this.gameCtx.font = 'bold 1.6em Arial';
                this.gameCtx.fillText(msg, 20, 50);
            }
            if (this.game.garbageNotification.received > 0) {
                msg = '+' + this.game.garbageNotification.received + ' Incoming Garbage!';
                this.gameCtx.fillStyle = '#e44055';
                this.gameCtx.font = 'bold 1.6em Arial';
                this.gameCtx.fillText(msg, 20, 80);
            }
            this.gameCtx.restore();
        }
    }

    // ... other methods: drawScore, drawNext, drawStats, etc
}
