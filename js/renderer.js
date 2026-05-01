class Renderer {
    constructor(gameCanvas, nextCanvases, game) {
        this.gameCanvas = gameCanvas;
        // nextCanvases can be an array of canvases or a single canvas (backward compat)
        this.nextCanvases = Array.isArray(nextCanvases) ? nextCanvases : [nextCanvases];
        this.nextCtxs = this.nextCanvases.map(c => c ? c.getContext('2d') : null);
        this.gameCtx = gameCanvas.getContext('2d');
        this.game = game;
        this.blockSize = game.blockSize;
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

    drawNextPiece(ctx, canvas, piece) {
        if (!ctx || !canvas) return;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (!piece) return;

        const size = Math.min(
            Math.floor(canvas.width / (piece.shape[0].length + 1)),
            Math.floor(canvas.height / (piece.shape.length + 1))
        );
        const offsetX = Math.floor((canvas.width / size - piece.shape[0].length) / 2);
        const offsetY = Math.floor((canvas.height / size - piece.shape.length) / 2);

        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(ctx, offsetX + col, offsetY + row, piece.color, size);
                }
            }
        }
    }

    drawAllNextPieces() {
        const pieces = this.game.nextPieces || [];
        this.nextCanvases.forEach((canvas, i) => {
            this.drawNextPiece(this.nextCtxs[i], canvas, pieces[i] || null);
        });
    }

    render() {
        this.drawGrid();
        this.drawGhost();
        this.drawPiece();
        this.drawAllNextPieces();
    }

    updateStats() {
        const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
        set('score', this.game.score);
        set('lines', `Lines: ${this.game.lines}`);
        set('level', `Level: ${this.game.level}`);
        set('pieces', `Pieces: ${this.game.piecesPlaced || 0}`);
        const ppm = this.game.getPPM ? this.game.getPPM() : 0;
        const eff = this.game.getEfficiency ? this.game.getEfficiency() : 0;
        set('ppm', `PPM: ${ppm || '—'}`);
        set('efficiency', `Tetris%: ${ppm ? eff + '%' : '—'}`);
    }
}
