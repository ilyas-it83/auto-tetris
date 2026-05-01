class AIPlayer {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        this.difficulty = 'intermediate'; // 'beginner' | 'intermediate' | 'expert'
        this.beamWidth = 5;

        // Pierre Dellacherie optimized weights + well bonus
        this._weights = {
            beginner:     { aggregateHeight: -0.2,  completedLines: 0.4,  holes: -1.0,  bumpiness: -0.1,  well: 0.1  },
            intermediate: { aggregateHeight: -0.51, completedLines: 0.76, holes: -3.58, bumpiness: -0.18, well: 0.15 },
            expert:       { aggregateHeight: -0.51, completedLines: 0.76, holes: -3.58, bumpiness: -0.18, well: 0.2  }
        };
    }

    enable() { this.enabled = true; }
    disable() { this.enabled = false; }
    setDifficulty(level) { this.difficulty = level; }

    // ── Internal helpers ────────────────────────────────────────────────────

    /** Simulate clearing complete lines from a grid copy; return new grid. */
    _simulateClear(grid) {
        const rows = grid.length, cols = grid[0].length;
        const kept = grid.filter(row => !row.every(cell => cell !== 0));
        const empties = Array.from({ length: rows - kept.length }, () => new Array(cols).fill(0));
        return empties.concat(kept);
    }

    /** Place a piece shape at (px, py) into a grid copy; return null if out of bounds. */
    _placePiece(grid, shape, px, py, color) {
        const copy = grid.map(r => [...r]);
        const rows = copy.length, cols = copy[0].length;
        for (let r = 0; r < shape.length; r++) {
            for (let c = 0; c < shape[r].length; c++) {
                if (!shape[r][c]) continue;
                const gx = px + c, gy = py + r;
                if (gx < 0 || gx >= cols || gy < 0 || gy >= rows) return null;
                if (copy[gy][gx]) return null; // already occupied
                copy[gy][gx] = color;
            }
        }
        return copy;
    }

    /** Drop a shape from y=0 (or startY) downward; return final y. */
    _dropY(grid, shape, px, startY = 0) {
        const rows = grid.length, cols = grid[0].length;
        let y = startY;
        while (true) {
            let collide = false;
            for (let r = 0; r < shape.length && !collide; r++) {
                for (let c = 0; c < shape[r].length && !collide; c++) {
                    if (!shape[r][c]) continue;
                    const ny = y + r + 1;
                    const nx = px + c;
                    if (ny >= rows || nx < 0 || nx >= cols || grid[ny][nx]) collide = true;
                }
            }
            if (collide) break;
            y++;
        }
        return y;
    }

    /** Rotate a shape 90° clockwise. */
    _rotate(shape) {
        return shape[0].map((_, i) => shape.map(row => row[i]).reverse());
    }

    /** Compute all unique rotations of a shape (1-4). */
    _allRotations(shape) {
        const rotations = [];
        let cur = shape;
        for (let i = 0; i < 4; i++) {
            const key = JSON.stringify(cur);
            if (rotations.some(r => JSON.stringify(r) === key)) break;
            rotations.push(cur);
            cur = this._rotate(cur);
        }
        return rotations;
    }

    // ── Issue #10–13: Heuristics ────────────────────────────────────────────

    /**
     * Compute aggregate height (#10), holes (#12), bumpiness (#11),
     * completed lines, and well score (#13) from a grid.
     */
    _metrics(grid) {
        const rows = grid.length, cols = grid[0].length;

        let completedLines = 0;
        for (let row = 0; row < rows; row++) {
            if (grid[row].every(cell => cell !== 0)) completedLines++;
        }

        const cleared = this._simulateClear(grid);

        // Column heights
        const heights = new Array(cols).fill(0);
        for (let col = 0; col < cols; col++) {
            for (let row = 0; row < rows; row++) {
                if (cleared[row][col]) { heights[col] = rows - row; break; }
            }
        }

        // Holes (#12): empty cell with filled cell above in same column
        let holes = 0;
        for (let col = 0; col < cols; col++) {
            let found = false;
            for (let row = 0; row < rows; row++) {
                if (cleared[row][col]) found = true;
                else if (found) holes++;
            }
        }

        // Bumpiness (#11)
        let bumpiness = 0;
        for (let col = 0; col < cols - 1; col++) {
            bumpiness += Math.abs(heights[col] - heights[col + 1]);
        }

        // Aggregate height (#10)
        const aggregateHeight = heights.reduce((a, b) => a + b, 0);

        // Well score (#13): deepest well on each side column (left or right)
        // A well is a column significantly lower than both neighbours
        let wellScore = 0;
        for (let col = 0; col < cols; col++) {
            const left  = col > 0       ? heights[col - 1] : heights[col] + 4;
            const right = col < cols - 1 ? heights[col + 1] : heights[col] + 4;
            const depth = Math.min(left, right) - heights[col];
            if (depth >= 2) wellScore += depth; // reward wells ≥ 2 deep
        }

        return { completedLines, aggregateHeight, holes, bumpiness, wellScore };
    }

    // ── Issue #8: Beam Search ───────────────────────────────────────────────

    /**
     * Enumerate all valid placements for a piece on a grid.
     * Returns array of { grid, x, rotation, score }.
     */
    _candidateMoves(grid, piece) {
        const rotations = this._allRotations(piece.shape);
        const candidates = [];
        const cols = grid[0].length;

        for (let ri = 0; ri < rotations.length; ri++) {
            const shape = rotations[ri];
            const w = shape[0].length;
            for (let x = -1; x <= cols - w + 1; x++) {
                const y = this._dropY(grid, shape, x);
                const placed = this._placePiece(grid, shape, x, y, piece.color);
                if (!placed) continue;
                const score = this.evaluatePosition(placed);
                candidates.push({ grid: placed, x, rotation: ri, score });
            }
        }
        return candidates;
    }

    /**
     * Beam search (#8): keep top-K candidates at each depth level.
     * @param {number} beamWidth - number of candidates to keep
     * @returns {{ x, rotation } | null}
     */
    findBestMoveBeam(beamWidth = this.beamWidth) {
        if (!this.game.currentPiece || !this.enabled) return null;
        const currentGrid = this.game.grid.map(r => [...r]);
        const currentPiece = this.game.currentPiece;

        // Depth 0: all placements of current piece
        let beam = this._candidateMoves(currentGrid, currentPiece)
            .sort((a, b) => b.score - a.score)
            .slice(0, beamWidth)
            .map(c => ({ ...c, firstX: c.x, firstRotation: c.rotation }));

        if (beam.length === 0) return null;

        // Depth 1: look at next piece from each beam state
        const nextPieces = this.game.nextPieces || [];
        if (nextPieces.length > 0 && this.difficulty !== 'beginner') {
            const nextPiece = nextPieces[0];
            const expanded = [];
            for (const state of beam) {
                const children = this._candidateMoves(state.grid, nextPiece);
                if (children.length === 0) {
                    expanded.push(state);
                } else {
                    const best = children.reduce((a, b) => a.score > b.score ? a : b);
                    expanded.push({ ...state, score: (state.score + best.score) / 2 });
                }
            }
            expanded.sort((a, b) => b.score - a.score);
            beam = expanded.slice(0, beamWidth);
        }

        const best = beam[0];
        return { x: best.firstX, rotation: best.firstRotation };
    }

    // ── Issue #9: Lookahead ─────────────────────────────────────────────────

    /**
     * Recursive lookahead (#9): evaluate placements considering next N pieces.
     * @param {number[][]} grid
     * @param {object[]} pieces - remaining pieces to place [current, next, ...]
     * @param {number} depth
     * @returns {number} best achievable score
     */
    _lookaheadScore(grid, pieces, depth) {
        if (depth === 0 || pieces.length === 0) return this.evaluatePosition(grid);
        const piece = pieces[0];
        const candidates = this._candidateMoves(grid, piece);
        if (candidates.length === 0) return -Infinity;
        let best = -Infinity;
        // Prune to top-5 at each level for performance
        const top = candidates.sort((a, b) => b.score - a.score).slice(0, 5);
        for (const c of top) {
            const s = this._lookaheadScore(c.grid, pieces.slice(1), depth - 1);
            if (s > best) best = s;
        }
        return best;
    }

    /**
     * Find best move with lookahead (#9).
     * @param {number} depth - how many pieces ahead to look (1=next, 2=next+1)
     */
    findBestMoveWithLookahead(depth = 1) {
        if (!this.game.currentPiece || !this.enabled) return null;
        const grid = this.game.grid.map(r => [...r]);
        const currentPiece = this.game.currentPiece;
        const nextPieces = (this.game.nextPieces || []).slice(0, depth);
        const allPieces = [currentPiece, ...nextPieces];

        const candidates = this._candidateMoves(grid, currentPiece);
        if (candidates.length === 0) return null;

        let bestScore = -Infinity, bestMove = null;
        for (const c of candidates) {
            const s = depth > 0
                ? this._lookaheadScore(c.grid, nextPieces, depth)
                : c.score;
            if (s > bestScore) { bestScore = s; bestMove = { x: c.x, rotation: c.rotation }; }
        }
        return bestMove;
    }

    // ── Issue #8 / #14 / existing: evaluatePosition ─────────────────────────

    evaluatePosition(testGrid) {
        const { completedLines, aggregateHeight, holes, bumpiness, wellScore } = this._metrics(testGrid);
        const w = this._weights[this.difficulty] || this._weights.intermediate;
        return (w.completedLines * completedLines * 100) +
               (w.aggregateHeight * aggregateHeight) +
               (w.holes * holes) +
               (w.bumpiness * bumpiness) +
               (w.well * wellScore);
    }

    // ── findBestMove: greedy fallback (also used by beginner) ───────────────

    findBestMove() {
        if (!this.game.currentPiece || !this.enabled) return null;

        // Beginner: 30% chance of random suboptimal move
        if (this.difficulty === 'beginner' && Math.random() < 0.3) {
            const rotations = this._allRotations(this.game.currentPiece.shape);
            const ri = Math.floor(Math.random() * rotations.length);
            const x = Math.floor(Math.random() * this.game.cols);
            return { x, rotation: ri };
        }

        let bestScore = -Infinity;
        let bestMove = null;
        const originalPiece = JSON.parse(JSON.stringify(this.game.currentPiece));

        for (let rotation = 0; rotation < 4; rotation++) {
            for (let x = -2; x < this.game.cols + 2; x++) {
                this.game.currentPiece = JSON.parse(JSON.stringify(originalPiece));
                for (let r = 0; r < rotation; r++) this.game.rotate();
                this.game.currentPiece.x = x;
                this.game.currentPiece.y = 0;
                if (this.game.collision()) continue;
                while (!this.game.collision(0, 1)) this.game.currentPiece.y++;

                const testGrid = this.game.grid.map(row => [...row]);
                for (let row = 0; row < this.game.currentPiece.shape.length; row++) {
                    for (let col = 0; col < this.game.currentPiece.shape[row].length; col++) {
                        if (this.game.currentPiece.shape[row][col]) {
                            const gx = this.game.currentPiece.x + col;
                            const gy = this.game.currentPiece.y + row;
                            if (gy >= 0 && gy < this.game.rows && gx >= 0 && gx < this.game.cols) {
                                testGrid[gy][gx] = this.game.currentPiece.color;
                            }
                        }
                    }
                }
                const score = this.evaluatePosition(testGrid);
                if (score > bestScore) { bestScore = score; bestMove = { x, rotation }; }
            }
        }
        this.game.currentPiece = originalPiece;
        return bestMove;
    }

    // ── Issue #14: makeMove dispatches by difficulty ─────────────────────────

    makeMove() {
        if (!this.enabled || this.game.gameOver || !this.game.currentPiece) return;

        let bestMove;
        switch (this.difficulty) {
            case 'expert':
                bestMove = this.findBestMoveBeam(this.beamWidth);
                break;
            case 'intermediate':
                bestMove = this.findBestMoveWithLookahead(1);
                break;
            default: // beginner
                bestMove = this.findBestMove();
                break;
        }

        if (bestMove) {
            // Apply rotation
            const rotations = this._allRotations(this.game.currentPiece.shape);
            const targetShape = rotations[bestMove.rotation % rotations.length];
            this.game.currentPiece.shape = targetShape.map(r => [...r]);
            // Set x position
            this.game.currentPiece.x = bestMove.x;
            this.game.hardDrop();
        }
    }
}

