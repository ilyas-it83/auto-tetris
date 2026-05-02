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
                        this.drawBlock(this.gameCtx, col, row, this.game.grid[row][col]);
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
        let color = theme && theme[piece.type] ? theme[piece.type] : piece.color;
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(this.gameCtx, piece.x+col, piece.y+row, color);
                }
            }
        }
        // Ghost piece
        if (!this.game.gameOver && typeof this.game.ghostPiece === 'function'){
            let ghost = this.game.ghostPiece();
            if (ghost) {
                let ghostColor = theme && theme.ghost ? theme.ghost : 'rgba(255,255,255,0.18)';
                for (let row = 0; row < ghost.shape.length; row++) {
                    for (let col = 0; col < ghost.shape[row].length; col++) {
                        if (ghost.shape[row][col]) {
                            this.drawBlock(this.gameCtx, ghost.x+col, ghost.y+row, ghostColor);
                        }
                    }
                }
            }
        }
    }
    drawNext() {
        this.nextCtx.clearRect(0,0,this.nextCanvas.width,this.nextCanvas.height);
        if (!this.game.nextPiece) return;
        const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
        let piece = this.game.nextPiece;
        let cols = piece.shape[0].length;
        let rows = piece.shape.length;
        let blockSize = Math.floor(this.nextCanvas.height / 5);
        let offsetX = Math.floor((this.nextCanvas.width - cols * blockSize)/2);
        let offsetY = Math.floor((this.nextCanvas.height - rows * blockSize)/2);
        let color = theme && theme[piece.type] ? theme[piece.type] : piece.color;
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(this.nextCtx, col, row, color, blockSize);
                }
            }
        }
    }
    drawAll() {
        this.drawGrid();
        this.drawPiece();
        this.drawNext();
    }
    drawGarbageBars() {
        // (existing logic) - left as is
    }
    drawComboEffect() {
        // (existing logic) - left as is
    }
}
if (typeof window !== 'undefined') {
    window.Renderer = Renderer;
}
