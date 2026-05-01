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

    drawIncomingGarbageBar() {
        if (!this.gameCanvas) return;
        const ctx = this.gameCtx;
        const incoming = this.game.garbageQueue;
        if (incoming > 0) {
            const w = 10;
            ctx.save();
            ctx.globalAlpha = 0.8;
            ctx.fillStyle = 'red';
            let h = this.gameCanvas.height;
            // The higher the garbage, the bigger the bar.
            let maxGarbage = Math.max(8, this.game.rows); // scale for up to 20 incoming
            h = h * Math.min(incoming, maxGarbage) / maxGarbage;
            ctx.fillRect(
                this.gameCanvas.width - w - 5,
                this.gameCanvas.height - h,
                w,
                h
            );
            ctx.restore();
        }
        // Visual flash when garbage is sent or received
        let now = Date.now();
        if (Array.isArray(this.game.incomingGarbageHistory))
        for (let ev of this.game.incomingGarbageHistory) {
            if (now - ev.ts < 550) {
                if (ev.from === 'in') {
                    ctx.save();
                    ctx.globalAlpha = 0.12 + 0.12*Math.cos((now-ev.ts)/50);
                    ctx.fillStyle = 'red';
                    ctx.fillRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
                    ctx.restore();
                } else if (ev.from === 'out') {
                    ctx.save();
                    ctx.globalAlpha = 0.12 + 0.12*Math.sin((now-ev.ts)/60);
                    ctx.fillStyle = '#00fd6a';
                    ctx.fillRect(0, 0, this.gameCanvas.width, 20);
                    ctx.restore();
                    ctx.save();
                    ctx.globalAlpha = 1.0;
                    ctx.font = 'bold 26px sans-serif';
                    ctx.fillStyle = '#00fd6a';
                    ctx.textAlign = 'center';
                    ctx.fillText(`GARBAGE SENT: +${ev.amount}`, this.gameCanvas.width/2, 26);
                    ctx.restore();
                }
            }
        }
        // Outgoing garbage (just locked)
        if (this.game.pendingSentGarbage > 0) {
            ctx.save();
            ctx.globalAlpha = 1.0;
            ctx.font = 'bold 24px sans-serif';
            ctx.fillStyle = '#00fd6a';
            ctx.textAlign = 'right';
            ctx.fillText(`+${this.game.pendingSentGarbage} Sent`, this.gameCanvas.width-18, 22);
            ctx.restore();
        }
    }

    renderGarbageRise() {
        // Draw a rising animation for garbage
        if (!this.game.garbageRisingEvent) return;
        const frames = this.game.maxGarbageAnimTime;
        const animProgress = 1 - (this.game.garbageAnimTime / frames);
        let numLines = this.game.garbageRisingLines;
        let h = numLines * this.blockSize * animProgress;
        let y0 = this.gameCanvas.height - numLines * this.blockSize;
        this.gameCtx.save();
        this.gameCtx.globalAlpha = 0.9 - 0.7 * animProgress;
        for (let i = 0; i < numLines; i++) {
            let sy = y0 + i * this.blockSize;
            if (sy < y0 + h) {
                for (let j = 0; j < this.game.cols; j++) {
                    let color = (j === Math.floor(Math.random()*this.game.cols)) ? '#660000' : '#bb2222';
                    this.gameCtx.fillStyle = color;
                    this.gameCtx.fillRect(j * this.blockSize, sy, this.blockSize, Math.min(h - i*this.blockSize, this.blockSize));
                }
            }
        }
        this.gameCtx.restore();
    }

    updateStats() {
        document.getElementById('score').textContent = this.game.score;
        document.getElementById('lines').textContent = 'Lines: ' + this.game.lines;
        document.getElementById('level').textContent = 'Level: ' + this.game.level;
    }

    render() {
        this.drawGrid();
        this.drawGhost();
        this.drawPiece();
        this.drawNextPiece();
    }
}
