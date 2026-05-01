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
        this.nextCtx.fillStyle = '#000';
        this.nextCtx.fillRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        const piece = this.game.nextPiece;
        if (!piece) return;
        // Centering piece
        let offsetX = Math.floor((this.nextCanvas.width / this.blockSize - piece.shape[0].length) / 2);
        let offsetY = Math.floor((this.nextCanvas.height / this.blockSize - piece.shape.length) / 2);
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(
                        this.nextCtx,
                        col + offsetX,
                        row + offsetY,
                        piece.color,
                        this.blockSize
                    );
                }
            }
        }
    }

    drawIncomingGarbageBar() {
        // ...
    }

    render() {
        this.drawGrid();
        this.drawGhost();
        this.drawPiece();
        this.drawNextPiece();
        this.renderComboEffect();
    }

    renderComboEffect() {
        const comboEffectDiv = document.getElementById('combo-effect');
        if (!comboEffectDiv) return;
        if (this.game.comboEffectTimer > 0) {
            comboEffectDiv.style.display = 'block';
            comboEffectDiv.style.position = 'absolute';
            comboEffectDiv.style.left = '0';
            comboEffectDiv.style.top = '0';
            comboEffectDiv.style.width = this.gameCanvas.width + 'px';
            comboEffectDiv.style.height = this.gameCanvas.height + 'px';
            comboEffectDiv.style.zIndex = 10;
            comboEffectDiv.style.pointerEvents = 'none';
            comboEffectDiv.style.textAlign = 'center';
            comboEffectDiv.style.fontSize = '3em';
            comboEffectDiv.style.fontWeight = 'bold';
            comboEffectDiv.style.color = '#ffd700';
            comboEffectDiv.style.textShadow = '2px 2px 8px #222';
            comboEffectDiv.style.opacity = Math.max(0.2, this.game.comboEffectTimer / 32);
            let comboText = '';
            if (this.game.comboEffectType === 'combo2') {
                comboText = 'Double Combo!';
            } else if (this.game.comboEffectType === 'combo3') {
                comboText = 'Combo x' + this.game.comboCounter + '!';
            } else if (this.game.comboEffectType === 'combo1') {
                comboText = 'Combo!';
            } else if (this.game.comboEffectType === 'break') {
                comboText = 'Combo Broken';
                comboEffectDiv.style.color = '#ff3333';
            }
            comboEffectDiv.innerHTML = comboText;
            if (this.game.comboMilestone && this.game.comboEffectTimer === 32) {
                // Play sound
                const sound = document.getElementById('combo-sound');
                if (sound) {
                    sound.currentTime = 0;
                    sound.play();
                }
            }
            this.game.comboEffectTimer--;
        } else {
            comboEffectDiv.style.display = 'none';
            comboEffectDiv.innerHTML = '';
        }
    }

    updateStats() {
        document.getElementById("score").textContent = this.game.score;
        document.getElementById("lines").textContent = 'Lines: ' + this.game.lines;
        document.getElementById("level").textContent = 'Level: ' + this.game.level;
        document.getElementById("combo").textContent = this.game.comboCounter;
        document.getElementById("max-combo").textContent = 'Max Combo: ' + this.game.maxCombo;
    }
}
