// tests/combo.test.js
function simpleAssert(cond, msg) {
    if (!cond) throw new Error(msg);
}

function runComboTests() {
    let game = new TetrisGame();

    // Simulate direct line clears:
    // Prepare a grid with one line ready
    for (let i = 0; i < game.cols; i++) {
        game.grid[game.rows-1][i] = '#00ffff';
    }
    // Place and lock an O piece manually (no collision on drop)
    game.currentPiece = { type: 'O', shape: [[1,1],[1,1]], color: '#ffff00', x: 4, y: 17 };
    game.lockPiece();
    simpleAssert(game.comboCounter === 1, 'Combo should increment after first clear');
    simpleAssert(game.maxCombo === 1, 'Max combo updated on first');
    let scoreAfterFirst = game.score;

    // Clear a second line, stacking again
    for (let i = 0; i < game.cols; i++) {
        game.grid[game.rows-1][i] = '#00ffff';
    }
    game.currentPiece = { type: 'O', shape: [[1,1],[1,1]], color: '#ffff00', x: 4, y: 17 };
    game.lockPiece();
    simpleAssert(game.comboCounter === 2, 'Combo should increment after second clear');
    simpleAssert(game.maxCombo === 2, 'Max combo updated');
    simpleAssert(game.score > scoreAfterFirst, 'Score should increase after combo');

    // Place a block without line clear, should break combo
    game.currentPiece = { type:'O', shape: [[1,1],[1,1]], color: '#ffff00', x: 0, y:0 };
    game.lockPiece();
    simpleAssert(game.comboCounter === 0, 'Combo should break without line clear');
    simpleAssert(game.comboEffectType === 'break', 'Combo break effect type set');

    // Test combo garbage
    for (let i = 0; i < game.cols; i++) {
        game.grid[game.rows-1][i] = '#00ffff';
    }
    game.currentPiece = { type: 'O', shape: [[1,1],[1,1]], color: '#ffff00', x: 4, y: 17 };
    game.lockPiece(); // Combo: 1
    for (let i = 0; i < game.cols; i++) {
        game.grid[game.rows-1][i] = '#00ffff';
    }
    game.currentPiece = { type: 'O', shape: [[1,1],[1,1]], color: '#ffff00', x: 4, y: 17 };
    game.lockPiece(); // Combo: 2
    simpleAssert(game.comboGarbage === 1, 'Combo garbage (combo/2) checked for 2 combo');
    for (let i = 0; i < game.cols; i++) {
        game.grid[game.rows-1][i] = '#00ffff';
    }
    game.currentPiece = { type: 'O', shape: [[1,1],[1,1]], color: '#ffff00', x: 4, y: 17 };
    game.lockPiece(); // Combo: 3
    simpleAssert(game.comboGarbage === 1, 'Combo garbage (combo/2) checked for 3 combo');
    simpleAssert(game.pendingSentGarbage > 0, 'Pending garbage sending checked');
    console.log('All combo system tests passed!');
}

if (typeof window === 'undefined') {
    // Node.js: fake minimal TetrisGame class context
    global.TetrisGame = require('../js/game.js').TetrisGame;
    runComboTests();
}
