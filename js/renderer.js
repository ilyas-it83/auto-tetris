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

        if (this.game.garbageRisingEvent) {
            this.renderGarbageRise();
        }
        this.drawIncomingGarbageBar();
        this.drawOutgoingGarbageBar();
        this.drawGarbageNotifications();
        if (theme && theme.boardFg) {
            this.gameCtx.strokeStyle = theme.boardFg;
            this.gameCtx.lineWidth = 3;
            this.gameCtx.strokeRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        }
        // Combo visual effect overlay
        this.drawComboEffect();
    }

    drawPiece() {
        if (!this.game.currentPiece) return;
        const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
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
        // ...
    }

    drawComboEffect() {
        // Show combo overlay if active
        if (!this.game.getComboEffectType() || !this.game.getComboDisplayTimer() || this.game.getComboDisplayTimer() <= 0) {
            if (typeof document !== 'undefined') {
                let eff = document.getElementById('combo-effect');
                if (eff) eff.style.display = 'none';
            }
            return;
        }
        if (typeof document !== 'undefined') {
            let combo = this.game.getCombo();
            let effectDiv = document.getElementById('combo-effect');
            if (!effectDiv) return;
            let t = this.game.getComboEffectType();
            effectDiv.innerText = t;
            effectDiv.style.display = 'block';
            // Color/animation
            effectDiv.style.transition = 'none';
            if (combo >= 10) {
                effectDiv.style.color = '#ff6600';
                effectDiv.style.textShadow = '0 0 24px #ff0, 2px 2px 12px #fff, 2px 2px 18px #f00';
            } else if (combo >= 5) {
                effectDiv.style.color = '#ffda00';
                effectDiv.style.textShadow = '0 0 16px #fa0, 2px 2px 8px #0ff';
            } else if (combo >= 3) {
                effectDiv.style.color = '#00ffa0';
                effectDiv.style.textShadow = '0 0 8px #0fa, 1px 1px 6px #222';
            } else {
                effectDiv.style.color = '#fff';
                effectDiv.style.textShadow = '0 0 4px #fff';
            }
            // Fade out as timer ends
            let opacity = Math.max(0, Math.min(1, this.game.getComboDisplayTimer() / 800));
            effectDiv.style.opacity = opacity.toFixed(2);
        }
    }
}
