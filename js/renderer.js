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
        // Draw grid
        for (let row = 0; row < this.game.rows; row++) {
            for (let col = 0; col < this.game.cols; col++) {
                if (this.game.grid[row][col]) {
                    if (this.game.grid[row][col] === 'garbage') {
                        // Draw garbage block
                        this.drawBlock(this.gameCtx, col, row, '#990000');
                    } else {
                        this.drawBlock(this.gameCtx, col, row, this.game.grid[row][col]);
                    }
                }
            }
        }
        // Draw garbage rising animation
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
        // Draw animated rising red lines at bottom of playfield
        const animFrac = this.game.garbageAnimTime / this.game.maxGarbageAnimTime;
        const lines = this.game.garbageRisingLines;
        const offset = (1 - animFrac) * lines * this.blockSize;
        for (let l = 0; l < lines; l++) {
            let y = this.game.rows - lines + l;
            for (let c = 0; c < this.game.cols; c++) {
                this.gameCtx.save();
                this.gameCtx.globalAlpha = 0.85 * (0.8 + 0.2 * Math.sin(animFrac * Math.PI));
                this.drawBlock(
                    this.gameCtx,
                    c,
                    y + offset / this.blockSize,
                    '#990000'
                );
                this.gameCtx.restore();
            }
        }
    }

    drawIncomingGarbageBar() {
        const garbage = Math.ceil(this.game.visualIncomingGarbage);
        const h = this.gameCanvas.height;
        const w = 12;
        if (garbage <= 0) return;
        let maxBar = Math.min(garbage, 12);
        this.gameCtx.save();
        this.gameCtx.globalAlpha = 0.95;
        for (let i = 0; i < maxBar; i++) {
            let rh = (h / 20) - 2;
            this.gameCtx.fillStyle = '#d32f2f';
            this.gameCtx.fillRect(
                this.gameCanvas.width + 2,
                h - ((i + 1) * (h / 20)),
                w,
                rh
            );
            this.gameCtx.strokeStyle = '#fff6';
            this.gameCtx.lineWidth = 1.4;
            this.gameCtx.strokeRect(
                this.gameCanvas.width + 2,
                h - ((i + 1) * (h / 20)),
                w,
                rh
            );
        }
        this.gameCtx.restore();
    }

    drawOutgoingGarbageBar() {
        const garbage = Math.ceil(this.game.visualGarbageBar);
        const h = this.gameCanvas.height;
        const w = 12;
        if (garbage <= 0) return;
        let maxBar = Math.min(garbage, 12);
        this.gameCtx.save();
        this.gameCtx.globalAlpha = 0.95;
        for (let i = 0; i < maxBar; i++) {
            let rh = (h / 20) - 2;
            this.gameCtx.fillStyle = '#ffd700';
            this.gameCtx.fillRect(
                -w - 2,
                h - ((i + 1) * (h / 20)),
                w,
                rh
            );
            this.gameCtx.strokeStyle = '#fff6';
            this.gameCtx.lineWidth = 1.3;
            this.gameCtx.strokeRect(
                -w - 2,
                h - ((i + 1) * (h / 20)),
                w,
                rh
            );
        }
        this.gameCtx.restore();
    }

    drawGarbageNotifications() {
        if (this.game.garbageNotification.timer > 0) {
            let y = 64;
            this.gameCtx.save();
            if (this.game.garbageNotification.sent > 0) {
                this.gameCtx.fillStyle = '#ffd700';
                this.gameCtx.font = 'bold 20px Arial';
                this.gameCtx.globalAlpha = 0.93;
                this.gameCtx.fillText(
                    `+${this.game.garbageNotification.sent} Garbage Sent!`,
                    6,
                    y
                );
                y += 26;
            }
            if (this.game.garbageNotification.received > 0) {
                this.gameCtx.fillStyle = '#d32f2f';
                this.gameCtx.font = 'bold 20px Arial';
                this.gameCtx.globalAlpha = 0.93;
                this.gameCtx.fillText(
                    `+${this.game.garbageNotification.received} Garbage Received!`,
                    6,
                    y
                );
                y += 26;
            }
            this.gameCtx.restore();
        }
    }

    // drawNext, drawStats and others remain unchanged...
    drawNext() {
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        if (!this.game.nextPiece) return;
        const piece = this.game.nextPiece;
        const size = this.blockSize - 6;
        let xOff = 2, yOff = 2;
        let shape = piece.shape;
        if (piece.type === 'I') {
            xOff = 0; yOff = 22;
        } else if (piece.type === 'O') {
            xOff = 24; yOff = 24;
        } else {
            xOff = 18; yOff = 18;
        }
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    this.drawBlock(
                        this.nextCtx,
                        col,
                        row,
                        piece.color,
                        size
                    );
                }
            }
        }
    }
    
    // (Other methods unchanged)
}
