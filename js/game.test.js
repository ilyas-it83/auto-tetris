const TetrisGame = require('./game.js');

// Simple test runner
let passed = 0, failed = 0;
function test(name, fn) {
    try {
        fn();
        console.log(`✅ ${name}`);
        passed++;
    } catch(e) {
        console.log(`❌ ${name}: ${e.message}`);
        failed++;
    }
}
function assert(condition, msg) {
    if (!condition) throw new Error(msg || 'Assertion failed');
}
function assertEqual(a, b, msg) {
    if (a !== b) throw new Error(msg || `Expected ${b}, got ${a}`);
}

// --- fillBag() tests ---

test('fillBag() produces exactly 7 pieces', () => {
    const game = new TetrisGame();
    game.fillBag();
    assertEqual(game.bag.length, 7, `Expected 7, got ${game.bag.length}`);
});

test('fillBag() contains all 7 piece types with no duplicates', () => {
    const game = new TetrisGame();
    game.fillBag();
    const types = new Set(game.bag);
    assertEqual(types.size, 7, 'Bag has duplicate types');
    for (const t of ['I', 'O', 'T', 'S', 'Z', 'J', 'L']) {
        assert(types.has(t), `Missing piece type: ${t}`);
    }
});

test('fillBag() shuffles (not always in same order) over many calls', () => {
    const game = new TetrisGame();
    const orders = new Set();
    for (let i = 0; i < 50; i++) {
        game.fillBag();
        orders.add(game.bag.join(''));
    }
    assert(orders.size > 1, 'fillBag() always returns same order — shuffle not working');
});

// --- getRandomPiece() / bag dealing tests ---

test('getRandomPiece() returns a valid piece object', () => {
    const game = new TetrisGame();
    const piece = game.getRandomPiece();
    assert(piece.shape && Array.isArray(piece.shape), 'Missing shape');
    assert(piece.color, 'Missing color');
    assert(['I','O','T','S','Z','J','L'].includes(piece.type), `Invalid type: ${piece.type}`);
});

test('Dealing 7 pieces from empty bag uses exactly one bag', () => {
    const game = new TetrisGame();
    const types = [];
    for (let i = 0; i < 7; i++) {
        types.push(game.getRandomPiece().type);
    }
    assertEqual(new Set(types).size, 7, 'First 7 pieces should cover all 7 types exactly once');
});

test('Bag refills automatically when empty', () => {
    const game = new TetrisGame();
    // Drain first bag
    for (let i = 0; i < 7; i++) game.getRandomPiece();
    assertEqual(game.bag.length, 0, 'Bag should be empty after 7 pieces');
    // Next piece should trigger refill
    game.getRandomPiece();
    // After refill and one pop, bag should have 6 remaining
    assertEqual(game.bag.length, 6, 'Bag should have 6 remaining after refill + 1 pop');
});

test('Sequential dealing: pieces come out in bag order (last-in, first-out via pop)', () => {
    const game = new TetrisGame();
    game.fillBag();
    const bagSnapshot = [...game.bag]; // copy before dealing
    for (let i = bagSnapshot.length - 1; i >= 0; i--) {
        const piece = game.getRandomPiece();
        assertEqual(piece.type, bagSnapshot[i], `Expected ${bagSnapshot[i]}, got ${piece.type} at position ${i}`);
    }
});

// --- Drought prevention (distribution) test ---

test('Over 700 pieces, no type exceeds 2/7 * 700 + 14 occurrences', () => {
    const game = new TetrisGame();
    const counts = {};
    for (let i = 0; i < 700; i++) {
        const p = game.getRandomPiece();
        counts[p.type] = (counts[p.type] || 0) + 1;
    }
    const maxAllowed = Math.ceil(2 / 7 * 700) + 14;
    for (const [type, count] of Object.entries(counts)) {
        assert(count <= maxAllowed, `Type ${type} appeared ${count} times, max allowed ${maxAllowed}`);
    }
});

// --- No more than 12 pieces between same type (window test) ---

test('In any window of 13 consecutive pieces, every type appears at least once (max drought = 12)', () => {
    const game = new TetrisGame();
    const sequence = [];
    for (let i = 0; i < 700; i++) {
        sequence.push(game.getRandomPiece().type);
    }
    const allTypes = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
    for (let i = 0; i <= sequence.length - 13; i++) {
        const window = sequence.slice(i, i + 13);
        const present = new Set(window);
        for (const type of allTypes) {
            assert(present.has(type), `Type ${type} missing from window [${i}, ${i+12}] — drought exceeded 12`);
        }
    }
});

// --- reset() test ---

test('reset() clears the bag', () => {
    const game = new TetrisGame();
    game.fillBag();
    assert(game.bag.length > 0, 'Bag should be non-empty before reset');
    game.reset();
    assertEqual(game.bag.length, 0, 'Bag should be empty after reset');
});

test('reset() resets score, lines, level, gameOver, paused', () => {
    const game = new TetrisGame();
    game.score = 1000;
    game.lines = 20;
    game.level = 3;
    game.gameOver = true;
    game.paused = true;
    game.reset();
    assertEqual(game.score, 0, 'score not reset');
    assertEqual(game.lines, 0, 'lines not reset');
    assertEqual(game.level, 1, 'level not reset');
    assertEqual(game.gameOver, false, 'gameOver not reset');
    assertEqual(game.paused, false, 'paused not reset');
});

// --- spawnPiece() / preview tests ---

test('spawnPiece() sets currentPiece and nextPiece', () => {
    const game = new TetrisGame();
    game.spawnPiece();
    assert(game.currentPiece !== null, 'currentPiece should be set');
    assert(game.nextPiece !== null, 'nextPiece (preview) should be set');
});

test('spawnPiece() advances the piece queue correctly', () => {
    const game = new TetrisGame();
    game.spawnPiece();
    const firstNext = game.nextPiece.type;
    game.spawnPiece();
    // The previous nextPiece should now be currentPiece
    assertEqual(game.currentPiece.type, firstNext, 'currentPiece should be previous nextPiece');
    assert(game.nextPiece !== null, 'nextPiece should still be set for preview');
});

test('spawnPiece() after reset still works correctly', () => {
    const game = new TetrisGame();
    game.spawnPiece();
    game.reset();
    game.spawnPiece();
    assert(game.currentPiece !== null, 'currentPiece should be set after reset');
    assert(game.nextPiece !== null, 'nextPiece should be set after reset');
});

// --- Summary ---
console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
