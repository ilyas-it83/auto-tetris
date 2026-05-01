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
        this.nextCtx.fillStyle = '#222';
        this.nextCtx.fillRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        if (!this.game.nextPiece) return;
        const shape = this.game.nextPiece.shape;
        const color = this.game.nextPiece.color;
        let xOffset = 2, yOffset = 2;
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    this.drawBlock(
                        this.nextCtx,
                        col + xOffset,
                        row + yOffset,
                        color,
                        this.blockSize / 1.4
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
        this.drawComboEffect();
    }

    renderGarbageRise() {
        if (!this.game.garbageRisingEvent || this.game.garbageRisingLines <= 0) return;
        // Animate the new garbage lines rising up (interpolate from bottom over frames)
        const animPercent = this.game.garbageAnimTime / this.game.maxGarbageAnimTime;
        const blockPixel = this.blockSize;
        const height = this.game.garbageRisingLines * blockPixel * animPercent;
        const startY = this.gameCanvas.height - height;
        this.gameCtx.save();
        for (let i = 0; i < this.game.garbageRisingLines; i++) {
            const y = this.game.rows - this.game.garbageRisingLines + i;
            // Draw animating row only if rising
            let yScreen = y * blockPixel + height - blockPixel * (i + 1);
            for (let col = 0; col < this.game.cols; col++) {
                this.gameCtx.globalAlpha = 0.7 * animPercent;
                this.drawBlock(this.gameCtx, col, yScreen / blockPixel, '#d11d11');
            }
        }
        this.gameCtx.globalAlpha = 1;
        this.gameCtx.restore();
    }

    drawIncomingGarbageBar() {
        // Visual bar on right side of playfield for incoming garbage
        const incoming = Math.max(this.game.garbageQueue, this.game.visualIncomingGarbage);
        if (incoming <= 0) return;
        const { gameCtx, blockSize, gameCanvas } = this;
        const barWidth = 8;
        gameCtx.save();
        // Draw as a vertical red bar on right side
        for (let i = 0; i < incoming; i++) {
            const x = gameCanvas.width - barWidth - 2;
            const y = gameCanvas.height - (i + 1) * blockSize;
            gameCtx.fillStyle = 'rgba(224,33,42,0.85)';
            gameCtx.fillRect(x, y, barWidth, blockSize - 1);
            gameCtx.strokeStyle = '#fff';
            gameCtx.lineWidth = 1;
            gameCtx.strokeRect(x, y, barWidth, blockSize - 1);
        }
        gameCtx.restore();
    }

    drawOutgoingGarbageBar() {
        // Visual bar on left side for pending outgoing garbage (animation effect)
        const pendingGarbage = this.game.pendingSentGarbage;
        if (!pendingGarbage) return;
        const { gameCtx, blockSize, gameCanvas } = this;
        const barWidth = 8;
        gameCtx.save();
        for (let i = 0; i < pendingGarbage; i++) {
            const x = 3;
            const y = gameCanvas.height - (i + 1) * blockSize;
            gameCtx.fillStyle = 'rgba(255,220,0,0.85)';
            gameCtx.fillRect(x, y, barWidth, blockSize - 1);
            gameCtx.strokeStyle = '#fff';
            gameCtx.lineWidth = 1;
            gameCtx.strokeRect(x, y, barWidth, blockSize - 1);
        }
        gameCtx.restore();
    }

    drawComboEffect() {
        // For future: draw combo notifications, clear messages
        // Could be a floating text in center/top
    }

    updateStats() {
        document.getElementById('score').textContent = this.game.score;
        document.getElementById('lines').textContent = 'Lines: ' + this.game.lines;
        document.getElementById('level').textContent = 'Level: ' + this.game.level;
        document.getElementById('combo').textContent = this.game.comboCounter;
        document.getElementById('max-combo').textContent = 'Max Combo: ' + this.game.maxCombo;
    }
}
