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
        let color = theme && theme.colors && theme.colors[piece.type] ? theme.colors[piece.type] : this.game.pieces[piece.type].color;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    let x = piece.x + col, y = piece.y + row;
                    if (y >= 0) {
                        this.drawBlock(this.gameCtx, x, y, color);
                    }
                }
            }
        }
    }
    drawNextPiece() {
        if (!this.game.nextPiece) return;
        const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
        const piece = this.game.nextPiece;
        let color = theme && theme.colors && theme.colors[piece.type] ? theme.colors[piece.type] : this.game.pieces[piece.type].color;
        const size = this.nextCanvas.width / 5;
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(this.nextCtx, col+1, row+1, color, size);
                }
            }
        }
    }
    drawGarbageBars() {
        // left as is
    }
    drawComboEffect() {
        // left as is
    }
    drawLivePreviewBoard(theme) {
        // Called by theme.js UI
        if (!this.gameCanvas) return;
        let ctx = this.gameCtx;
        ctx.save();
        ctx.clearRect(0,0,this.gameCanvas.width,this.gameCanvas.height);
        // Draw bg
        ctx.fillStyle = theme.boardBg;
        ctx.fillRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        // Draw border
        ctx.strokeStyle = theme.boardFg;
        ctx.lineWidth = 3;
        ctx.strokeRect(0,0,this.gameCanvas.width,this.gameCanvas.height);
        // Draw 7 pieces
        let offX = 14, offY = 32, block = 32, gap = 4, cidx = 0;
        Object.keys(theme.colors).forEach(type => {
            let col = cidx % 4, row = Math.floor(cidx / 4);
            ctx.fillStyle = theme.colors[type];
            let x = offX + (block+gap)*col, y = offY + (block+gap)*row;
            ctx.fillRect(x, y, block, block);
            ctx.strokeStyle = '#222';
            ctx.lineWidth = 2;
            ctx.strokeRect(x, y, block, block);
            ctx.fillStyle = '#fff8';
            ctx.fillRect(x+2, y+2, block/3, block/3);
            ctx.fillStyle = theme.colors[type];
            ctx.font = 'bold 19px Arial';
            ctx.fillText(type, x+8, y+21);
            cidx++;
        });
        ctx.restore();
    }
}
