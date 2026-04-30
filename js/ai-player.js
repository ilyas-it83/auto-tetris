/*
 * AIPlayer.js
 * Implements Tetris AI heuristics including aggregate height penalty
 */
class AIPlayer {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        // Weight for aggregate height, can be tuned in [-0.5, -1.0]
        this.aggregateHeightWeight = -0.8; // Default, can be tuned
        this.lastAggregateHeight = 0;
        this.lastScore = 0;
        this.lastWeightUsed = this.aggregateHeightWeight;
    }

    enable() {
        this.enabled = true;
    }
    disable() {
        this.enabled = false;
    }

    // Helper to calculate aggregate height from a board
    computeAggregateHeight(grid) {
        let heights = Array(this.game.cols).fill(0);
        for (let col = 0; col < this.game.cols; col++) {
            for (let row = 0; row < this.game.rows; row++) {
                if (grid[row][col]) {
                    heights[col] = this.game.rows - row;
                    break;
                }
            }
        }
        let agg = heights.reduce((a, b) => a + b, 0);
        return agg;
    }

    // AI evaluation function, now includes aggregate height penalty
    evaluatePosition(testGrid, weightOverride) {
        let score = 0;
        let holes = 0;
        let heights = new Array(this.game.cols).fill(0);
        let completedLines = 0;

        // Calculate heights for each column
        for (let col = 0; col < this.game.cols; col++) {
            for (let row = 0; row < this.game.rows; row++) {
                if (testGrid[row][col]) {
                    heights[col] = this.game.rows - row;
                    break;
                }
            }
        }

        // Count holes
        for (let col = 0; col < this.game.cols; col++) {
            let blockFound = false;
            for (let row = 0; row < this.game.rows; row++) {
                if (testGrid[row][col]) {
                    blockFound = true;
                } else if (blockFound && !testGrid[row][col]) {
                    holes++;
                }
            }
        }

        // Count completed lines
        for (let row = 0; row < this.game.rows; row++) {
            if (testGrid[row].every(cell => cell !== 0)) {
                completedLines++;
            }
        }

        // Calculate bumpiness
        let bumpiness = 0;
        for (let col = 0; col < this.game.cols - 1; col++) {
            bumpiness += Math.abs(heights[col] - heights[col + 1]);
        }

        // Calculate aggregate height
        let aggregateHeight = heights.reduce((a, b) => a + b, 0);
        this.lastAggregateHeight = aggregateHeight;

        // Use override if doing A/B test
        let weight = typeof weightOverride === 'number' ? weightOverride : this.aggregateHeightWeight;
        this.lastWeightUsed = weight;

        // Heuristic weights
        score -= holes * 50;
        score -= bumpiness * 10;
        score -= aggregateHeight * weight; // Aggregate height penalty
        score += completedLines * 100;

        this.lastScore = score;
        return score;
    }

    // Find best move; optionally do A/B tests with different aggregate height weights
    findBestMove(weightOverride) {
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
                // Make a copy of the board
                const testGrid = this.game.grid.map(row => [...row]);
                for (let row = 0; row < this.game.currentPiece.shape.length; row++) {
                    for (let col = 0; col < this.game.currentPiece.shape[row].length; col++) {
                        if (this.game.currentPiece.shape[row][col]) {
                            const gridX = this.game.currentPiece.x + col;
                            const gridY = this.game.currentPiece.y + row;
                            if (gridY >= 0 && gridY < this.game.rows && gridX >= 0 && gridX < this.game.cols) {
                                testGrid[gridY][gridX] = 1;
                            }
                        }
                    }
                }
                const score = this.evaluatePosition(testGrid, weightOverride);
                if (score > bestScore) {
                    bestScore = score;
                    bestMove = {
                        rotation: rotation,
                        x: x,
                        score: score,
                        aggregateHeight: this.lastAggregateHeight,
                        weightUsed: this.lastWeightUsed
                    };
                }
            }
        }
        this.game.currentPiece = JSON.parse(JSON.stringify(originalPiece));
        return bestMove;
    }

    // Moves piece to best position found
    makeMove(weightOverride) {
        if (!this.enabled || !this.game.currentPiece) return;
        // Find best move
        const move = this.findBestMove(weightOverride);
        if (!move) return;
        // Rotate to target rotation
        for (let r = 0; r < move.rotation; r++) {
            this.game.rotate();
        }
        this.game.currentPiece.x = move.x;
        // Drop piece
        while (!this.game.collision(0, 1)) {
            this.game.currentPiece.y++;
        }
        // Lock piece
        this.game.lockPiece();
    }

    // API: Tune aggregate height weight and document optimal value
    setAggregateHeightWeight(weight) {
        this.aggregateHeightWeight = weight;
    }

    // API: Returns last aggregate height used in evaluation
    getLastAggregateHeight() {
        return this.lastAggregateHeight;
    }
    // API: Returns last weight value used
    getLastWeightUsed() {
        return this.lastWeightUsed;
    }
    // API: Returns last score
    getLastScore() {
        return this.lastScore;
    }

    // Experimental: A/B test by playing games with different weights
    static runABTest(gameFactory, weights, numGamesPerWeight = 5) {
        const results = [];
        for (let weight of weights) {
            let scores = [];
            for (let i = 0; i < numGamesPerWeight; i++) {
                const game = gameFactory();
                const ai = new AIPlayer(game);
                ai.setAggregateHeightWeight(weight);
                ai.enable();
                let turns = 0;
                while (!game.gameOver && turns < 1000) { // Limit turns
                    if (!game.currentPiece) {
                        game.spawnPiece();
                    }
                    ai.makeMove();
                    turns++;
                }
                scores.push(game.score);
            }
            results.push({ weight, scores, avgScore: scores.reduce((a,b)=>a+b,0)/scores.length });
        }
        return results;
    }
}
