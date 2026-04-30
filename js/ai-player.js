class AIPlayer {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        this.difficulty = 'intermediate'; // default
        this.configs = AIPlayer.getDifficultyConfigs();
        this.speed = this.configs[this.difficulty].speed;
    }

    enable() {
        this.enabled = true;
    }

    disable() {
        this.enabled = false;
    }

    setDifficulty(level) {
        if (!this.configs[level]) return;
        this.difficulty = level;
        this.speed = this.configs[level].speed;
    }

    static getDifficultyConfigs() {
        return {
            beginner: {
                weights: {
                    holes: -10,
                    bumpiness: -1,
                    avgHeight: -1,
                    completedLines: 50,
                    random: 5
                },
                lookahead: 0,
                search: 'random',
                speed: 1000 // ms
            },
            intermediate: {
                weights: {
                    holes: -50,
                    bumpiness: -10,
                    avgHeight: -5,
                    completedLines: 100,
                    random: 0
                },
                lookahead: 1,
                search: 'greedy',
                speed: 500 // ms
            },
            expert: {
                weights: {
                    holes: -100,
                    bumpiness: -40,
                    avgHeight: -15,
                    completedLines: 200,
                    random: 0
                },
                lookahead: 3,
                search: 'beam',
                beamWidth: 8,
                speed: 120 // ms
            }
        };
    }

    // The beginner AI uses random moves with a slight preference
    makeMove() {
        if (!this.enabled || !this.game.currentPiece) return;
        let move = null;
        if (this.difficulty === 'beginner') {
            move = this.findBeginnerMove();
        } else if (this.difficulty === 'intermediate') {
            move = this.findBestMove(1);
        } else if (this.difficulty === 'expert') {
            move = this.findBestMove(3, true);
        }
        if (move) {
            this.executeMove(move);
        }
    }

    // Beginner: random but prefers lower avg height
    findBeginnerMove() {
        const moves = [];
        let lowestHeight = Infinity;
        let best = null;
        const piece = this.game.currentPiece;
        for (let rotation = 0; rotation < 4; rotation++) {
            for (let x = -2; x < this.game.cols + 2; x++) {
                const test = this.simulateMove(piece, rotation, x);
                if (!test) continue;
                const avgHeight = test.heights.reduce((a,b)=>a+b,0)/test.heights.length;
                moves.push({ rotation, x, avgHeight });
                if (avgHeight < lowestHeight) {
                    lowestHeight = avgHeight;
                    best = { rotation, x };
                }
            }
        }
        // Random move but 80% pick best
        if (moves.length === 0) return null;
        if (Math.random() < 0.8) {
            return best;
        } else {
            const randIdx = Math.floor(Math.random() * moves.length);
            return { rotation: moves[randIdx].rotation, x: moves[randIdx].x };
        }
    }

    // Intermediate & Expert: greedy or beam search
    findBestMove(lookahead=1, useBeam=false) {
        if (!this.game.currentPiece) return null;
        const config = this.configs[this.difficulty];
        if (useBeam) {
            return this.beamSearchMoves(config.lookahead, config.beamWidth);
        } else {
            return this.greedySearchMoves(config.lookahead);
        }
    }

    // Greedy search (intermediate): 1-piece lookahead
    greedySearchMoves(lookahead=1) {
        let bestScore = -Infinity;
        let bestMove = null;
        const piece = this.game.currentPiece;
        for (let rotation = 0; rotation < 4; rotation++) {
            for (let x = -2; x < this.game.cols + 2; x++) {
                let test = this.simulateMove(piece, rotation, x);
                if (!test) continue;
                let score = this.evaluatePosition(test.testGrid, this.configs[this.difficulty].weights);
                // Lookahead scoring
                if (lookahead > 1) {
                    // stub for future (expert)
                } else if (lookahead === 1 && this.game.nextPiece) {
                    // simulate next piece
                    for (let nextRot=0; nextRot<4; nextRot++) {
                        for (let nextX=-2; nextX<this.game.cols+2; nextX++) {
                            const nextTest = this.simulateMove(this.game.nextPiece, nextRot, nextX, test.testGrid);
                            if (!nextTest) continue;
                            score += 0.5*this.evaluatePosition(nextTest.testGrid, this.configs[this.difficulty].weights);
                        }
                    }
                }
                if (score > bestScore) {
                    bestScore = score;
                    bestMove = { rotation, x };
                }
            }
        }
        return bestMove;
    }

    // Expert: beam search with 2-3 piece lookahead
    beamSearchMoves(lookahead=3, beamWidth=8) {
        // Beam search implementation
        let beam = [{ grid: this.game.grid.map(row=>[...row]), moves: [], piece: this.game.currentPiece, score: 0 }];
        let queue = beam;
        let pieces = [];
        pieces.push(this.game.currentPiece);
        if (this.game.nextPiece) pieces.push(this.game.nextPiece);
        if (lookahead >= 3) {
            // generate third piece randomly
            pieces.push(this.game.getRandomPiece());
        }
        const weights = this.configs['expert'].weights;

        for (let d = 0; d < lookahead && d < pieces.length; d++) {
            let candidates = [];
            for (let node of queue) {
                const piece = pieces[d];
                for (let rotation = 0; rotation < 4; rotation++) {
                    for (let x = -2; x < this.game.cols + 2; x++) {
                        let test = this.simulateMove(piece, rotation, x, node.grid);
                        if (!test) continue;
                        let score = node.score + this.evaluatePosition(test.testGrid, weights);
                        candidates.push({
                            grid: test.testGrid,
                            moves: node.moves.concat([{ rotation, x }]),
                            piece,
                            score
                        });
                    }
                }
            }
            candidates.sort((a, b) => b.score - a.score);
            queue = candidates.slice(0, beamWidth);
        }
        if (queue.length === 0) return null;
        // Take first move of best candidate
        return queue[0].moves[0];
    }

    simulateMove(piece, rotation, x, baseGrid=null) {
        let tempPiece = JSON.parse(JSON.stringify(piece));
        // Rotate
        for (let i=0;i<rotation;i++) {
            tempPiece.shape = rotateMatrix(tempPiece.shape);
        }
        tempPiece.x = x;
        tempPiece.y = 0;
        // Collision check
        const gameCols = this.game.cols;
        const gameRows = this.game.rows;
        if (!tempPiece.shape) return null;
        if (tempPiece.x < -2 || tempPiece.x > gameCols + 2) return null;
        // Drop to lowest valid position
        let y = 0;
        let collided = false;
        while (!collided) {
            tempPiece.y = y;
            collided = this.collision(tempPiece, baseGrid, 0, 1);
            if (!collided) y++;
        }
        tempPiece.y = y - 1;
        // Apply to grid
        let testGrid = baseGrid ? baseGrid.map(row=>[...row]) : this.game.grid.map(row=>[...row]);
        for (let row = 0; row < tempPiece.shape.length; row++) {
            for (let col = 0; col < tempPiece.shape[row].length; col++) {
                if (tempPiece.shape[row][col]) {
                    const gridX = tempPiece.x + col;
                    const gridY = tempPiece.y + row;
                    if (
                        gridX >= 0 && gridX < gameCols &&
                        gridY >= 0 && gridY < gameRows
                    ) {
                        testGrid[gridY][gridX] = tempPiece.color || 1;
                    }
                }
            }
        }
        // Compute heights
        let heights = new Array(gameCols).fill(0);
        for (let col = 0; col < gameCols; col++) {
            for (let row = 0; row < gameRows; row++) {
                if (testGrid[row][col]) {
                    heights[col] = gameRows - row;
                    break;
                }
            }
        }
        return { testGrid, heights };
    }

    collision(piece, grid=null, offsetX=0, offsetY=0, newShape=null) {
        const shape = newShape || piece.shape;
        const x = piece.x + offsetX;
        const y = piece.y + offsetY;
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const newX = x + col;
                    const newY = y + row;
                    if (newX < 0 || newX >= this.game.cols || newY >= this.game.rows) {
                        return true;
                    }
                    const testGrid = grid || this.game.grid;
                    if (newY >= 0 && testGrid[newY][newX]) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    evaluatePosition(testGrid, weights) {
        let score = 0;
        let holes = 0;
        let heights = new Array(this.game.cols).fill(0);
        let completedLines = 0;
        let bumpiness = 0;

        // Heights
        for (let col = 0; col < this.game.cols; col++) {
            for (let row = 0; row < this.game.rows; row++) {
                if (testGrid[row][col]) {
                    heights[col] = this.game.rows - row;
                    break;
                }
            }
        }

        // Holes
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
        // Bumpiness
        for (let col = 0; col < this.game.cols - 1; col++) {
            bumpiness += Math.abs(heights[col] - heights[col + 1]);
        }
        const avgHeight = heights.reduce((a, b) => a + b, 0) / heights.length;
        // Random factor for beginner
        let randVal = 0;
        if (weights.random) randVal = (Math.random() - 0.5) * weights.random;

        score += holes * weights.holes;
        score += bumpiness * weights.bumpiness;
        score += avgHeight * weights.avgHeight;
        score += completedLines * weights.completedLines;
        score += randVal;
        return score;
    }

    executeMove(move) {
        // Move piece to desired rotation/x, then hard drop
        if (!move) return;
        for (let r = 0; r < 4; r++) {
            let rotatedShape = this.game.currentPiece.shape;
            for (let i = 0; i < move.rotation; i++) {
                rotatedShape = rotateMatrix(rotatedShape);
            }
            this.game.currentPiece.shape = rotatedShape;
        }
        this.game.currentPiece.x = move.x;
        // Drop down
        while (!this.game.collision(0, 1)) {
            this.game.currentPiece.y++;
        }
        // Lock and spawn new piece
        this.game.lockPiece();
    }

    // Documentation helper
    getWeightDocumentation() {
        const doc = [];
        for (const level in this.configs) {
            doc.push({
                level,
                weights: this.configs[level].weights,
                lookahead: this.configs[level].lookahead,
                search: this.configs[level].search || '',
                speed: this.configs[level].speed
            });
        }
        return doc;
    }
}

// Matrix rotation utility
function rotateMatrix(matrix) {
    const rows = matrix.length;
    const cols = matrix[0].length;
    const result = Array(cols).fill(null).map(() => Array(rows).fill(0));
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            result[col][rows - row - 1] = matrix[row][col];
        }
    }
    return result;
}
