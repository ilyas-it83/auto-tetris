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
        this.gameCtx.fillStyle = '#000';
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

    renderGarbageRise() {
        // Draw rising garbage animation
        let animY = (this.game.visualGarbageRisingLines || 0) * this.blockSize * (this.game.maxGarbageAnimTime - this.game.garbageAnimTime) / this.game.maxGarbageAnimTime;
        for (let i = 0; i < (this.game.visualGarbageRisingLines || 0); i++) {
            let y = this.gameCanvas.height - (i + 1) * this.blockSize + animY;
            this.gameCtx.globalAlpha = 0.6;
            this.gameCtx.fillStyle = '#990000';
            this.gameCtx.fillRect(0, y, this.gameCanvas.width, this.blockSize);
            this.gameCtx.globalAlpha = 1.0;
        }
    }

    drawIncomingGarbageBar() {
        // Draw incoming garbage bar (left of board)
        if ((this.game.visualIncomingGarbage || 0) > 0) {
            let barHeight = Math.min(this.game.visualIncomingGarbage, 10) * 16;
            this.gameCtx.save();
            this.gameCtx.fillStyle = '#f00';
            this.gameCtx.globalAlpha = 0.7;
            this.gameCtx.fillRect(-20, this.gameCanvas.height - barHeight, 16, barHeight);
            this.gameCtx.restore();
        }
    }

    drawOutgoingGarbageBar() {
        // Draw outgoing garbage bar (right of board)
        if ((this.game.visualGarbageBar || 0) > 0) {
            let barHeight = Math.min(this.game.visualGarbageBar, 10) * 16;
            this.gameCtx.save();
            this.gameCtx.fillStyle = '#ff0';
            this.gameCtx.globalAlpha = 0.6;
            this.gameCtx.fillRect(this.gameCanvas.width + 4, this.gameCanvas.height - barHeight, 16, barHeight);
            this.gameCtx.restore();
        }
    }

    drawGarbageNotifications() {
        if (this.game.garbageNotification && this.game.garbageNotification.timer > 0) {
            let y = 40;
            this.gameCtx.save();
            this.gameCtx.font = 'bold 22px Arial';
            this.gameCtx.textAlign = 'center';
            this.gameCtx.globalAlpha = 0.85;
            if (this.game.garbageNotification.sent > 0) {
                this.gameCtx.fillStyle = '#ff0';
                this.gameCtx.fillText(`Sent ${this.game.garbageNotification.sent} Garbage!`, this.gameCanvas.width / 2, y);
            }
            if (this.game.garbageNotification.received > 0) {
                this.gameCtx.fillStyle = '#f00';
                this.gameCtx.fillText(`Received ${this.game.garbageNotification.received} Garbage!`, this.gameCanvas.width / 2, y + 28);
            }
            this.gameCtx.restore();
        }
    }

    draw() {
        this.drawGrid();
        this.drawPiece();
        this.drawGhost();
        // ... draw other UI elements
    }
}

if (typeof window !== 'undefined') window.Renderer = Renderer;
if (typeof module !== 'undefined') module.exports = Renderer;
