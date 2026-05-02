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
        // Theme
        this.boardColor = (window.TetrisTheme?.getCurrent()?.board)||'#000';
        document.addEventListener('tetris-theme-change', e => {
            this.setBoardColor(e.detail.board);
        });
    }
    setBoardColor(color) {
        this.boardColor = color;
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
        this.gameCtx.fillStyle = this.boardColor || '#000';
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
        this.nextCtx.fillStyle = '#222';
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        if (!this.game.nextPiece) return;
        const piece = this.game.nextPiece;
        const { shape, color } = piece;
        const size = this.blockSize - 12;
        const offsetX = ((this.nextCanvas.width - shape[0].length * size)/2)|0;
        const offsetY = ((this.nextCanvas.height - shape.length * size)/2)|0;
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    this.drawBlock(
                        this.nextCtx,
                        col + (offsetX/size),
                        row + (offsetY/size),
                        color,
                        size
                    );
                }
            }
        }
    }
    drawIncomingGarbageBar() {
        // ... as before, unchanged ...
    }
    render() {
        this.drawGrid();
        this.drawGhost();
        this.drawPiece();
        this.drawNextPiece();
    }
    updateStats() {
        // ... as before ...
    }
    renderGarbageRise() {
        // ... as before ...
    }
}
