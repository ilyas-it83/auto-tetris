// node-test.js
// This test verifies that Node.js runtime is available for running Tetris engine tests
// and performs some basic checks on TetrisGame and mulberry32.
// It works directly in Node.js (no dependencies) and will skip itself gracefully in browsers.

// Simple assert utility
function assert(cond, msg) {
    if (!cond) throw new Error('Assertion failed: ' + msg);
}

// Check if running in Node.js
let isNode = typeof process !== 'undefined' && process.versions && process.versions.node;

if (!isNode) {
    // If not Node, do nothing
    console.log('node-test.js: Skipped (not Node.js environment)');
} else {
    // Require core game engine
    const TetrisGame = require('../js/game.js');
    // Require PRNG (mulberry32)
    const mulberry32 = require('../js/game.js').mulberry32;

    // Test: TetrisGame class exists
    assert(typeof TetrisGame === 'function', 'TetrisGame class is available');

    // Test: mulberry32 PRNG works
    let rng = mulberry32(123);
    let v1 = rng();
    let v2 = rng();
    assert(typeof v1 === 'number' && v1 >= 0 && v1 < 1, 'mulberry32 produces valid random number');
    assert(v1 !== v2, 'mulberry32 produces new value each call');

    // Test: TetrisGame can initialize
    let game = new TetrisGame();
    assert(Array.isArray(game.grid), 'Game grid is array');
    assert(game.cols === 10, 'Game columns is 10');
    assert(game.rows === 20, 'Game rows is 20');
    assert(game.score === 0, 'Score starts at 0');
    assert(game.level === 1, 'Level starts at 1');

    // Test: Combo system properties exist
    assert(typeof game.comboCounter === 'number', 'comboCounter property exists');
    assert(Array.isArray(game.comboScoreTable), 'comboScoreTable property exists');

    console.log('node-test.js: All tests passed!');
}
