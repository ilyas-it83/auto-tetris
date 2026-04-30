// js/ai-player.js
class AIPlayer {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        this.bumpinessWeight = -0.5; // Tunable: recommend -0.3 to -0.7
        this.debug = false;
        // Store last evaluated bumpiness for debug visualization
        this.lastBumpiness = 0;
        this.lastHeights = null;
    }

    enable() {
        this.enabled = true;
    }

    disable() {
        this.enabled = false;
    }

    setDebug(debugMode) {
        this.debug = !!debugMode;
    }

    setBumpinessWeight(weight) {
        this.bumpinessWeight = weight;
    }

    // Calculate the heights of each column
    getColumnHeights(grid) {
        let heights = new Array(this.game.cols).fill(0);
        for (let col = 0; col < this.game.cols; col++) {
            for (let row = 0; row < this.game.rows; row++) {
                if (grid[row][col]) {
                    heights[col] = this.game.rows - row;
                    break;
                }
            }
        }
        return heights;
    }

    // Acceptance criteria: sum(|height[i] - height[i+1]|)
    calculateBumpiness(heights) {
        let bumpiness = 0;
        for (let i = 0; i < heights.length - 1; i++) {
            bumpiness += Math.abs(heights[i] - heights[i + 1]);
        }
        return bumpiness;
    }

    evaluatePosition(testGrid) {
        let score = 0;
        let holes = 0;
        let completedLines = 0;

        // Heights and bumpiness
        let heights = this.getColumnHeights(testGrid);
        let bumpiness = this.calculateBumpiness(heights);

        // Visualize/select bumpiness for debug if evaluating real move
        if (this.debug) {
            this.lastBumpiness = bumpiness;
            this.lastHeights = heights.slice();
        }

        // Calculate holes (cells with a block above that are empty)
        for (let col = 0; col < this.game.cols; col++) {
            let blockFound = false;
            for (let row = 0; row < this.game.rows; row++) {
                if (testGrid[row][col]) {
                    blockFound = true;
                } else if (blockFound) {
                    holes++;
                }
            }
        }

        // Completed lines
        for (let row = 0; row < this.game.rows; row++) {
            if (testGrid[row].every(cell => cell !== 0)) {
                completedLines++;
            }
        }

        // Add other heuristics (avg height for stability, etc.)
        const avgHeight = heights.reduce((a, b) => a + b, 0) / heights.length;

        // ---- Heuristic weights (tweak as desired) ----
        score -= holes * 50;
        score += completedLines * 100;
        score -= avgHeight * 5;
        // ---- Bumpiness uses tunable negative weight ----
        score += this.bumpinessWeight * bumpiness;

        return score;
    }

    // This is left unchanged (for backward-compat)
    findBestMove() {
        if (!this.game.currentPiece || !this.enabled) return null;

        let bestScore = -Infinity;
        let bestMove = null;
        const originalPiece = JSON.parse(JSON.stringify(this.game.currentPiece));

        for (let rotation = 0; rotation < 4; rotation++) {
            for (let x = -2; x < this.game.cols + 2; x++) {
                this.game.currentPiece = JSON.parse(JSON.stringify(originalPiece));
                for (let r = 0; r < rotation; r++) {
                    this.game.rotate();
                }
                this.game.currentPiece.x = x;
                this.game.currentPiece.y = 0;
                if (this.game.collision()) continue;
                while (!this.game.collision(0, 1)) {
                    this.game.currentPiece.y++;
                }
                const testGrid = this.game.grid.map(row => [...row]);
                for (let row = 0; row < this.game.currentPiece.shape.length; row++) {
                    for (let col = 0; col < this.game.currentPiece.shape[row].length; col++) {
                        if (this.game.currentPiece.shape[row][col]) {
                            const gridX = this.game.currentPiece.x + col;
                            const gridY = this.game.currentPiece.y + row;
                            if (
                                gridY >= 0 && gridY < this.game.rows &&
                                gridX >= 0 && gridX < this.game.cols
                            ) {
                                testGrid[gridY][gridX] = this.game.currentPiece.type;
                            }
                        }
                    }
                }
                // Use regular eval unless debugging
                let curScore;
                if (this.debug) {
                    curScore = this.evaluatePosition(testGrid);
                } else {
                    // Reset debug visualization values
                    this.lastBumpiness = null;
                    this.lastHeights = null;
                    curScore = this.evaluatePosition(testGrid);
                }
                if (curScore > bestScore) {
                    bestScore = curScore;
                    bestMove = { rotation, x };
                }
            }
        }

        // Restore original state
        this.game.currentPiece = JSON.parse(JSON.stringify(originalPiece));
        return bestMove;
    }

    makeMove() {
        if (!this.enabled || this.game.gameOver || !this.game.currentPiece) return;
        // In debug, always recalculate with visual info on last move
        const move = this.findBestMove();
        if (!move) return;
        // Apply best move found:
        // Rotate to correct orientation
        for (let i = 0; i < move.rotation; i++) {
            this.game.rotate();
        }
        // Move left/right to x position
        while (this.game.currentPiece.x < move.x) {
            this.game.move(1);
        }
        while (this.game.currentPiece.x > move.x) {
            this.game.move(-1);
        }
        // Drop piece
        while (!this.game.collision(0, 1)) {
            this.game.currentPiece.y++;
        }
        this.game.lockPiece();
    }

    // Debug rendering of bumpiness: overlay lines/values on game board
    renderDebugBumpiness(ctx, cellSize) {
        if (!this.debug || !this.lastHeights) return;
        ctx.save();
        ctx.font = `${Math.floor(cellSize * 0.7)}px Arial`;
        ctx.fillStyle = '#0ff';
        ctx.strokeStyle = '#0ff';
        ctx.globalAlpha = 0.85;

        // Draw vertical bars per column
        for (let col = 0; col < this.lastHeights.length; col++) {
            let topY = (this.game.rows - this.lastHeights[col]) * cellSize;
            ctx.beginPath();
            ctx.moveTo(col * cellSize + cellSize / 2, this.game.rows * cellSize);
            ctx.lineTo(col * cellSize + cellSize / 2, topY);
            ctx.stroke();
            // Draw height value on top
            ctx.fillText(
                this.lastHeights[col],
                col * cellSize + 3,
                topY + 14
            );
        }
        // Draw bumpiness value at the top left
        ctx.globalAlpha = 1.0;
        ctx.fillStyle = '#ff0';
        ctx.font = `${Math.floor(cellSize * 0.8)}px Arial bold`;
        ctx.fillText(
            `Bumpiness: ${this.lastBumpiness}`,
            4,
            22
        );
        ctx.restore();
    }
}
