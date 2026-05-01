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
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(this.gameCtx, piece.x + col, piece.y + row, piece.color);
                }
            }
        }
    }
    drawNextPiece() {
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        const piece = this.game.nextPiece;
        if (!piece) return;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(this.nextCtx, col, row, piece.color, 24);
                }
            }
        }
    }
    drawGarbageBars() {
        // Incoming garbage visual: red bar
        if (this.game.visualIncomingGarbage > 0) {
            const w = this.gameCanvas.width;
            const h = 24;
            this.gameCtx.save();
            this.gameCtx.globalAlpha = 0.6;
            this.gameCtx.fillStyle = '#f55';
            const rows = this.game.visualIncomingGarbage;
            this.gameCtx.fillRect(0, this.gameCanvas.height - h - 6, w * Math.min(rows, 1), h);
            if (rows > 1) {
                this.gameCtx.fillRect(0, this.gameCanvas.height - h - 6, w, h);
                this.gameCtx.font = 'bold 1.3em Arial';
                this.gameCtx.fillStyle = '#fff';
                this.gameCtx.textAlign = 'center';
                this.gameCtx.fillText(`Incoming Garbage: ${rows}`, w/2, this.gameCanvas.height - 12);
            }
            this.gameCtx.restore();
        }
        // Outgoing garbage visual: red bar on top
        if (this.game.visualOutgoingGarbage > 0) {
            const w = this.gameCanvas.width;
            const h = 20;
            this.gameCtx.save();
            this.gameCtx.globalAlpha = 0.6;
            this.gameCtx.fillStyle = '#c11';
            this.gameCtx.fillRect(0, 0, w, h);
            this.gameCtx.font = 'bold 1.1em Arial';
            this.gameCtx.fillStyle = '#fff';
            this.gameCtx.textAlign = 'center';
            this.gameCtx.fillText(`Garbage Sent: ${this.game.visualOutgoingGarbage}`, w/2, 14);
            this.gameCtx.restore();
        }
        // Cancel notification: fade effect
        if (this.game.garbageCancelTimer > 0) {
            const w = this.gameCanvas.width;
            const h = 24;
            this.gameCtx.save();
            this.gameCtx.globalAlpha = this.game.garbageCancelTimer / 24;
            this.gameCtx.fillStyle = '#fff';
            this.gameCtx.fillRect(0, this.gameCanvas.height - h - 6, w, h);
            this.gameCtx.font = 'bold 1.2em Arial';
            this.gameCtx.fillStyle = '#ff3232';
            this.gameCtx.textAlign = 'center';
            this.gameCtx.fillText(`Garbage Canceled!`, w/2, this.gameCanvas.height - 12);
            this.gameCtx.restore();
        }
        // Garbage received notification
        if (this.game.garbageNotify.received > 0 && this.game.garbageNotify.timer > 0) {
            const w = this.gameCanvas.width;
            this.gameCtx.save();
            this.gameCtx.globalAlpha = Math.max(this.game.garbageNotify.timer / 24, 0.35);
            this.gameCtx.font = 'bold 1.2em Arial';
            this.gameCtx.fillStyle = '#ffafaf';
            this.gameCtx.textAlign = 'center';
            this.gameCtx.fillText(`Garbage Received: ${this.game.garbageNotify.received}`, w/2, this.gameCanvas.height - 38);
            this.gameCtx.restore();
        }
        // Garbage sent notification
        if (this.game.garbageNotify.sent > 0 && this.game.garbageNotify.timer > 0) {
            const w = this.gameCanvas.width;
            this.gameCtx.save();
            this.gameCtx.globalAlpha = Math.max(this.game.garbageNotify.timer / 24, 0.35);
            this.gameCtx.font = 'bold 1.2em Arial';
            this.gameCtx.fillStyle = '#ffe085';
            this.gameCtx.textAlign = 'center';
            this.gameCtx.fillText(`Garbage Sent: ${this.game.garbageNotify.sent}`, w/2, 40);
            this.gameCtx.restore();
        }
    }
    drawComboEffect() {
        if (this.game.comboEffectTimer > 0) {
            const w = this.gameCanvas.width;
            const h = this.gameCanvas.height;
            this.gameCtx.save();
            this.gameCtx.globalAlpha = Math.max(this.game.comboEffectTimer / 24, 0.35);
            this.gameCtx.font = 'bold 2.8em Arial';
            this.gameCtx.fillStyle = '#ffd700';
            this.gameCtx.textAlign = 'center';
            this.gameCtx.fillText(this.game.comboEffectType, w / 2, h / 2);
            this.gameCtx.restore();
        }
        if (this.game.comboDisplayTimer > 0) {
            const el = document.getElementById('combo-effect');
            if (el) {
                el.style.display = 'block';
                el.innerText = `${this.game.comboEffectType}`;
                el.style.opacity = Math.max(this.game.comboDisplayTimer / 24, 0.35);
            }
        } else {
            const el = document.getElementById('combo-effect');
            if (el) el.style.display = 'none';
        }
    }
}
