// tests/combo-system.test.js
// Simple assert-style test: run in browser or Node.js
function assert(condition, msg) {
    if (!condition) throw new Error(msg);
}

// Simulate minimal TetrisGame environment
var TetrisGame;
if (typeof window !== 'undefined' && window.TetrisGame) {
    TetrisGame = window.TetrisGame;
} else {
    TetrisGame = require('../js/game.js');
}

function mockPiece(x, y, color, shape) {
    return {x: x, y: y, color: color, shape: shape};
}

function runComboTests() {
    var game = new TetrisGame();
    // Fill simple grid
    game.grid = game.createGrid();

    // 1. Place piece that clears one line
    game.currentPiece = mockPiece(0, game.rows - 2, '#ff00ff', [[1]]);
    game.grid[game.rows-1] = new Array(game.cols).fill('#abc'); // make bottom row full
    game.placePiece();
    assert(game.comboCounter === 1, 'Combo should be 1 after first line clear');
    assert(game.maxCombo === 1, 'Max combo should be updated');
    assert(game.score >= 50, 'Score should contain combo bonus');

    // 2. Place piece that clears again (consecutive)
    game.currentPiece = mockPiece(0, game.rows - 2, '#ff00ff', [[1]]);
    game.grid[game.rows-1] = new Array(game.cols).fill('#abc');
    game.placePiece();
    assert(game.comboCounter === 2, 'Combo should be 2 after second consecutive clear');
    assert(game.maxCombo === 2, 'Max combo should be updated');
    assert(game.score >= 150, 'Score should contain more combo bonus');

    // 3. Place piece that does NOT clear
    game.currentPiece = mockPiece(0, game.rows - 2, '#ff00ff', [[1]]);
    game.grid[game.rows-3] = new Array(game.cols).fill(0); // ensure no clear
    game.placePiece();
    assert(game.comboCounter === 0, 'Combo should break if piece doesn\'t clear');
    assert(game.comboBreak === true, 'Combo break flag should be set');

    // 4. Place piece that clears again (start new combo)
    game.currentPiece = mockPiece(0, game.rows - 2, '#ff00ff', [[1]]);
    game.grid[game.rows-1] = new Array(game.cols).fill('#abc');
    game.placePiece();
    assert(game.comboCounter === 1, 'Combo should reset to 1');
    assert(game.maxCombo >= 2, 'Max combo persists');
}

if (typeof window !== 'undefined') {
    window.runComboTests = runComboTests;
} else {
    module.exports = runComboTests;
}

// To run:
// - In browser: open a test HTML that loads game.js and this file, then call runComboTests()
// - In Node.js: require game.js and this file, then call runComboTests()
