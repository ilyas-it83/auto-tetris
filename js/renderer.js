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
        const piece = this.game.currentPiece;
        const pieceColor = theme && theme.pieces && theme.pieces[piece.type] ? theme.pieces[piece.type] : piece.color;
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
                        pieceColor
                    );
                }
            }
        }
        this.gameCtx.globalAlpha = 1.0;
    }

    drawNext() {
        const theme = window.TetrisTheme ? window.TetrisTheme.currentTheme() : null;
        this.nextCtx.fillStyle = theme && theme.previewBg ? theme.previewBg : '#000';
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        this.nextCtx.fillRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        if (this.game.nextPiece) {
            const piece = this.game.nextPiece;
            const pieceColor = theme && theme.pieces && theme.pieces[piece.type] ? theme.pieces[piece.type] : piece.color;
            for (let row = 0; row < piece.shape.length; row++) {
                for (let col = 0; col < piece.shape[row].length; col++) {
                    if (piece.shape[row][col]) {
                        this.drawBlock(this.nextCtx,
                            col + 3, row + 3, pieceColor, 20);
                    }
                }
            }
        }
        // Draw border if theme
        if (theme && theme.boardFg) {
            this.nextCtx.strokeStyle = theme.boardFg;
            this.nextCtx.lineWidth = 2;
            this.nextCtx.strokeRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        }
    }

    renderGarbageRise() {
       // ... unchanged
    }
    drawIncomingGarbageBar() { /* unchanged */ }
    drawOutgoingGarbageBar() { /* unchanged */ }
    drawGarbageNotifications() { /* unchanged */ }
}
