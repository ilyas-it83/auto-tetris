// AIPlayer: Tetris AI with Hole Avoidance Heuristic
class AIPlayer {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        // Hole stats to track for each move
        this.lastMoveHoleStats = {
            holesBefore: 0,
            holesAfter: 0,
            holesCreated: 0,
            completeHoles: 0,
            partialHoles: 0
        };
        // Choose weight for hole penalty
        this.HOLE_WEIGHT = -10; // Default: Heavy penalty, as per issue (-5 to -10)
        this.COMPLETE_HOLE_WEIGHT = -10;
        this.PARTIAL_HOLE_WEIGHT = -5;
    }

    enable() {
        this.enabled = true;
    }

    disable() {
        this.enabled = false;
    }

    // Holes: empty cell(s) with filled cells above it in the same column
    // Complete hole: all cells below are empty until ground or next block
    // Partial hole: empty cell with blocks above and below in same column
    // Returns {total, complete, partial, holeMap}
    static getHoleStats(grid) {
        const rows = grid.length;
        const cols = grid[0].length;
        let total = 0;
        let completeHoles = 0;
        let partialHoles = 0;
        let holeMap = [];
        for (let c = 0; c < cols; c++) {
            let foundBlock = false;
            for (let r = 0; r < rows; r++) {
                if (grid[r][c]) {
                    foundBlock = true;
                } else if (foundBlock) {
                    // Found a hole
                    total++;
                    // Check if the hole is complete or partial
                    // Complete: all cells below this hole in this column are empty
                    // Partial: filled cell(s) below in this column
                    let complete = true;
                    let partial = false;
                    for (let rr = r + 1; rr < rows; rr++) {
                        if (grid[rr][c]) {
                            complete = false;
                            partial = true;
                            break;
                        }
                    }
                    if (partial) {
                        partialHoles++;
                        holeMap.push({row: r, col: c, type: 'partial'});
                    } else if (complete) {
                        completeHoles++;
                        holeMap.push({row: r, col: c, type: 'complete'});
                    }
                }
            }
        }
        return {total, complete: completeHoles, partial: partialHoles, holeMap};
    }

    // Count holes created by a move: compare grids before/after
    static countNewHoles(gridBefore, gridAfter) {
        const statsBefore = AIPlayer.getHoleStats(gridBefore);
        const statsAfter = AIPlayer.getHoleStats(gridAfter);
        const newHoles = statsAfter.total - statsBefore.total;
        return {
            holesBefore: statsBefore.total,
            holesAfter: statsAfter.total,
            holesCreated: newHoles,
            completeHoles: statsAfter.complete,
            partialHoles: statsAfter.partial
        };
    }

    // The board evaluation function
    evaluatePosition(testGrid) {
        let score = 0;
        let heights = new Array(this.game.cols).fill(0);
        let completedLines = 0;

        // Heights
        for (let col = 0; col < this.game.cols; col++) {
            for (let row = 0; row < this.game.rows; row++) {
                if (testGrid[row][col]) {
                    heights[col] = this.game.rows - row;
                    break;
                }
            }
        }

        // Lines cleared
        for (let row = 0; row < this.game.rows; row++) {
            if (testGrid[row].every(cell => cell !== 0)) {
                completedLines++;
            }
        }
        // Bumpiness
        let bumpiness = 0;
        for (let col = 0; col < this.game.cols - 1; col++) {
            bumpiness += Math.abs(heights[col] - heights[col + 1]);
        }
        const avgHeight = heights.reduce((a, b) => a + b, 0) / heights.length;

        // Hole detection & penalty
        const holeStats = AIPlayer.getHoleStats(testGrid);
        // Heavy negative weights per hole, distinguish types
        score += this.COMPLETE_HOLE_WEIGHT * holeStats.complete;
        score += this.PARTIAL_HOLE_WEIGHT * holeStats.partial;
        // (Legacy penalty: score -= holes * 50;) -> Now, different weights

        // Other heuristics
        score -= bumpiness * 10;
        score -= avgHeight * 5;
        score += completedLines * 100;

        // For debug/tracking: track last evaluation hole stats
        this.lastEvalHoleStats = holeStats;

        return score;
    }

    // Make move: called from game loop
    makeMove() {
        // Only if enabled and game state valid
        if (!this.enabled || !this.game.currentPiece || this.game.gameOver) return;
        const move = this.findBestMove();
        if (!move) return;

        // Track holes: before move
        const gridBefore = this.game.grid.map(row => [...row]);

        // Apply move: rotate, position
        for (let i = 0; i < move.rotation; i++) {
            this.game.rotate();
        }
        this.game.currentPiece.x = move.x;
        while (!this.game.collision(0, 1)) {
            this.game.currentPiece.y++;
        }
        this.game.lockPiece();

        // Track holes: after move
        const gridAfter = this.game.grid.map(row => [...row]);
        this.lastMoveHoleStats = AIPlayer.countNewHoles(gridBefore, gridAfter);
    }

    // Find best move using evaluation with hole heuristics
    findBestMove() {
        if (!this.game.currentPiece || !this.enabled) return null;

        let bestScore = -Infinity;
        let bestMove = null;
        const originalPiece = JSON.parse(JSON.stringify(this.game.currentPiece));
        // Try all 4 rotations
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
                                testGrid[gridY][gridX] = this.game.currentPiece.color ? 1 : 1;
                            }
                        }
                    }
                }
                for (let row = this.game.rows - 1; row >= 0; row--) {
                    if (testGrid[row].every(cell => cell !== 0)) {
                        testGrid.splice(row, 1);
                        testGrid.unshift(Array(this.game.cols).fill(0));
                    }
                }
                const score = this.evaluatePosition(testGrid);
                if (score > bestScore) {
                    bestScore = score;
                    bestMove = {
                        rotation,
                        x,
                        score
                    };
                }
            }
        }
        this.game.currentPiece = JSON.parse(JSON.stringify(originalPiece)); // restore
        return bestMove;
    }
}
