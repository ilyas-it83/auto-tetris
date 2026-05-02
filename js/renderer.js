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
    drawBlock(ctx, x, y, color, size = this.blockSize, opacity = 1.0) {
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.fillStyle = color ? color : '#444';
        ctx.fillRect(x * size, y * size, size, size);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x * size, y * size, size, size);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(x * size + 2, y * size + 2, size / 3, size / 3);
        ctx.restore();
    }
    drawGrid() {
        const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
        const boardBg = theme && theme.boardBg ? theme.boardBg : '#000';
        this.gameCtx.fillStyle = boardBg;
        this.gameCtx.fillRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);

        // ----------- INVISIBLE MODE SUPPORT -----------
        let invisibleMode = this.game.invisibleMode;
        let settings = this.game.getInvisibleModeSettings ? this.game.getInvisibleModeSettings() : { visible: true };
        let showGhostPiece = (this.game.getGhostEnabled ? this.game.getGhostEnabled() : true);

        // Draw locked/placed pieces
        for (let row = 0; row < this.game.rows; row++) {
            for (let col = 0; col < this.game.cols; col++) {
                let cell = this.game.grid[row][col];
                if (cell) {
                    // Determine visibility/opacity
                    let isFallingPieceCell = false;
                    if (this.game.currentPiece) {
                        for (let crow = 0; crow < this.game.currentPiece.shape.length; crow++) {
                            for (let ccol = 0; ccol < this.game.currentPiece.shape[crow].length; ccol++) {
                                let gx = this.game.currentPiece.x + ccol;
                                let gy = this.game.currentPiece.y + crow;
                                if (gx === col && gy === row && this.game.currentPiece.shape[crow][ccol]) {
                                    isFallingPieceCell = true;
                                }
                            }
                        }
                    }
                    if (isFallingPieceCell) continue; // falling piece drawn after
                    // Visibility logic
                    let visibility = { visible: true, opacity: 1.0 };
                    if (this.game.getCellVisibility) {
                        visibility = this.game.getCellVisibility(row, col);
                    }
                    if (visibility.visible && visibility.opacity > 0) {
                        let color = cell;
                        if (typeof window !== 'undefined' && window.TetrisTheme) {
                            let t = window.TetrisTheme.currentTheme();
                            let key = findPieceColorKey(color, t);
                            if (t && t.pieceColors && key in t.pieceColors) color = t.pieceColors[key];
                        }
                        this.drawBlock(this.gameCtx, col, row, color, this.blockSize, visibility.opacity);
                    }
                }
            }
        }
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
        this.drawGarbageBars && this.drawGarbageBars();
        if (typeof this.drawComboEffect === 'function') {
            this.drawComboEffect();
        }
        if (theme && theme.boardFg) {
            this.gameCtx.strokeStyle = theme.boardFg;
            this.gameCtx.strokeRect(0, 0, this.game.blockSize * this.game.cols, this.game.blockSize * this.game.rows);
        }

        // ----------- Draw current falling piece, always visible! -----------
        if (this.game.currentPiece) {
            for (let row = 0; row < this.game.currentPiece.shape.length; row++) {
                for (let col = 0; col < this.game.currentPiece.shape[row].length; col++) {
                    if (this.game.currentPiece.shape[row][col]) {
                        let gx = this.game.currentPiece.x + col;
                        let gy = this.game.currentPiece.y + row;
                        if (gy >= 0 && gx >= 0 && gx < this.game.cols && gy < this.game.rows) {
                            let color = this.game.currentPiece.color;
                            if (typeof window !== 'undefined' && window.TetrisTheme) {
                                let t = window.TetrisTheme.currentTheme();
                                let key = findPieceColorKey(color, t);
                                if (t && t.pieceColors && key in t.pieceColors) color = t.pieceColors[key];
                            }
                            this.drawBlock(this.gameCtx, gx, gy, color, this.blockSize, 1.0);
                        }
                    }
                }
            }
        }
        // ----------- Draw ghost piece, if enabled -----------
        if (showGhostPiece && this.game.currentPiece) {
            let ghost = this.computeGhostPiece();
            if (ghost) {
                let color = this.game.currentPiece.color;
                if (typeof window !== 'undefined' && window.TetrisTheme) {
                    let t = window.TetrisTheme.currentTheme();
                    let key = findPieceColorKey(color, t);
                    if (t && t.pieceColors && key in t.pieceColors) color = t.pieceColors[key];
                }
                for (let row = 0; row < ghost.shape.length; row++) {
                    for (let col = 0; col < ghost.shape[row].length; col++) {
                        if (ghost.shape[row][col]) {
                            let gx = ghost.x + col;
                            let gy = ghost.y + row;
                            if (gy >= 0 && gx >= 0 && gx < this.game.cols && gy < this.game.rows) {
                                this.drawBlock(this.gameCtx, gx, gy, color, this.blockSize, 0.35);
                            }
                        }
                    }
                }
            }
        }
    }
    computeGhostPiece() {
        // Returns a ghost piece object at lowest possible y for current piece
        let piece = this.game.currentPiece;
        if (!piece) return null;
        let testPiece = JSON.parse(JSON.stringify(piece));
        while (!this.game.collisionForPiece(testPiece, 0, 1)) {
            testPiece.y++;
        }
        return testPiece;
    }

    // ... rest of the renderer ...
}

// Helper used by themes above
function findPieceColorKey(color, theme) {
    if (!theme || !theme.pieceColors) return color;
    for (let key in theme.pieceColors) {
        if (theme.pieceColors[key] === color) return key;
    }
    return color;
}
