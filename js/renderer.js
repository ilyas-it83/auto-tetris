class Renderer {
    constructor(gameCanvas, nextCanvas, game) {
        this.gameCanvas = gameCanvas;
        this.nextCanvas = nextCanvas;
        this.gameCtx = gameCanvas.getContext('2d');
        this.nextCtx = nextCanvas.getContext('2d');
        this.game = game;
        this.blockSize = game.blockSize;
        this.garbageAnimY = null;
        this.comboFlashFrame = 0; // for flashing combo messages
        // Combo panel creation
        if (!document.getElementById('combo-display')) {
            const comboDiv = document.createElement('div');
            comboDiv.classList.add('combo-fx');
            comboDiv.id = 'combo-display';
            comboDiv.style.position = 'absolute';
            comboDiv.style.left = this.gameCanvas.offsetLeft + this.gameCanvas.width / 2 - 60 + 'px';
            comboDiv.style.top = this.gameCanvas.offsetTop + this.gameCanvas.height / 4 + 'px';
            comboDiv.style.pointerEvents = 'none';
            comboDiv.style.fontSize = '2em';
            comboDiv.style.textShadow = '2px 2px 2px #000,0 0 10px #ffd80080';
            comboDiv.style.zIndex = 100;
            comboDiv.style.display = 'none';
            document.body.appendChild(comboDiv);
        }
        if (!document.getElementById('combo-audio')) {
            const audio = document.createElement('audio');
            audio.id = 'combo-audio';
            // a short beep for feedback -- default src, can be adjusted
            audio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YYwAAACAgICAAAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgAAA=';
            document.body.appendChild(audio);
        }
    }

    drawBlock(ctx, x, y, color, size = this.blockSize) {
        ctx.fillStyle = color;
        ctx.fillRect(x * size, y * size, size, size);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x * size, y * size, size, size);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.fillRect(x * size + 2, y * size + 2, size / 3, size / 3);
    }

    drawGrid() {
        this.gameCtx.fillStyle = '#000';
        this.gameCtx.fillRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        for (let row = 0; row < this.game.rows; row++) {
            for (let col = 0; col < this.game.cols; col++) {
                if (this.game.grid[row][col]) {
                    this.drawBlock(this.gameCtx, col, row, this.game.grid[row][col]);
                }
            }
        }
        // Draw garbage rising animation
        if (this.game.garbageRisingEvent) {
            this.renderGarbageRise();
        }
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
        if (!this.game.nextPiece) return;
        const piece = this.game.nextPiece;
        const offsetX = (4 - piece.shape[0].length) / 2;
        const offsetY = (4 - piece.shape.length) / 2;
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    this.drawBlock(
                        this.nextCtx,
                        col + offsetX,
                        row + offsetY,
                        piece.color,
                        this.blockSize * 0.8
                    );
                }
            }
        }
    }

    render() {
        this.drawGrid();
        this.drawGhost();
        this.drawPiece();
        this.drawNextPiece();
        this.renderCombo();
    }

    renderCombo() {
        const combo = this.game.getCombo();
        const comboDiv = document.getElementById('combo-display');
        if (!comboDiv) return;
        // Visual: only if at least combo 2 for effect
        if (this.game.comboDisplayTime > 0 && combo > 0) {
            comboDiv.style.display = 'block';
            if (combo >= 2) {
                // Pop/shake/flash for milestone
                comboDiv.textContent = `COMBO ${combo}!`;
                comboDiv.style.color = combo >= 3 ? '#ffe154' : '#e2faff';
                comboDiv.style.transform =
                    this.game.comboVisualEffect ? 'scale(1.20)' : 'scale(1.0)';
                comboDiv.style.textShadow = '0 0 20px #ff0, 2px 2px 2px #111';
            } else {
                comboDiv.textContent = '+' + (this.game.comboBonus || 0) + ' pts';
                comboDiv.style.color = '#21ed65';
                comboDiv.style.textShadow = '2px 2px 2px #000';
                comboDiv.style.transform = 'scale(1.0)';
            }
            this.game.comboDisplayTime--;
            if (this.game.comboDisplayTime === 0) {
                comboDiv.style.display = 'none';
                this.game.comboVisualEffect = 0;
            }
            // Play sound on milestone if pending
            if (this.game.comboAudioPending && combo >= 2) {
                const audio = document.getElementById('combo-audio');
                if (audio) {
                    audio.currentTime = 0;
                    audio.play();
                }
                this.game.comboAudioPending = false;
            }
        } else {
            comboDiv.style.display = 'none';
            this.game.comboVisualEffect = 0;
        }
    }

    updateStats() {
        document.getElementById('score').textContent = this.game.score;
        document.getElementById('lines').textContent = 'Lines: ' + this.game.lines;
        document.getElementById('level').textContent = 'Level: ' + this.game.level;
        // Max combo stats
        let statsPanel = document.getElementById('combo-panel-stats');
        if (!statsPanel) {
            const statsBox = document.querySelector('.stats-box');
            statsPanel = document.createElement('div');
            statsPanel.id = 'combo-panel-stats';
            statsPanel.style.margin = '6px 0';
            statsBox.appendChild(statsPanel);
        }
        statsPanel.textContent = `Max Combo: ${this.game.maxCombo || 0}`;
        // Alternatively, show current combo in info too
        let comboPanel = document.getElementById('combo-panel-current');
        if (!comboPanel) {
            const statsBox = document.querySelector('.stats-box');
            comboPanel = document.createElement('div');
            comboPanel.id = 'combo-panel-current';
            comboPanel.style.margin = '6px 0';
            statsBox.appendChild(comboPanel);
        }
        comboPanel.textContent = `Combo: ${this.game.comboCounter || 0}`;
    }
}
