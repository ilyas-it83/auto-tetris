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
        this.comboEffectShowTimer = 0; // For visual combo feedback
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

    // --- Combo Effect ---
    displayComboEffect() {
        const combo = this.game.comboCounter;
        const lastCombo = this.game.lastComboWas;
        const effectType = this.game.comboEffectType;
        const effectTimer = this.game.comboEffectTimer;
        let gameContainer = null;
        let effectDiv = null;
        if (typeof document !== 'undefined' && document.getElementById('game-canvas')) {
            gameContainer = document.getElementById('game-canvas').parentNode;
            effectDiv = document.getElementById('combo-effect');
        }
        if (!effectDiv) return;
        if (effectType === 'combo' && effectTimer > 0 && lastCombo > 0) {
            effectDiv.style.display = 'block';
            effectDiv.innerHTML =
                `<span style='color:#ffd700;'>COMBO <span style='color:#00ffa0;'>${lastCombo}</span>!</span>`;
            effectDiv.style.textShadow = '0 0 18px #fff700, 2px 2px 12px #333';
            if (lastCombo === 1) effectDiv.innerHTML += ' <span style="font-size:0.65em;color:#fff">+50</span>';
            else if (lastCombo === 2) effectDiv.innerHTML += ' <span style="font-size:0.65em;color:#fff">+100</span>';
            else if (lastCombo >= 3) effectDiv.innerHTML += ' <span style="font-size:0.65em;color:#fff">+150</span>';
        } else if (effectType === 'break' && effectTimer > 0) {
            effectDiv.style.display = 'block';
            effectDiv.innerHTML = '<span style="color:#ff7070">Combo Broken!</span>';
            effectDiv.style.textShadow = '0 0 16px #bc4848, 2px 2px 12px #222';
        } else {
            effectDiv.style.display = 'none';
        }
    }
}

if (typeof window !== 'undefined') {
    window.Renderer = Renderer;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        Renderer
    };
}
