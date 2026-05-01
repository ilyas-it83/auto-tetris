class AIPlayer {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        this.difficulty = 'intermediate'; // 'beginner' | 'intermediate' | 'expert'
        this.beamWidth = 5;

        // Pierre Dellacherie optimized weights
        this._weights = {
            beginner:     { aggregateHeight: -0.2,  completedLines: 0.4,  holes: -1.0,  bumpiness: -0.1 },
            intermediate: { aggregateHeight: -0.51, completedLines: 0.76, holes: -3.58, bumpiness: -0.18 },
            expert:       { aggregateHeight: -0.51, completedLines: 0.76, holes: -3.58, bumpiness: -0.18 }
        };
    }

    enable() { this.enabled = true; }
    disable() { this.enabled = false; }

    setDifficulty(level) {
        this.difficulty = level;
    }

    // Simulate clearing complete lines from a test grid copy, return cleared grid
    _simulateClear(grid) {
        const rows = grid.length;
        const cols = grid[0].length;
        const cleared = grid.filter(row => !row.every(cell => cell !== 0));
        const linesCleared = rows - cleared.length;
        const newGrid = [];
        for (let i = 0; i < linesCleared; i++) newGrid.push(new Array(cols).fill(0));
        return newGrid.concat(cleared);
    }

    evaluatePosition(testGrid) {
        const rows = testGrid.length;
        const cols = testGrid[0].length;

        // Count completed lines BEFORE clearing
        let completedLines = 0;
        for (let row = 0; row < rows; row++) {
            if (testGrid[row].every(cell => cell !== 0)) completedLines++;
        }

        // Simulate clearing complete lines for structural metrics
        const clearedGrid = this._simulateClear(testGrid);

        // Compute column heights on cleared grid
        const heights = new Array(cols).fill(0);
        for (let col = 0; col < cols; col++) {
            for (let row = 0; row < rows; row++) {
                if (clearedGrid[row][col]) {
                    heights[col] = rows - row;
                    break;
                }
            }
        }

        // Holes: empty cells below a filled cell in the same column
        let holes = 0;
        for (let col = 0; col < cols; col++) {
            let blockFound = false;
            for (let row = 0; row < rows; row++) {
                if (clearedGrid[row][col]) {
                    blockFound = true;
                } else if (blockFound) {
                    holes++;
                }
            }
        }

        // Bumpiness
        let bumpiness = 0;
        for (let col = 0; col < cols - 1; col++) {
            bumpiness += Math.abs(heights[col] - heights[col + 1]);
        }

        // Aggregate height
        const aggregateHeight = heights.reduce((a, b) => a + b, 0);

        const w = this._weights[this.difficulty] || this._weights.intermediate;
        return (w.completedLines * completedLines * 100) +
               (w.aggregateHeight * aggregateHeight) +
               (w.holes * holes) +
               (w.bumpiness * bumpiness);
    }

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
                            if (gridY >= 0 && gridY < this.game.rows && gridX >= 0 && gridX < this.game.cols) {
                                testGrid[gridY][gridX] = this.game.currentPiece.color;
                            }
                        }
                    }
                }
                
                const score = this.evaluatePosition(testGrid);
                
                if (score > bestScore) {
                    bestScore = score;
                    bestMove = { x, rotation };
                }
            }
        }
        
        this.game.currentPiece = originalPiece;
        return bestMove;
    }

    makeMove() {
        if (!this.enabled || this.game.gameOver || !this.game.currentPiece) return;

        const bestMove = this.findBestMove();
        
        if (bestMove) {
            for (let i = 0; i < bestMove.rotation; i++) {
                this.game.rotate();
            }
            
            this.game.currentPiece.x = bestMove.x;
            
            this.game.hardDrop();
        }
    }
}
