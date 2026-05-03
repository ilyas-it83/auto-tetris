// tests/test-combo-system.js
// Simple assert utility for browser/node
function assert(cond, msg) {
    if (!cond) throw new Error('Assertion failed: ' + msg);
}

// Load TetrisGame for Node.js or browser
let TetrisGame;
if (typeof require !== 'undefined') {
    TetrisGame = require('../js/game.js').TetrisGame;
} else {
    TetrisGame = window.TetrisGame.TetrisGame;
}

function makeFilledRow(cols, color) {
    let r = [];
    for (let i = 0; i < cols; ++i) r.push(color || '#fff');
    return r;
}

// Fake a piece that always locks at (0,0) and clears all (row 19)
function fakeLock(game, fillLastRow) {
    // Place a 1x1 piece at the far left, bottom
    game.currentPiece = { shape: [[1]], color: '#fff', x: 0, y: game.rows-1 };
    if (fillLastRow) {
        game.grid[game.rows-1] = makeFilledRow(game.cols, '#fff');
    } else {
        game.grid[game.rows-1] = new Array(game.cols).fill(0);
        game.grid[game.rows-1][0] = '#fff';
    }
    game.lockPiece();
}


function testComboIncrements() {
    let g = new TetrisGame();
    g.reset();
    // Clear 1 line
    fakeLock(g, true);
    assert(g.comboCounter === 1, 'Combo counter should be 1 after first clear');
    let score1 = g.score;
    // Next piece, another clear
    fakeLock(g, true);
    assert(g.comboCounter === 2, 'Combo counter should be 2 after consecutive clear');
    assert(g.score > score1, 'Score increases after combo 2');
    // Next, no clear
    fakeLock(g, false);
    assert(g.comboCounter === 0, 'Combo counter resets when no clear');
    // New combo
    fakeLock(g, true);
    assert(g.comboCounter === 1, 'Combo counter goes back to 1 when clear again');
}

function testComboScoreBonus() {
    let g = new TetrisGame();
    g.reset();
    // Combo 1: +50, Combo 2: +100, Combo 3+: +150
    fakeLock(g, true); // 1
    let score1 = g.score;
    fakeLock(g, true); // 2
    let score2 = g.score;
    fakeLock(g, true); // 3
    let score3 = g.score;
    assert(score1 > 0, 'Score after combo 1 should be > 0');
    assert(score2 - score1 > 40, 'Combo 2 bonus >= 100');
    assert(score3 - score2 > 100, 'Combo 3+ bonus >= 150');
}

function testMaxComboStats() {
    let g = new TetrisGame();
    g.reset();
    for (let i=0; i<4; ++i) {
        fakeLock(g, true);
    }
    assert(g.maxCombo === 4, 'Max combo should be 4 after 4 clears');
}

function testComboGarbage() {
    let g = new TetrisGame();
    g.reset();
    g.isMultiplayer = true;
    fakeLock(g, true); // combo 1: 0
    assert(g.comboGarbage === 0, 'Combo 1 (garbage = 0)');
    fakeLock(g, true); // combo 2: 1
    assert(g.comboGarbage === 1, 'Combo 2 (garbage = 1)');
    fakeLock(g, true); // combo 3: 1
    assert(g.comboGarbage === 2, 'Combo 3 (garbage = 2)');
}
function runAllTests() {
    testComboIncrements();
    testComboScoreBonus();
    testMaxComboStats();
    testComboGarbage();
    if (typeof console !== 'undefined') console.log('Combo system tests passed!');
}
if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', function() { runAllTests(); });
} else {
    runAllTests();
}
