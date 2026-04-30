class Renderer {
    constructor(gameCanvas, nextCanvas, game, holdCanvas = null) {
        this.gameCanvas = gameCanvas;
        this.nextCanvas = nextCanvas;
        this.gameCtx = gameCanvas.getContext('2d');
        this.nextCtx = nextCanvas.getContext('2d');
        this.game = game;
        this.blockSize = game.blockSize;
        this.holdCanvas = holdCanvas || document.getElementById('hold-canvas');
        this.holdCtx = this.holdCanvas ? this.holdCanvas.getContext('2d') : null;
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
        
        // Ghost falls as far as it can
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
                        30
                    );
                }
            }
        }
    }

    drawHoldPiece() {
        if (!this.holdCtx || !this.holdCanvas) return;
        this.holdCtx.fillStyle = '#000';
        this.holdCtx.fillRect(0, 0, this.holdCanvas.width, this.holdCanvas.height);

        if (!this.game.heldPiece) return;
        const piece = this.game.heldPiece;
        const offsetX = (4 - piece.shape[0].length) / 2;
        const offsetY = (4 - piece.shape.length) / 2;

        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(
                        this.holdCtx,
                        offsetX + col,
                        offsetY + row,
                        piece.color,
                        30
                    );
                }
            }
        }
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
        this.drawHoldPiece();
    }
}
