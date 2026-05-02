// renderer.js
class Renderer {
    constructor(gameCanvas, nextCanvas, game) {
        this.gameCanvas = gameCanvas;
        this.nextCanvas = nextCanvas;
        this.gameCtx = gameCanvas.getContext('2d');
        this.nextCtx = nextCanvas.getContext('2d');
        this.game = game;
        this.blockSize = game.blockSize;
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
        const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
        const boardBg = theme && theme.boardBg ? theme.boardBg : '#000';
        this.gameCtx.fillStyle = boardBg;
        this.gameCtx.fillRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        for (let row = 0; row < this.game.rows; row++) {
            for (let col = 0; col < this.game.cols; col++) {
                if (this.game.grid[row][col]) {
                    if (this.game.grid[row][col] === 'garbage') {
                        this.drawBlock(this.gameCtx, col, row, '#990000');
                    } else {
                        // Get color from theme if possible
                        let color = this.game.grid[row][col];
                        if (typeof window !== 'undefined' && window.TetrisTheme) {
                            let t = window.TetrisTheme.currentTheme();
                            let key = findPieceColorKey(color, t);
                            if (t && t.pieceColors && key in t.pieceColors) color = t.pieceColors[key];
                        }
                        this.drawBlock(this.gameCtx, col, row, color);
                    }
                }
            }
        }
        if (this.game.garbageRisingEvent && this.game.garbageRiseRows.length > 0) {
            let riseRows = this.game.garbageRiseRows.length;
            let progress = Math.max(this.game.garbageRiseTimer / 24, 0);
            for (let i = 0; i < riseRows; i++) {
                let y = this.game.rows - riseRows + i + progress * riseRows;
                for (let col = 0; col < this.game.cols; col++) {
                    if (this.game.garbageRiseRows[i][col] === 'garbage') {
                        this.drawBlock(this.gameCtx, col, y, '#990000');
                    } else {
                        this.drawBlock(this.gameCtx, col, y, '#222');
                    }
                }
            }
        }
        this.drawGarbageBars();
        if (typeof this.drawComboEffect === 'function') {
            this.drawComboEffect();
        }
        if (theme && theme.boardFg) {
            this.gameCtx.strokeStyle = theme.boardFg;
            this.gameCtx.lineWidth = 3;
            this.gameCtx.strokeRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        }
    }
    drawPiece() {
        if (!this.game.currentPiece) return;
        const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
        let piece = this.game.currentPiece;
        let cols = piece.shape[0].length;
        let rows = piece.shape.length;
        let color = theme
            && theme.pieceColors
            && theme.pieceColors[piece.type]
            ? theme.pieceColors[piece.type] : piece.color || '#fff';
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (piece.shape[r][c]) {
                    this.drawBlock(this.gameCtx, piece.x + c, piece.y + r, color);
                }
            }
        }
    }
    drawNextPiece() {
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        if (!this.game.nextPiece) return;
        const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
        let piece = this.game.nextPiece;
        let cols = piece.shape[0].length;
        let rows = piece.shape.length;
        let color = theme
            && theme.pieceColors
            && theme.pieceColors[piece.type]
            ? theme.pieceColors[piece.type] : piece.color || '#fff';
        let size = Math.floor(this.nextCanvas.width / 5);
        let offsetX = Math.floor((this.nextCanvas.width - cols * size) / 2);
        let offsetY = Math.floor((this.nextCanvas.height - rows * size) / 2);
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (piece.shape[r][c]) {
                    this.drawBlock(
                        this.nextCtx,
                        offsetX / size + c,
                        offsetY / size + r,
                        color,
                        size
                    );
                }
            }
        }
    }
    drawGarbageBars() {
        // ... (existing implementation) ...
    }
    drawComboEffect() {
        // ... (existing implementation, if any) ...
    }
}
function findPieceColorKey(color, theme) {
    // Maps a color string to piece key, if possible (assumes shape spawn color = theme default)
    if (!theme || !theme.pieceColors) return null;
    for (let key in theme.pieceColors) {
        if (theme.pieceColors[key] === color) return key;
    }
    return null;
}
