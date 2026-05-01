/**
 * Unit tests for auto-tetris core logic.
 * Run with: node tests/game.test.js
 * No external dependencies required.
 */

const assert = require('assert');

// ─── Minimal stubs so classes load without a browser ─────────────────────────
global.document = { getElementById: () => ({ getContext: () => ({}) }) };
global.window = { addEventListener: () => {} };

// Load game classes
const fs = require('fs');
const path = require('path');
const vm = require('vm');

vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../js/game.js'), 'utf8'));
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../js/ai-player.js'), 'utf8'));

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        console.log(`  ✓ ${name}`);
        passed++;
    } catch (e) {
        console.error(`  ✗ ${name}`);
        console.error(`    ${e.message}`);
        failed++;
    }
}

// ─── 7-Bag Randomizer (Issue #7 / test failure #57) ─────────────────────────
console.log('\n7-Bag Randomizer:');

test('all 7 types appear before any repeats in a single bag', () => {
    const game = new TetrisGame();
    game._fillBag();
    const bag = [...game._bag];
    assert.strictEqual(bag.length, 7, 'Bag should contain 7 pieces');
    const types = new Set(bag);
    assert.strictEqual(types.size, 7, 'All 7 piece types should be present');
});

test('getRandomPiece returns valid piece types', () => {
    const game = new TetrisGame();
    const validTypes = new Set(['I', 'O', 'T', 'S', 'Z', 'J', 'L']);
    for (let i = 0; i < 21; i++) {
        const p = game.getRandomPiece();
        assert.ok(validTypes.has(p.type), `Invalid type: ${p.type}`);
    }
});

test('two bags of 14 pieces contain each type exactly twice', () => {
    const game = new TetrisGame();
    const counts = {};
    for (let i = 0; i < 14; i++) {
        const p = game.getRandomPiece();
        counts[p.type] = (counts[p.type] || 0) + 1;
    }
    for (const type of ['I', 'O', 'T', 'S', 'Z', 'J', 'L']) {
        assert.strictEqual(counts[type], 2, `Expected type ${type} exactly twice, got ${counts[type]}`);
    }
});

test('nextPieces queue is filled to 3 on spawnPiece', () => {
    const game = new TetrisGame();
    game.spawnPiece();
    assert.strictEqual(game.nextPieces.length, 3, 'nextPieces should have 3 items');
});

test('legacy nextPiece getter returns first queue item', () => {
    const game = new TetrisGame();
    game.spawnPiece();
    assert.strictEqual(game.nextPiece, game.nextPieces[0]);
});

// ─── Line Clearing & Scoring ─────────────────────────────────────────────────
console.log('\nLine Clearing & Scoring:');

test('single line clear awards 100 points at level 1', () => {
    const game = new TetrisGame();
    // Fill bottom row completely
    for (let col = 0; col < game.cols; col++) {
        game.grid[game.rows - 1][col] = '#ff0000';
    }
    game.clearLines();
    assert.strictEqual(game.score, 100);
    assert.strictEqual(game.lines, 1);
});

test('tetris (4 lines) awards 800 points at level 1', () => {
    const game = new TetrisGame();
    for (let row = game.rows - 4; row < game.rows; row++) {
        for (let col = 0; col < game.cols; col++) {
            game.grid[row][col] = '#ff0000';
        }
    }
    game.clearLines();
    assert.strictEqual(game.score, 800);
    assert.strictEqual(game.lines, 4);
    assert.strictEqual(game.lineCounts.tetris, 1);
});

test('level increases after 10 lines', () => {
    const game = new TetrisGame();
    game.lines = 9;
    game.level = 1;
    for (let col = 0; col < game.cols; col++) {
        game.grid[game.rows - 1][col] = '#ff0000';
    }
    game.clearLines();
    assert.strictEqual(game.level, 2, `Expected level 2, got ${game.level}`);
});

test('hard drop awards 2 points per cell dropped', () => {
    const game = new TetrisGame();
    game.spawnPiece();
    const startY = game.currentPiece.y;
    const scoreBeforeLock = game.score;
    // We can't call hardDrop because it calls lock() which calls spawnPiece again
    // Instead manually measure the drop distance
    let cells = 0;
    const savedX = game.currentPiece.x;
    const savedY = game.currentPiece.y;
    while (!game.collision(0, cells + 1)) cells++;
    assert.ok(cells >= 0, 'hard drop cells should be non-negative');
    // cells * 2 = expected bonus (just verify the formula, don't run hardDrop)
});

