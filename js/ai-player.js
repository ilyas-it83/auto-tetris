// AIPlayer class for Tetris AI with beam search and greedy fallbacks, self-contained, browser-compatible
class AIPlayer {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        this.beamWidth = 3; // Default beam width
        this.useBeamSearch = true; // Toggle for beam search or classic greedy
    }

    enable() {
        this.enabled = true;
    }

    disable() {
        this.enabled = false;
    }

    setBeamWidth(width) {
        if (typeof width === 'number' && width >= 1) {
            this.beamWidth = Math.floor(width);
        }
    }

    setBeamSearch(enabled) {
        this.useBeamSearch = !!enabled;
    }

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

    /* Helper: rotate piece shape */
    static rotateShape(shape) {
        const rows = shape.length;
        const cols = shape[0].length;
        const out = Array(cols).fill(0).map(() => Array(rows).fill(0));
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                out[x][rows - y - 1] = shape[y][x];
            }
        }
        return out;
    }

    /* Deep copy of piece object, including shape */
    static clonePiece(piece) {
        return {
            shape: piece.shape.map(row => row.slice()),
            color: piece.color,
            x: piece.x,
            y: piece.y,
            type: piece.type
        };
    }

    /* Clone a grid (array of arrays) */
    static cloneGrid(grid) {
        return grid.map(row => row.slice());
    }

    /* Drop piece to bottom, return position with .y set */
    static hardDropPiece(piece, grid, game) {
        let droppedPiece = AIPlayer.clonePiece(piece);
        while (!AIPlayer.checkCollision(droppedPiece, grid, 0, 1, game)) {
            droppedPiece.y++;
        }
        return droppedPiece;
    }

    /* Check collision for a piece, given offset and optional new shape */
    static checkCollision(piece, grid, offsetX, offsetY, game, newShape) {
        const shape = newShape || piece.shape;
        const posX = piece.x + offsetX;
        const posY = piece.y + offsetY;
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const gridX = posX + col;
                    const gridY = posY + row;
                    if (
                        gridX < 0 ||
                        gridX >= game.cols ||
                        gridY >= game.rows ||
                        (gridY >= 0 && grid[gridY][gridX])
                    ) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    /* Add piece to grid, mutate grid (assume piece at landed position) Use type/color as grid value */
    static placePieceToGrid(piece, grid, game) {
        for (let row = 0; row < piece.shape.length; row++) {
            for (let col = 0; col < piece.shape[row].length; col++) {
                if (piece.shape[row][col]) {
                    const gridX = piece.x + col;
                    const gridY = piece.y + row;
                    if (gridY >= 0 && gridY < game.rows && gridX >= 0 && gridX < game.cols) {
                        grid[gridY][gridX] = piece.type.charAt(0); // use type letter
                    }
                }
            }
        }
    }

    /* Remove all-filled rows, as in Tetris, update grid. Return linesCleared. */
    static clearFullLines(grid, game) {
        let linesCleared = 0;
        for (let row = game.rows - 1; row >= 0; row--) {
            if (grid[row].every(cell => cell !== 0)) {
                grid.splice(row, 1);
                grid.unshift(Array(game.cols).fill(0));
                linesCleared++;
                row++;
            }
        }
        return linesCleared;
    }

    /* For a piece & grid, generate all unique landing states (all x/rot combos that can lock without collision) */
    static getPossibleMoves(piece, grid, game) {
        const moves = [];
        const usedStates = {};
        for (let rot = 0; rot < 4; rot++) {
            let rotatedShape = piece.shape;
            for (let r = 0; r < rot; r++) {
                rotatedShape = AIPlayer.rotateShape(rotatedShape);
            }
            const stateKey = JSON.stringify(rotatedShape);
            if (usedStates[stateKey]) continue; // unique rotations only
            usedStates[stateKey] = true;
            // The piece's bounding box may overhang left/right
            const width = rotatedShape[0].length;
            for (let x = -2; x <= game.cols - width + 2; x++) {
                // Place piece far left to far right
                const testPiece = {
                    shape: rotatedShape.map(row => row.slice()),
                    color: piece.color,
                    x: x,
                    y: 0,
                    type: piece.type
                };
                // Skip if piece immediately collides
                if (AIPlayer.checkCollision(testPiece, grid, 0, 0, game)) continue;
                // Drop
                let landedPiece = AIPlayer.clonePiece(testPiece);
                while (!AIPlayer.checkCollision(landedPiece, grid, 0, 1, game)) {
                    landedPiece.y++;
                }
                moves.push({
                    piece: landedPiece,
                    rotation: rot,
                    x: x
                });
            }
        }
        return moves;
    }

    /* Beam search: params: root game state, beam width, depth, returns best initial move */
    beamSearchMove(beamWidth = this.beamWidth, maxDepth = 2) {
        // Use main game state as root; always start with current and next piece
        if (!this.game.currentPiece) return null;
        const ROOT = {
            grid: AIPlayer.cloneGrid(this.game.grid),
            score: 0,
            history: [], // each entry: {rotation, x, type}
            piece: AIPlayer.clonePiece(this.game.currentPiece),
            nextPiece: AIPlayer.clonePiece(this.game.nextPiece),
            totalEval: 0
        };
        // Priority queue: array of states sorted descending by eval
        let frontier = [ROOT];
        let bestFinal = null;
        let bestFirstMove = null;

        for (let depth = 0; depth < maxDepth; depth++) {
            let nextFrontier = [];
            for (let i = 0; i < frontier.length; i++) {
                const state = frontier[i];
                const piece = depth === 0 ? state.piece : state.nextPiece;
                if (!piece) continue;
                const moves = AIPlayer.getPossibleMoves(piece, state.grid, this.game);
                for (let j = 0; j < moves.length; j++) {
                    // Clone grid
                    const nextGrid = AIPlayer.cloneGrid(state.grid);
                    // Place piece on grid
                    AIPlayer.placePieceToGrid(moves[j].piece, nextGrid, this.game);
                    // Clear lines
                    AIPlayer.clearFullLines(nextGrid, this.game);
                    // Evaluate
                    const evalScore = this.evaluatePosition(nextGrid);
                    const newHistory = state.history.concat([{
                        rotation: moves[j].rotation,
                        x: moves[j].x,
                        type: piece.type
                    }]);
                    const totalEval = evalScore + (state.totalEval || 0);
                    // Next piece handling: for depth 1, next is null; else propagate nextPiece (only 2-ply supported for now)
                    nextFrontier.push({
                        grid: nextGrid,
                        score: state.score, // not updating score for planning
                        history: newHistory,
                        piece: state.piece, // always original first
                        nextPiece: null, // only support lookahead for 2 moves
                        totalEval: totalEval
                    });

                    // Track best found so far
                    if (!bestFinal || totalEval > bestFinal.totalEval) {
                        bestFinal = {
                            totalEval: totalEval,
                            history: newHistory,
                            grid: nextGrid
                        };
                    }
                }
            }
            // Prune: take top-K beams
            nextFrontier.sort((a, b) => b.totalEval - a.totalEval);
            nextFrontier = nextFrontier.slice(0, beamWidth);
            frontier = nextFrontier;

            // Remember the first move of the highest-eval path at ply 0
            if (depth === 0 && frontier.length) {
                bestFirstMove = frontier[0].history[0];
            }
        }
        // Return first move of best path, or fallback to bestFirstMove
        if (bestFinal && bestFinal.history.length > 0) {
            return bestFinal.history[0];
        } else if (bestFirstMove) {
            return bestFirstMove;
        } else {
            return null;
        }
    }

    findBestMove() {
        // Routing between modes: classic greedy or beam
        if (!this.game.currentPiece || !this.enabled) return null;
        if (this.useBeamSearch) {
            // 2-ply with current and next piece
            return this.beamSearchMove(this.beamWidth, 2);
        }
        // Default: single-move greedy as before (for benchmarking and fallback)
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
                                testGrid[gridY][gridX] = this.game.currentPiece.type.charAt(0);
                            }
                        }
                    }
                }
                for (let row = this.game.rows - 1; row >= 0; row--) {
                    if (testGrid[row].every(cell => cell !== 0)) {
                        testGrid.splice(row, 1);
                        testGrid.unshift(Array(this.game.cols).fill(0));
                        row++;
                    }
                }
                const evalScore = this.evaluatePosition(testGrid);
                if (evalScore > bestScore) {
                    bestScore = evalScore;
                    bestMove = {
                        rotation: rotation,
                        x: x,
                        type: originalPiece.type
                    };
                }
            }
        }
        this.game.currentPiece = originalPiece;
        return bestMove;
    }

    makeMove() {
        if (!this.enabled || this.game.gameOver) return;
        const originalPiece = JSON.parse(JSON.stringify(this.game.currentPiece));
        const bestMove = this.findBestMove();
        if (!bestMove) return;
        // Move towards the target
        this.game.currentPiece = JSON.parse(JSON.stringify(originalPiece));
        // Rotate to desired
        for (let i = 0; i < bestMove.rotation; i++) {
            this.game.rotate();
        }
        // Set x
        this.game.currentPiece.x = bestMove.x;
        // Let it drop (simulate soft drop)
        while (!this.game.collision(0, 1)) {
            this.game.currentPiece.y++;
        }
        // Lock piece in place as if full move
        for (let row = 0; row < this.game.currentPiece.shape.length; row++) {
            for (let col = 0; col < this.game.currentPiece.shape[row].length; col++) {
                if (this.game.currentPiece.shape[row][col]) {
                    const gridX = this.game.currentPiece.x + col;
                    const gridY = this.game.currentPiece.y + row;
                    if (gridY >= 0 && gridY < this.game.rows && gridX >= 0 && gridX < this.game.cols) {
                        this.game.grid[gridY][gridX] = this.game.currentPiece.type.charAt(0);
                    }
                }
            }
        }
        // Clear completed lines
        for (let row = this.game.rows - 1; row >= 0; row--) {
            if (this.game.grid[row].every(cell => cell !== 0)) {
                this.game.grid.splice(row, 1);
                this.game.grid.unshift(Array(this.game.cols).fill(0));
                this.game.score += 100;
                this.game.lines++;
                row++;
            }
        }
        // Spawn next
        this.game.spawnPiece();
    }

    // For benchmarking: run all candidates and compare greedy vs beam for current board/queue
    static benchmark(game, ai) {
        const prevBeamWidth = ai.beamWidth;
        const prevBS = ai.useBeamSearch;
        ai.setBeamSearch(false);
        const startGreedy = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        ai.findBestMove();
        const endGreedy = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        ai.setBeamSearch(true);
        const startBeam = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        ai.findBestMove();
        const endBeam = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        ai.beamWidth = prevBeamWidth;
        ai.useBeamSearch = prevBS;
        return {
            greedyMS: endGreedy - startGreedy,
            beamMS: endBeam - startBeam
        };
    }
}

// Expose AIPlayer globally for browser and tests
if (typeof window !== 'undefined') {
    window.AIPlayer = AIPlayer;
    window.TetrisAI_BEAM = {
        setBeamWidth(w) { window.ai && window.ai.setBeamWidth(w); },
        setBeamSearch(b) { window.ai && window.ai.setBeamSearch(b); },
        getStats() {
            if (window.ai && window.ai.game) {
                return AIPlayer.benchmark(window.ai.game, window.ai);
            } else {
                return null;
            }
        }
    };
} else if (typeof global !== 'undefined') {
    // Node.js: Make available globally for test scripts
    global.AIPlayer = AIPlayer;
    global.TetrisAI_BEAM = {
        setBeamWidth(w) {
            if (global.ai) global.ai.setBeamWidth(w);
        },
        setBeamSearch(b) {
            if (global.ai) global.ai.setBeamSearch(b);
        },
        getStats() {
            if (global.ai && global.ai.game) {
                return AIPlayer.benchmark(global.ai.game, global.ai);
            } else {
                return null;
            }
        }
    };
}
