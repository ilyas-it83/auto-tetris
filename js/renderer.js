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
        this.gameCtx.fillStyle = '#000';
        this.gameCtx.fillRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        // Draw grid
        for (let row = 0; row < this.game.rows; row++) {
            for (let col = 0; col < this.game.cols; col++) {
                if (this.game.grid[row][col]) {
                    if (this.game.grid[row][col] === 'garbage') {
                        // Draw garbage block
                        this.drawBlock(this.gameCtx, col, row, '#990000');
                    } else {
                        this.drawBlock(this.gameCtx, col, row, this.game.grid[row][col]);
                    }
                }
            }
        }
        // Draw garbage rising animation
        if (this.game.garbageRisingEvent) {
            this.renderGarbageRise();
        }
        this.drawIncomingGarbageBar();
        this.drawOutgoingGarbageBar();
    }

    drawPiece() {
        if (!this.game.currentPiece) return;
        const piece = this.game.currentPiece;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(
                        this.gameCtx,
                        piece.x + col,
                        piece.y + row,
                        piece.color
                    );
                }
            }
        }
    }

    drawGhost() {
        if (!this.game.currentPiece) return;
        const piece = this.game.currentPiece;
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
                        piece.color
                    );
                }
            }
        }
        this.gameCtx.globalAlpha = 1.0;
    }

    drawNextPiece() {
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        let next = this.game.nextPiece;
        if (!next) return;
        let offsetX = Math.floor((this.nextCanvas.width / this.blockSize - next.shape[0].length) / 2);
        let offsetY = Math.floor((this.nextCanvas.height / this.blockSize - next.shape.length) / 2);
        for (let row = 0; row < next.shape.length; row++) {
            for (let col = 0; col < next.shape[row].length; col++) {
                if (next.shape[row][col]) {
                    this.drawBlock(this.nextCtx, offsetX + col, offsetY + row, next.color, this.blockSize);
                }
            }
        }
    }

    render() {
        this.drawGrid();
        this.drawGhost();
        this.drawPiece();
        this.drawNextPiece();
        this.drawComboEffect();
    }

    drawIncomingGarbageBar() {
        // Stub for garbage UI
    }
    drawOutgoingGarbageBar() {
        // Stub for garbage UI
    }

    // ---- COMBO UI ----
    drawComboEffect() {
        const comboDiv = document.getElementById('combo-effect');
        if (!comboDiv) return;
        if ((this.game.comboEffectType === 'combo' && this.game.comboEffectTimer > 0) ||
            (this.game.comboEffectType === 'break' && this.game.comboEffectTimer > 0)) {
            comboDiv.style.display = 'block';
            if (this.game.comboEffectType === 'combo') {
                comboDiv.innerText = (this.game.lastComboWas >= 3) ? `COMBO x${this.game.lastComboWas}!` : `Combo!`;
                comboDiv.style.color = (this.game.lastComboWas >= 3) ? '#FFD700' : '#00ffa0';
            } else if (this.game.comboEffectType === 'break') {
                comboDiv.innerText = 'Combo Broken!';
                comboDiv.style.color = '#ff3434';
            }
        } else {
            comboDiv.style.display = 'none';
        }
    }

    updateStats() {
        document.getElementById('score').innerText = this.game.score;
        document.getElementById('lines').innerText = 'Lines: ' + this.game.lines;
        document.getElementById('level').innerText = 'Level: ' + this.game.level;
        document.getElementById('combo').innerText = this.game.comboCounter;
        document.getElementById('max-combo').innerText = 'Max Combo: ' + this.game.maxCombo;
    }
}
