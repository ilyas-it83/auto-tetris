class AIPlayer {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        this.weights = {
            holes: -50,
            bumpiness: -10,
            avgHeight: -5,
            completedLines: 100
        };
    }
    enable() { this.enabled = true; }
    disable() { this.enabled = false; }
    setWeights(w) {
        this.weights = Object.assign({}, w);
    }
    // Evaluate the desirability of a board position
    evaluatePosition(testGrid) {
        let heights = new Array(this.game.cols).fill(0);
        let holes = 0;
        let completedLines = 0;

        // Heights: For each column, row 0 is top
        for (let col = 0; col < this.game.cols; col++) {
            for (let row = 0; row < this.game.rows; row++) {
                if (testGrid[row][col]) {
                    heights[col] = this.game.rows - row;
                    break;
                }
            }
        }

        // Holes: For each column, found block -> count zeros below as holes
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

        // Completed lines: every filled row
        for (let row = 0; row < this.game.rows; row++) {
            let full = true;
            for (let col = 0; col < this.game.cols; col++) {
                if (!testGrid[row][col]) {
                    full = false;
                    break;
                }
            }
            if (full) completedLines++;
        }

        // Bumpiness: sum of absolute differences of adjacent heights
        let bumpiness = 0;
        for (let col = 0; col < this.game.cols - 1; col++) {
            bumpiness += Math.abs(heights[col] - heights[col + 1]);
        }

        // Average height: mean of all 10 columns (even those with height 0)
        const avgHeight = heights.reduce((a, b) => a + b, 0) / heights.length;

        let score = 0;
        score += this.weights.holes * holes;
        score += this.weights.bumpiness * bumpiness;
        score += this.weights.avgHeight * avgHeight;
        score += this.weights.completedLines * completedLines;
        return score;
    }
    // Find best possible move from current state
    findBestMove() {
        if (!this.game.currentPiece || !this.enabled) return null;
        let bestScore = -Infinity;
        let bestMove = null;
        const originalPiece = JSON.parse(JSON.stringify(this.game.currentPiece));
        for (let rotation = 0; rotation < 4; rotation++) {
            for (let x = -2; x < this.game.cols + 2; x++) {
                // Reset for each search
                this.game.currentPiece = JSON.parse(JSON.stringify(originalPiece));
                for (let r = 0; r < rotation; r++) {
                    this.game.currentPiece.shape = this.rotateShape(this.game.currentPiece.shape);
                }
                this.game.currentPiece.x = x;
                this.game.currentPiece.y = 0;
                if (this.game.collision()) continue;
                while (!this.game.collision(0, 1)) {
                    this.game.currentPiece.y++;
                }
                // Copy grid with hypothetical drop
                const testGrid = this.game.grid.map(row => [...row]);
                for (let row = 0; row < this.game.currentPiece.shape.length; row++) {
                    for (let col = 0; col < this.game.currentPiece.shape[row].length; col++) {
                        if (this.game.currentPiece.shape[row][col]) {
                            const gridX = this.game.currentPiece.x + col;
                            const gridY = this.game.currentPiece.y + row;
                            if (gridY >= 0 && gridY < this.game.rows && gridX >= 0 && gridX < this.game.cols) {
                                testGrid[gridY][gridX] = this.game.currentPiece.color;
                            }
                        }
                    }
                }
                let posScore = this.evaluatePosition(testGrid);
                if (posScore > bestScore) {
                    bestScore = posScore;
                    bestMove = {
                        rotation,
                        x,
                        y: this.game.currentPiece.y
                    };
                }
            }
        }
        // Restore original
        this.game.currentPiece = JSON.parse(JSON.stringify(originalPiece));
        return bestMove;
    }
    rotateShape(shape) {
        return shape[0].map((_, i) => shape.map(row => row[i]).reverse());
    }
    makeMove() {
        if (!this.enabled || !this.game.currentPiece || this.game.gameOver) return;
        let move = this.findBestMove();
        if (!move) return;
        this.game.currentPiece = JSON.parse(JSON.stringify(this.game.currentPiece));
        for (let r = 0; r < move.rotation; r++) {
            this.game.currentPiece.shape = this.rotateShape(this.game.currentPiece.shape);
        }
        this.game.currentPiece.x = move.x;
        this.game.currentPiece.y = 0;
        while (!this.game.collision(0, 1)) {
            this.game.currentPiece.y++;
        }
        this.game.drop();
    }
}
