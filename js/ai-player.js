class AIPlayer {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        this.lookaheadDepth = 1; // Default lookahead, configurable between 1-3
        this.memo = {};
        
        // For comparison stats
        this.lastMoveScores = {
            instant: null,
            lookahead: null
        };
    }

    enable() {
        this.enabled = true;
    }

    disable() {
        this.enabled = false;
    }

    /**
     * Set configurable lookahead depth (between 1 and 3)
     */
    setLookaheadDepth(depth) {
        this.lookaheadDepth = Math.max(1, Math.min(3, depth));
    }

    /**
     * Simple scoring function for a board state.
     * Returns a numeric score.
     */
    evaluatePosition(testGrid) {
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

        score -= holes * 50;
        score -= bumpiness * 10;
        score -= avgHeight * 5;
        score += completedLines * 100;

        return score;
    }

    /**
     * Returns a string key for memoization from grid + upcoming pieces
     */
    memoKey(grid, upcomingPieces) {
        return JSON.stringify(grid) + ':' + upcomingPieces.map(({type})=>type).join(',');
    }

    /**
     * Clone a 2D array
     */
    cloneGrid(grid) {
        return grid.map(row => [...row]);
    }

    /**
     * Try placing a piece at x, rotation, returns resulting grid and any lines cleared
     */
    placePiece(grid, pieceDef, x, rotation) {
        let piece = JSON.parse(JSON.stringify(pieceDef));
        for (let r = 0; r < rotation; r++) {
            piece.shape = this.rotateShape(piece.shape);
        }
        let y = 0;
        while (!this.collision(grid, piece, x, y + 1)) {
            y++;
        }
        if (this.collision(grid, piece, x, y)) {
            return null; // Not a valid placement
        }
        let outGrid = this.cloneGrid(grid);
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    const gridX = x + col;
                    const gridY = y + row;
                    if (
                        gridX >= 0 && gridX < this.game.cols && gridY >= 0 && gridY < this.game.rows
                    ) {
                        outGrid[gridY][gridX] = piece.color;
                    } else {
                        return null; // Out of bounds
                    }
                }
            }
        }
        // Remove completed lines
        let linesCleared = 0;
        for (let row = 0; row < this.game.rows; row++) {
            if (outGrid[row].every(cell => cell !== 0)) {
                outGrid.splice(row, 1);
                outGrid.unshift(new Array(this.game.cols).fill(0));
                linesCleared++;
            }
        }
        return {grid: outGrid, linesCleared};
    }

    /**
     * Returns true if collision would occur.
     */
    collision(grid, piece, x, y) {
        const shape = piece.shape;
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const newX = x + col;
                    const newY = y + row;
                    if (
                        newX < 0 ||
                        newX >= this.game.cols ||
                        newY >= this.game.rows ||
                        (newY >= 0 && grid[newY][newX])
                    ) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    /**
     * Rotate a shape clockwise
     */
    rotateShape(shape) {
        return shape[0].map((_, i) => shape.map(row => row[i]).reverse());
    }

    /**
     * Expectimax evaluation with recursive lookahead
     * upcomingPieces: array of piece objects
     * returns {score, moveSequence[]}
     */
    expectimax(grid, upcomingPieces, depth) {
        if (depth === 0 || upcomingPieces.length === 0) {
            return {score: this.evaluatePosition(grid), moves: []};
        }
        let piece = upcomingPieces[0];
        let bestScore = -Infinity;
        let bestMove = null;
        // Memoization
        const key = this.memoKey(grid, upcomingPieces.slice(0, depth));
        if (this.memo[key] !== undefined) {
            return this.memo[key];
        }

        let moves = [];
        let shapeVariants = [piece.shape];
        // Try up to 4 unique rotations
        for (let r = 1; r < 4; r++) {
            shapeVariants.push(this.rotateShape(shapeVariants[shapeVariants.length-1]));
        }
        let triedShapes = [];
        for (let rotation = 0; rotation < shapeVariants.length; rotation++) {
            // Ignore duplicate shapes
            let asStr = JSON.stringify(shapeVariants[rotation]);
            if (triedShapes.includes(asStr)) continue;
            triedShapes.push(asStr);
            let shape = shapeVariants[rotation];
            let minX = -shape[0].length + 1;
            let maxX = this.game.cols;
            for (let x = minX; x < maxX; x++) {
                let placement = this.placePiece(grid, {shape, color: piece.color}, x, 0);
                if (placement) {
                    // Recursively evaluate for next upcoming pieces
                    let nextEval = this.expectimax(placement.grid, upcomingPieces.slice(1), depth-1);
                    let score = nextEval.score;
                    if (score > bestScore) {
                        bestScore = score;
                        bestMove = {x, rotation: rotation, score, followMoves: nextEval.moves};
                    }
                }
            }
        }
        let result = {
            score: bestScore,
            moves: bestMove && bestMove.followMoves ? [bestMove].concat(bestMove.followMoves) : bestMove ? [bestMove] : []
        };
        this.memo[key] = result;
        return result;
    }

    /**
     * Returns an array of upcoming pieces for lookahead
     */
    gatherUpcomingPieces(depth) {
        // Current, then next, then more if available
        let upcoming = [];
        if (this.game.currentPiece) {
            upcoming.push(JSON.parse(JSON.stringify(this.game.currentPiece)));
        }
        if (this.game.nextPiece) {
            upcoming.push(JSON.parse(JSON.stringify(this.game.nextPiece)));
        }
        // Optionally add random generated pieces for deeper lookahead
        let types = Object.keys(this.game.pieces);
        while (upcoming.length < depth) {
            const type = types[Math.floor(Math.random()*types.length)];
            const def = this.game.pieces[type];
            upcoming.push({
                shape: def.shape.map(row => [...row]),
                color: def.color,
                type: type,
                x: 0,
                y: 0
            });
        }
        return upcoming.slice(0, depth);
    }

    /**
     * Find best move with lookahead (uses expectimax)
     * Returns best move for current piece only
     */
    findBestMoveLookahead() {
        if (!this.game.currentPiece || !this.enabled) return null;
        this.memo = {}; // Reset cache for each move
        let depth = this.lookaheadDepth;
        let upcomingPieces = this.gatherUpcomingPieces(depth);
        let grid = this.cloneGrid(this.game.grid);
        let expectimaxResult = this.expectimax(grid, upcomingPieces, depth);
        this.lastMoveScores.lookahead = expectimaxResult.score;
        return expectimaxResult.moves[0] || null;
    }

    /**
     * Find best move without lookahead (only current piece)
     * Also used for stats comparison
     */
    findBestMoveInstant() {
        if (!this.game.currentPiece || !this.enabled) return null;
        let bestScore = -Infinity;
        let bestMove = null;
        const originalPiece = JSON.parse(JSON.stringify(this.game.currentPiece));
        let shapeVariants = [originalPiece.shape];
        for (let r = 1; r < 4; r++) {
            shapeVariants.push(this.rotateShape(shapeVariants[shapeVariants.length-1]));
        }
        let triedShapes = [];
        for (let rotation = 0; rotation < shapeVariants.length; rotation++) {
            let asStr = JSON.stringify(shapeVariants[rotation]);
            if (triedShapes.includes(asStr)) continue;
            triedShapes.push(asStr);
            let shape = shapeVariants[rotation];
            let minX = -shape[0].length + 1;
            let maxX = this.game.cols;
            for (let x = minX; x < maxX; x++) {
                let placement = this.placePiece(this.game.grid, {shape, color: originalPiece.color}, x, 0);
                if (placement) {
                    let score = this.evaluatePosition(placement.grid);
                    if (score > bestScore) {
                        bestScore = score;
                        bestMove = {x, rotation: rotation, score};
                    }
                }
            }
        }
        this.lastMoveScores.instant = bestMove ? bestMove.score : null;
        return bestMove;
    }

    /**
     * Main move function called each AI tick
     * Chooses best move, applies rotation and placement
     */
    makeMove() {
        if (!this.enabled || this.game.gameOver || !this.game.currentPiece) return;
        // Use lookahead system
        let move = this.findBestMoveLookahead();
        if (!move) return; // No moves possible (game over)
        // For instant stats comparison (optional, uses current piece only)
        this.findBestMoveInstant();
        // Rotate piece to desired rotation
        for (let r = 0; r < move.rotation; r++) {
            this.game.rotate();
        }
        this.game.currentPiece.x = move.x;
        // Drop piece to bottom
        while (!this.game.collision(0, 1)) {
            this.game.currentPiece.y++;
        }
        // Lock and update
        this.game.lockPiece();
    }

    /**
     * For debugging or display: print score comparison
     */
    printScoreComparison() {
        if (typeof console !== 'undefined') {
            console.log('Lookahead score:', this.lastMoveScores.lookahead, 'Instant (no lookahead) score:', this.lastMoveScores.instant);
        }
    }
}
// Optionally expose globally for debug
window.AIPlayer = AIPlayer;
