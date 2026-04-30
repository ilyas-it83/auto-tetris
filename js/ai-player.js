class AIPlayer {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        this.WELL_COLUMN = null; // 0 - left, 9 - right, null - unset
    }

    enable() {
        this.enabled = true;
    }

    disable() {
        this.enabled = false;
    }

    // --- Well Heuristic Utilities ---

    // Detect well formation: returns index of well column or null
    detectWell(grid) {
        const cols = this.game.cols;
        const rows = this.game.rows;
        const heights = new Array(cols).fill(0);

        // Compute column heights
        for (let col = 0; col < cols; col++) {
            for (let row = 0; row < rows; row++) {
                if (grid[row][col]) {
                    heights[col] = rows - row;
                    break;
                }
            }
        }

        // For left-most column
        if (
            heights[0] + 3 <= heights[1] && heights[0] <= 2 &&
            // not filled
            heights[0] < rows
        ) {
            return 0;
        }
        // For right-most column
        if (
            heights[cols - 1] + 3 <= heights[cols - 2] && heights[cols - 1] <= 2 &&
            heights[cols - 1] < rows
        ) {
            return cols - 1;
        }
        return null;
    }

    // Returns the depth of the well (empty cells from top)
    getWellDepth(grid, wellCol) {
        let depth = 0;
        for (let row = 0; row < this.game.rows; row++) {
            if (!grid[row][wellCol]) {
                depth++;
            } else {
                break;
            }
        }
        return depth;
    }

    // Is the well filled (with anything other than an I-piece)
    isWellFilled(grid, wellCol) {
        // If there's any block in the well column not from the current I-piece, penalize
        // Actually, for heuristics: if filled, penalize
        return grid[this.game.rows - 1][wellCol] !== 0;
    }

    // Returns true if a Tetris clear was achieved using the well
    isTetrisClear(gridBefore, gridAfter, wellCol) {
        // If lines cleared is 4 and wellCol is still empty at the bottom (or slightly less filled)
        const clearedLines = this.getClearedLines(gridBefore, gridAfter);
        return clearedLines === 4 && !this.isWellFilled(gridAfter, wellCol);
    }

    getClearedLines(gridBefore, gridAfter) {
        let countBefore = 0;
        let countAfter = 0;
        for (let row = 0; row < this.game.rows; row++) {
            if (gridBefore[row].every(cell => cell !== 0)) countBefore++;
            if (gridAfter[row].every(cell => cell !== 0)) countAfter++;
        }
        return (countBefore - countAfter);
    }

    // --- Main Evaluation ---

    evaluatePosition(testGrid, pieceType = null, nextPieceType = null) {
        let score = 0;
        let holes = 0;
        let heights = new Array(this.game.cols).fill(0);
        let completedLines = 0;

        for (let col = 0; col < this.game.cols; col++) {
            for (let row = 0; row < this.game.rows; row++) {
                if (testGrid[row][col]) {
                    heights[col] = this.game.rows - row;
                    break;
                }
            }
        }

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

        for (let row = 0; row < this.game.rows; row++) {
            if (testGrid[row].every(cell => cell !== 0)) {
                completedLines++;
            }
        }

        let bumpiness = 0;
        for (let col = 0; col < this.game.cols - 1; col++) {
            bumpiness += Math.abs(heights[col] - heights[col + 1]);
        }

        const avgHeight = heights.reduce((a, b) => a + b, 0) / heights.length;

        // Standard penalties
        score -= holes * 50;
        score -= bumpiness * 10;
        score -= avgHeight * 5;
        score += completedLines * 100;

        // Well Heuristic
        const wellCol = this.detectWell(testGrid);
        // Only encourage well on left or right edge
        if (wellCol !== null) {
            score += 70; // reward for forming well
            // Encourage well maintenance with depth
            const wellDepth = this.getWellDepth(testGrid, wellCol);
            if (wellDepth >= 3) score += 35 * (wellDepth - 2); // stronger for deeper wells
            // Save preferred well column for later use
            this.WELL_COLUMN = wellCol;

            // Penalize if the well is filled without I-piece
            if (this.isWellFilled(testGrid, wellCol)) {
                // If current piece is not I, penalize
                if (pieceType !== 'I') score -= 60;
            }

            // Bonus if next piece is I and well is ready
            if (nextPieceType === 'I' && wellDepth >= 4) {
                score += 100;
            }
        } else {
            this.WELL_COLUMN = null;
        }

        return score;
    }

    findBestMove() {
        if (!this.game.currentPiece || !this.enabled) return null;

        let bestScore = -Infinity;
        let bestMove = null;
        const originalPiece = JSON.parse(JSON.stringify(this.game.currentPiece));
        const nextPieceType = this.game.nextPiece ? this.game.nextPiece.type : null;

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
                            if (gridX >= 0 && gridX < this.game.cols && gridY >= 0 && gridY < this.game.rows) {
                                testGrid[gridY][gridX] = this.game.currentPiece.color;
                            }
                        }
                    }
                }
                // Use well-aware evaluation
                const moveScore = this.evaluatePosition(testGrid, originalPiece.type, nextPieceType);
                if (moveScore > bestScore) {
                    bestScore = moveScore;
                    bestMove = { rotation, x };
                }
            }
        }
        this.game.currentPiece = JSON.parse(JSON.stringify(originalPiece));
        return bestMove;
    }

    // --- AI Action ---
    makeMove() {
        if (!this.enabled || !this.game.currentPiece || this.game.gameOver || this.game.paused) return;

        const move = this.findBestMove();
        if (!move) return;

        // Rotate piece to optimal rotation
        for (let r = 0; r < move.rotation; r++) {
            this.game.rotate();
        }

        // Move piece horizontally to optimal x
        while (this.game.currentPiece.x < move.x && !this.game.collision(1,0)) {
            this.game.currentPiece.x++;
        }
        while (this.game.currentPiece.x > move.x && !this.game.collision(-1,0)) {
            this.game.currentPiece.x--;
        }

        // Drop piece
        while (!this.game.collision(0,1)) {
            this.game.currentPiece.y++;
        }
        // Let game handle locking, scoring, etc
    }
}
