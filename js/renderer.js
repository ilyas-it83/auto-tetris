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
        // Draw incoming/outgoing garbage visual bar
        this.drawGarbageBars();
        // Combo visual/audio feedback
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
        let col = this.game.currentPiece.color;
        let shape = this.game.currentPiece.shape;
        let ox = this.game.currentPiece.x;
        let oy = this.game.currentPiece.y;
        for (let row = 0; row < shape.length; row++) {
            for (let c = 0; c < shape[row].length; c++) {
                if (shape[row][c]) {
                    let x = ox + c;
                    let y = oy + row;
                    if (y >= 0 && y < this.game.rows && x >= 0 && x < this.game.cols) {
                        this.drawBlock(this.gameCtx, x, y, col);
                    }
                }
            }
        }
    }
    drawNextPiece() {
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        if (!this.game.nextPiece) return;
        let shape = this.game.nextPiece.shape;
        let color = this.game.nextPiece.color;
        let size = this.blockSize - 6;
        let px = Math.floor((this.nextCanvas.width/this.blockSize - shape[0].length)/2);
        let py = Math.floor((this.nextCanvas.height/this.blockSize - shape.length)/2);
        for (let row = 0; row < shape.length; row++) {
            for (let c = 0; c < shape[row].length; c++) {
                if (shape[row][c]) {
                    this.drawBlock(this.nextCtx, px+c, py+row, color, size);
                }
            }
        }
    }
    drawGarbageBars() {
        // Draw red bar on the right edge of the game area for incoming garbage
        if (this.game.visualIncomingGarbage > 0) {
            let barW = 8;
            let h = this.gameCanvas.height;
            let maxLines = Math.max(8,this.game.rows);
            let heightPerLine = h / maxLines;
            let barLen = this.game.visualIncomingGarbage * heightPerLine;
            this.gameCtx.save();
            this.gameCtx.globalAlpha = 0.84;
            this.gameCtx.fillStyle = this.game.incomingGarbageBarColor;
            this.gameCtx.fillRect(this.gameCanvas.width-barW, h-barLen, barW, barLen);
            // Outline
            this.gameCtx.strokeStyle = '#fff';
            this.gameCtx.lineWidth = 2;
            this.gameCtx.strokeRect(this.gameCanvas.width-barW, h-barLen, barW, barLen);
            this.gameCtx.restore();
        }
        // Draw outgoing garbage notification (above board, quick fade)
        if (this.game.garbageNotify && this.game.garbageNotify.timer > 0) {
            let midX = Math.round(this.gameCanvas.width/2);
            let txt = "";
            if (this.game.garbageNotify.sent>0) txt = "+"+this.game.garbageNotify.sent+" 🠕";
            if (this.game.garbageNotify.received>0) txt += "  -"+this.game.garbageNotify.received+" 🠗";
            this.gameCtx.save();
            this.gameCtx.font = 'bold 20px Arial';
            this.gameCtx.textAlign = 'center';
            this.gameCtx.globalAlpha = 0.74;
            this.gameCtx.fillStyle = '#ff3030';
            this.gameCtx.fillText(txt, midX, 32);
            this.gameCtx.restore();
            this.game.garbageNotify.timer--;
        }
    }
    drawComboEffect() {
        let elem = document.getElementById('combo-effect');
        if (!elem) return;
        if (this.game.comboCounter > 1) {
            elem.style.display = 'block';
            elem.className = 'combo-pop';
            elem.style.color = '#ffd700';
            elem.textContent = `COMBO x${this.game.comboCounter}!`;
        } else {
            elem.style.display = 'none';
        }
    }
}
if (typeof module !== 'undefined' && module.exports) module.exports = Renderer;
if (typeof window !== 'undefined') window.Renderer = Renderer;
