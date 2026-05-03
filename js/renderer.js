// renderer.js
// Util: Safely find a piece color key from theme object
function findPieceColorKey(color, theme) {
    if (!theme || !theme.pieceColors) return color;
    for (let key in theme.pieceColors) {
        if (theme.pieceColors[key] === color)
            return key;
    }
    return color;
}

class Renderer {
    constructor(gameCanvas, nextCanvas, game) {
        this.gameCanvas = gameCanvas;
        this.nextCanvas = nextCanvas;
        this.gameCtx = gameCanvas.getContext('2d');
        this.nextCtx = nextCanvas.getContext('2d');
        this.game = game;
        this.blockSize = game.blockSize;
    }

    drawBlock(ctx, x, y, color, size) {
        if (typeof size === 'undefined') size = this.blockSize;
        ctx.fillStyle = color ? color : '#444';
        ctx.fillRect(x * size, y * size, size, size);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x * size, y * size, size, size);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(x * size + 2, y * size + 2, size / 3, size / 3);
    }

    drawGrid() {
        const theme = (typeof window !== 'undefined' && window.TetrisTheme && typeof window.TetrisTheme.currentTheme === 'function') ? window.TetrisTheme.currentTheme() : null;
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
                        if (typeof window !== 'undefined' && window.TetrisTheme && typeof window.TetrisTheme.currentTheme === 'function') {
                            let t = window.TetrisTheme.currentTheme();
                            let key = findPieceColorKey(color, t);
                            if (t && t.pieceColors && key in t.pieceColors) color = t.pieceColors[key];
                        }
                        this.drawBlock(this.gameCtx, col, row, color);
                    }
                }
            }
        }
        if (this.game.garbageRisingEvent && this.game.garbageRiseRows && this.game.garbageRiseRows.length > 0) {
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

    drawGarbageBars() {
        // Side UI for garbage sent/received (e.g. thin red/yellow bars)
        if (!this.game) return;
        let barW = 8, margin = 4;
        let h = this.gameCanvas.height;
        let ctx = this.gameCtx;
        // Incoming
        if (this.game.visualIncomingGarbage > 0) {
            ctx.save();
            ctx.globalAlpha = 0.9;
            ctx.fillStyle = '#f55';
            let inH = h * (this.game.visualIncomingGarbage / this.game.rows);
            ctx.fillRect(this.gameCanvas.width - barW - margin, h - inH, barW, inH);
            ctx.restore();
        }
        // Outgoing
        if (this.game.visualOutgoingGarbage > 0) {
            ctx.save();
            ctx.globalAlpha = 0.9;
            ctx.fillStyle = '#ffd600';
            let outH = h * (this.game.visualOutgoingGarbage / this.game.rows);
            ctx.fillRect(margin, h - outH, barW, outH);
            ctx.restore();
        }
    }

    drawNextPiece() {
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        if (!this.game.nextPiece) return;
        let shape = this.game.nextPiece.shape;
        let color = this.game.nextPiece.color;
        const theme = (typeof window !== 'undefined' && window.TetrisTheme && typeof window.TetrisTheme.currentTheme === 'function') ? window.TetrisTheme.currentTheme() : null;
        if (theme && theme.pieceColors) {
            let key = findPieceColorKey(color, theme);
            if (key in theme.pieceColors) color = theme.pieceColors[key];
        }
        let size = this.blockSize;
        let pieceRows = shape.length,
            pieceCols = shape[0].length;
        // Center next piece
        let offsetX = Math.floor((this.nextCanvas.width / size - pieceCols) / 2);
        let offsetY = Math.floor((this.nextCanvas.height / size - pieceRows) / 2);
        for (let row = 0; row < pieceRows; row++) {
            for (let col = 0; col < pieceCols; col++) {
                if (shape[row][col]) {
                    this.drawBlock(this.nextCtx, col + offsetX, row + offsetY, color, size);
                }
            }
        }
    }

    drawComboEffect() {
        if (!this.game) return;
        const el = (typeof document !== 'undefined') ? document.getElementById('combo-effect') : null;
        if (!el) return;
        if (this.game.comboDisplayText && this.game.comboDisplayTimer > 0) {
            el.innerHTML = this.game.comboDisplayText;
            el.style.display = 'block';
            el.className = 'combo-pop';
        } else {
            el.style.display = 'none';
        }
    }
}
// For non-module browser and Node.js usage
if (typeof window !== 'undefined') {
    window.Renderer = Renderer;
    window.findPieceColorKey = findPieceColorKey;
} else if(typeof module !== 'undefined' && module.exports) {
    module.exports = Renderer;
    module.exports.findPieceColorKey = findPieceColorKey;
}