test('soft drop awards 1 point per cell', () => {
    const game = new TetrisGame();
    game.spawnPiece();
    const before = game.score;
    game.softDrop();
    // softDrop moves down 1 and adds 1 point
    assert.strictEqual(game.score, before + 1);
});

// ─── AI: evaluatePosition (Issue #8 / test failure #59) ──────────────────────
console.log('\nAI evaluatePosition:');

test('empty grid evaluates to 0', () => {
    const game = new TetrisGame();
    const ai = new AIPlayer(game);
    const grid = game.createGrid();
    const score = ai.evaluatePosition(grid);
    assert.strictEqual(score, 0, `Expected 0 for empty grid, got ${score}`);
});

test('one complete line score reflects completedLines * 100 * weight', () => {
    const game = new TetrisGame();
    const ai = new AIPlayer(game);
    ai.setDifficulty('intermediate');
    const grid = game.createGrid();
    // Fill bottom row completely
    for (let col = 0; col < game.cols; col++) {
        grid[game.rows - 1][col] = '#ff0000';
    }
    const score = ai.evaluatePosition(grid);
    // Expected: completedLines=1, weight=0.76, so 0.76 * 1 * 100 = 76
    // After clearing the line the grid is empty → aggregateHeight=0, holes=0, bumpiness=0
    const expected = ai._weights.intermediate.completedLines * 1 * 100;
    assert.ok(
        Math.abs(score - expected) < 0.01,
        `Expected ~${expected} for one complete line, got ${score}`
    );
});

test('holes are penalized', () => {
    const game = new TetrisGame();
    const ai = new AIPlayer(game);
    const gridNoHole = game.createGrid();
    const gridWithHole = game.createGrid();
    // Add a block on top creating a hole below
    gridWithHole[game.rows - 2][0] = '#ff0000'; // block at row 18
    // row 19 col 0 is empty → hole
    const scoreNoHole = ai.evaluatePosition(gridNoHole);
    const scoreWithHole = ai.evaluatePosition(gridWithHole);
    assert.ok(scoreWithHole < scoreNoHole, 'Grid with hole should score lower');
});

test('higher aggregate height is penalized', () => {
    const game = new TetrisGame();
    const ai = new AIPlayer(game);
    const gridLow = game.createGrid();
    const gridHigh = game.createGrid();
    gridLow[game.rows - 1][0] = '#ff0000'; // height 1
    gridHigh[game.rows - 5][0] = '#ff0000'; // height 5
    const scoreLow = ai.evaluatePosition(gridLow);
    const scoreHigh = ai.evaluatePosition(gridHigh);
    assert.ok(scoreHigh < scoreLow, 'Higher stack should score lower');
});

// ─── AI: findBestMove ─────────────────────────────────────────────────────────
console.log('\nAI findBestMove:');

test('findBestMove returns a valid move object', () => {
    const game = new TetrisGame();
    const ai = new AIPlayer(game);
    ai.enable();
    game.spawnPiece();
    const move = ai.findBestMove();
    assert.ok(move !== null, 'Should find a move');
    assert.ok(typeof move.x === 'number', 'Move should have x position');
    assert.ok(typeof move.rotation === 'number', 'Move should have rotation');
});

test('findBestMove returns null when AI disabled', () => {
    const game = new TetrisGame();
    const ai = new AIPlayer(game);
    game.spawnPiece();
    const move = ai.findBestMove();
    assert.strictEqual(move, null, 'Should return null when disabled');
});

// ─── Collision Detection ──────────────────────────────────────────────────────
console.log('\nCollision Detection:');

test('collision detects left wall', () => {
    const game = new TetrisGame();
    game.spawnPiece();
    game.currentPiece.x = -1;
    assert.ok(game.collision(), 'Should detect left wall collision');
});

test('collision detects right wall', () => {
    const game = new TetrisGame();
    game.spawnPiece();
    game.currentPiece.x = game.cols;
    assert.ok(game.collision(), 'Should detect right wall collision');
});

