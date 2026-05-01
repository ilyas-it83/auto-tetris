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
        this.comboEffectShowTimer = 0;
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

    renderGarbageRise() {
        // ... Placeholder for existing garbage rise animation ...
    }

    drawIncomingGarbageBar() {
        // ... Placeholder ...
    }

    drawOutgoingGarbageBar() {
        // ... Placeholder ...
    }

    drawGarbageNotifications() {
        // ... Placeholder ...
    }

    // Add combo visual feedback
    drawComboEffect() {
        if (!this.game) return;
        const comboDiv = document.getElementById('combo-effect');
        if (!comboDiv) return;
        if (this.game.comboEffectTimer > 0 && this.game.comboMilestone && this.game.comboCounter > 1) {
            let msg = '';
            let color = '#ffd700';
            if (this.game.comboCounter === 2) { msg = 'Double Combo!'; color = '#27ffae'; }
            else if (this.game.comboCounter === 3) { msg = 'Triple Combo!'; color = '#00ceff'; }
            else if (this.game.comboCounter > 3) { msg = this.game.comboCounter + ' Combo!'; color = '#fffd73'; }
            else { msg = 'Combo!'; }
            comboDiv.textContent = msg;
            comboDiv.style.color = color;
            comboDiv.style.display = 'block';
            comboDiv.style.opacity = Math.max(0, this.game.comboEffectTimer / 42);
        } else if (this.game.comboEffectTimer > 0 && this.game.comboBreak) {
            comboDiv.textContent = 'Combo Break!';
            comboDiv.style.color = '#ff4422';
            comboDiv.style.display = 'block';
            comboDiv.style.opacity = Math.max(0, this.game.comboEffectTimer / 32);
        } else {
            comboDiv.style.display = 'none';
        }
    }

    drawComboBox() {
        // Updated by main.js with right value, nothing to do here (DOM update)
    }

    updateUI() {
        // Redraw primary game view
        this.drawGrid();
        this.drawGhost();
        this.drawPiece();
        // Draw combo effects over game
        this.drawComboEffect();
    }

    updateNext() {
        // ... existing ...
    }
}
