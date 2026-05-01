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
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    let color = piece.color;
                    if (theme && theme.pieceColors && theme.pieceColors[piece.type]) color = theme.pieceColors[piece.type];
                    this.drawBlock(this.gameCtx, piece.x + col, piece.y + row, color);
                }
            }
        }
    }
    drawNextPiece() {
        if (!this.game.nextPiece) return;
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        const p = this.game.nextPiece;
        const size = this.blockSize;
        for (let row = 0; row < p.shape.length; row++) {
            for (let col = 0; col < p.shape[row].length; col++) {
                if (p.shape[row][col]) {
                    this.drawBlock(this.nextCtx, col + 1, row + 1, p.color, size * 0.8);
                }
            }
        }
    }
    drawGarbageBars() {
        // Garbage bar visuals can be added here if needed
        // For now nothing drawn
    }
    drawComboEffect() {
        if (typeof document === 'undefined') return;
        let effectDiv = document.getElementById('combo-effect');
        let info = this.game.getComboEffectInfo();
        if (!info) {
            if (effectDiv) effectDiv.style.display = 'none';
            return;
        }
        effectDiv.style.display = 'block';
        // Choose effect text and style based on type
        let style = '';
        let text = '';
        if (info.type === 'milestone') {
            text = `COMBO x${info.counter}!`;
            style = 'color:#ffd700;text-shadow:0 0 12px #ffd700,2px 2px 8px #222;font-size:3em;'
        } else if (info.type === 'normal') {
            text = `Combo x${info.counter}`;
            style = 'color:#00ffa0;text-shadow:0 0 8px #00ffa0,2px 2px 8px #222;font-size:2.2em;'
        } else if (info.type === 'break') {
            text = 'Combo Broken!';
            style = 'color:#fff;text-shadow:0 0 10px #e00,2px 2px 10px #000;font-size:2em;'
        }
        effectDiv.innerText = text;
        effectDiv.setAttribute('style', `display:block;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:100;pointer-events:none;${style}`);
        // Fade effect timer
        if (this.game.comboEffectTimer > 0) {
            this.game.comboEffectTimer--;
            if (this.game.comboEffectTimer <= 0) {
                effectDiv.style.display = 'none';
            }
        }
    }
    updateInfoPanel() {
        if (typeof document==='undefined') return;
        let scoreDiv = document.getElementById('score');
        if (scoreDiv) scoreDiv.innerText = this.game.score;

        let linesDiv = document.getElementById('lines');
        if (linesDiv) linesDiv.innerText = 'Lines: ' + this.game.lines;
        let levelDiv = document.getElementById('level');
        if (levelDiv) levelDiv.innerText = 'Level: ' + this.game.level;
        let comboDiv = document.getElementById('combo');
        if (comboDiv) comboDiv.innerText = this.game.comboCounter;
        let maxComboDiv = document.getElementById('max-combo');
        if (maxComboDiv) maxComboDiv.innerText = 'Max Combo: ' + this.game.maxCombo;
    }
}
if(typeof module!=="undefined") module.exports=Renderer;
else window.Renderer = Renderer;