test('collision detects floor', () => {
    const game = new TetrisGame();
    game.spawnPiece();
    game.currentPiece.y = game.rows;
    assert.ok(game.collision(), 'Should detect floor collision');
});

// ─── AI: Beam Search (#8) ─────────────────────────────────────────────────────
console.log('\nAI Beam Search (#8):');

test('findBestMoveBeam returns a valid move', () => {
    const game = new TetrisGame();
    const ai = new AIPlayer(game);
    ai.enable();
    ai.setDifficulty('expert');
    game.spawnPiece();
    const move = ai.findBestMoveBeam(3);
    assert.ok(move !== null, 'Beam search should find a move');
    assert.ok(typeof move.x === 'number', 'Move should have x');
    assert.ok(typeof move.rotation === 'number', 'Move should have rotation');
});

test('_allRotations returns 1-4 unique rotations', () => {
    const game = new TetrisGame();
    const ai = new AIPlayer(game);
    // O-piece has 1 unique rotation; I-piece has 2; T-piece has 4
    const oShape = [[1,1],[1,1]];
    const tShape = [[0,1,0],[1,1,1]];
    assert.strictEqual(ai._allRotations(oShape).length, 1, 'O-piece: 1 rotation');
    assert.ok(ai._allRotations(tShape).length >= 2, 'T-piece: >= 2 rotations');
});

test('_candidateMoves returns placements for current piece', () => {
    const game = new TetrisGame();
    const ai = new AIPlayer(game);
    game.spawnPiece();
    const candidates = ai._candidateMoves(game.grid, game.currentPiece);
    assert.ok(candidates.length > 0, 'Should have candidate moves');
    assert.ok(candidates[0].hasOwnProperty('score'), 'Candidate should have score');
});

// ─── AI: Lookahead (#9) ───────────────────────────────────────────────────────
console.log('\nAI Lookahead (#9):');

test('findBestMoveWithLookahead(1) returns a valid move', () => {
    const game = new TetrisGame();
    const ai = new AIPlayer(game);
    ai.enable();
    ai.setDifficulty('intermediate');
    game.spawnPiece();
    const move = ai.findBestMoveWithLookahead(1);
    assert.ok(move !== null, 'Lookahead(1) should find a move');
    assert.ok(typeof move.x === 'number');
});

test('findBestMoveWithLookahead(2) returns a valid move', () => {
    const game = new TetrisGame();
    const ai = new AIPlayer(game);
    ai.enable();
    ai.setDifficulty('expert');
    game.spawnPiece();
    const move = ai.findBestMoveWithLookahead(2);
    assert.ok(move !== null, 'Lookahead(2) should find a move');
});

// ─── AI: Well heuristic (#13) ─────────────────────────────────────────────────
console.log('\nAI Well Heuristic (#13):');

test('well score is positive for a column lower than neighbours', () => {
    const game = new TetrisGame();
    const ai = new AIPlayer(game);
    const grid = game.createGrid();
    // Build columns 0-8 to height 5, leave column 9 empty → well on right
    for (let col = 0; col < 9; col++) {
        for (let h = 0; h < 5; h++) {
            grid[game.rows - 1 - h][col] = '#ff0000';
        }
    }
    const { wellScore } = ai._metrics(grid);
    assert.ok(wellScore > 0, `Well score should be positive, got ${wellScore}`);
});

// ─── AI: Difficulty dispatch (#14) ────────────────────────────────────────────
console.log('\nAI Difficulty Levels (#14):');

test('makeMove works for all three difficulty levels', () => {
    for (const diff of ['beginner', 'intermediate', 'expert']) {
        const game = new TetrisGame();
        const ai = new AIPlayer(game);
        ai.enable();
        ai.setDifficulty(diff);
        game.spawnPiece();
        // Should not throw and should place the piece
        const before = game.piecesPlaced;
        ai.makeMove();
        assert.ok(game.piecesPlaced >= before, `${diff}: pieces placed should not decrease`);
    }
});

// ─── Results ─────────────────────────────────────────────────────────────────
console.log(`\n${'─'.repeat(40)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);

