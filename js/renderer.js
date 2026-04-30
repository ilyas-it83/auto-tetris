class Renderer {
    constructor(gameCanvas, nextCanvas, game) {
        this.gameCanvas = gameCanvas;
        this.nextCanvas = nextCanvas;
        this.gameCtx = gameCanvas.getContext('2d');
        this.nextCtx = nextCanvas.getContext('2d');
        this.game = game;
        this.blockSize = game.blockSize;
    }

    drawBlock(ctx, x, y, color, size = this.blockSize, ghost = false) {
        if (ghost) {
            ctx.save();
            ctx.globalAlpha = 0.3;
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.strokeRect(x * size, y * size, size, size);
            ctx.restore();
        } else {
            ctx.fillStyle = color;
            ctx.fillRect(x * size, y * size, size, size);
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x * size, y * size, size, size);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.fillRect(x * size + 2, y * size + 2, size / 3, size / 3);
        }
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
        // Clone piece position and shape
        let ghostY = piece.y;
        let ghostPiece = {
            x: piece.x,
            y: piece.y,
            shape: piece.shape,
            color: piece.color
        };
        // Drop ghost
        while (!this.game.collision(0, ghostY - piece.y + 1)) {
            ghostY++;
        }
        // Render ghost at lowest valid position
        for (let row = 0; row < ghostPiece.shape.length; row++) {
            for (let col = 0; col < ghostPiece.shape[row].length; col++) {
                if (ghostPiece.shape[row][col]) {
                    // Don't draw ghost if physical piece overlaps
                    if (
                        (
                            (piece.y + row !== ghostY + row) ||
                            (piece.x + col !== piece.x + col) ||
                            !piece.shape[row][col]
                        )
                    ) {
                        this.drawBlock(
                            this.gameCtx,
                            ghostPiece.x + col,
                            ghostY + row,
                            ghostPiece.color,
                            this.blockSize,
                            true // ghost style
                        );
                    } else {
                        // Always draw ghost, but main piece overwrites
                        this.drawBlock(
                            this.gameCtx,
                            ghostPiece.x + col,
                            ghostY + row,
                            ghostPiece.color,
                            this.blockSize,
                            true
                        );
                    }
                }
            }
        }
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
                        col + offsetX,
                        row + offsetY,
                        piece.color,
                        this.blockSize
                    );
                }
            }
        }
    }

    updateStats() {
        document.getElementById('score').textContent = this.game.score;
        document.getElementById('lines').textContent = `Lines: ${this.game.lines}`;
        document.getElementById('level').textContent = `Level: ${this.game.level}`;
    }

    render() {
        this.drawGrid();
        // Draw ghost before piece so piece is opaque
        this.drawGhost();
        this.drawPiece();
        this.drawNextPiece();
    }
}
