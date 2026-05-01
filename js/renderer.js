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
        // Draw rising garbage animation, if active
        if (this.game.garbageRisingEvent && this.game.garbageRiseRows.length > 0) {
            let riseRows = this.game.garbageRiseRows.length;
            let progress = Math.max(this.game.garbageRiseTimer / 24, 0);
            for (let i = 0; i < riseRows; i++) {
                let y = this.game.rows - riseRows + i + progress * riseRows;
                for (let col = 0; col < this.game.cols; col++) {
                    if (this.game.garbageRiseRows[i][col] === 'garbage') {
                        this.drawBlock(this.gameCtx, col, y, '#990000');
                    } else {
                        // Draw hole as dark color
                        this.drawBlock(this.gameCtx, col, y, '#222');
                    }
                }
            }
        }
        // Draw incoming garbage visual bar
        this.drawGarbageBars();
        // Combo visual/audio feedback
        this.drawComboEffect();
        if (theme && theme.boardFg) {
            this.gameCtx.strokeStyle = theme.boardFg;
            this.gameCtx.lineWidth = 3;
            this.gameCtx.strokeRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        }
    }
    drawPiece() {
        if (!this.game.currentPiece) return;
        const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
        const piece = this.game.currentPiece;
        let color = piece.color;
        if (theme && theme.pieceColors && piece.type && theme.pieceColors[piece.type]) {
            color = theme.pieceColors[piece.type];
        }
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    let x = piece.x + col;
                    let y = piece.y + row;
                    if (y >= 0 && x >= 0 && x < this.game.cols && y < this.game.rows) {
                        this.drawBlock(this.gameCtx, x, y, color);
                    }
                }
            }
        }
    }
    drawNextPiece() {
        if (!this.game.nextPiece) return;
        this.nextCtx.clearRect(0,0,this.nextCanvas.width,this.nextCanvas.height);
        const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
        const piece = this.game.nextPiece;
        let color = piece.color;
        if (theme && theme.pieceColors && piece.type && theme.pieceColors[piece.type]) {
            color = theme.pieceColors[piece.type];
        }
        // Center piece
        const size = Math.min(this.nextCanvas.width, this.nextCanvas.height) / Math.max(piece.shape.length, piece.shape[0].length);
        // Draw shape in center
        let offsetX = Math.floor((this.nextCanvas.width / 2) - (piece.shape[0].length * size) / 2);
        let offsetY = Math.floor((this.nextCanvas.height / 2) - (piece.shape.length * size) / 2);
        for(let row=0;row<piece.shape.length;row++){
            for(let col=0;col<piece.shape[row].length;col++){
                if(piece.shape[row][col]){
                    this.drawBlock(this.nextCtx, col, row, color, size);
                }
            }
        }
    }
    drawGarbageBars() {
        // ... unchanged
    }
    drawComboEffect() {
        // ... unchanged
    }
}
window.Renderer = Renderer;