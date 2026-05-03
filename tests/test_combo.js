// Simple assert utility
function assertEqual(a, b, msg) { if (a !== b) throw new Error(msg+' ('+a+' !== '+b+')'); }

function runComboTests() {
    var TetrisGame;
    if (typeof module !== 'undefined' && module.exports) {
        // Node.js/CommonJS
        TetrisGame = require('../js/game.js');
        if (TetrisGame && TetrisGame.__esModule && TetrisGame.default) TetrisGame = TetrisGame.default;
    } else if (typeof window !== 'undefined' && window.TetrisGame) {
        TetrisGame = window.TetrisGame;
    } else {
        throw new Error('TetrisGame class not found');
    }
    var game = new TetrisGame();

    // Test: Combo increments with consecutive line clears
    game.processLineClear(1);
    assertEqual(game.getComboCounter(), 1, 'Combo should be 1 after first clear');
    game.processLineClear(2);
    assertEqual(game.getComboCounter(), 2, 'Combo should be 2 after second consecutive clear');
    game.processLineClear(3);
    assertEqual(game.getComboCounter(), 3, 'Combo should be 3 after third consecutive clear');
    game.processLineClear(0);
    assertEqual(game.getComboCounter(), 0, 'Combo should reset to 0 when no clear');

    // Test: Combo scoring
    game.score = 0;
    game.processLineClear(1);
    assertEqual(game.score, 50, 'Combo 1 should give 50 points');
    game.processLineClear(2);
    assertEqual(game.score, 150, 'Combo 2 should give 100 more points');
    game.processLineClear(3);
    assertEqual(game.score, 300, 'Combo 3 should give 150 more points');
    game.processLineClear(0); // break
    game.processLineClear(1);
    assertEqual(game.score, 350, 'Combo reset, should give 50 more points');

    // Test: Max combo tracked
    game.processLineClear(1);
    game.processLineClear(1);
    assertEqual(game.getMaxCombo(), 3, 'Max combo should stay at highest value');

    // Test: Multiplayer garbage
    game.isMultiplayer = true;
    game.comboCounter = 3;
    game.comboGarbage = 0;
    game.pendingSentGarbage = 0;
    game.processLineClear(1); // should bring combo to 4
    assertEqual(game.comboGarbage, 2, 'Combo 4 in multiplayer should send 2 garbage (floor(4/2))');

    if (typeof console !== 'undefined' && console.log) {
        console.log('All combo system tests passed!');
    }
}

if (
    (typeof module !== 'undefined' && module.exports) || 
    (typeof require !== 'undefined')
) {
    // Node.js
    runComboTests();
} else if (typeof window !== 'undefined') {
    // Browser: run after page load (manual or via <script> tag)
    window.runComboTests = runComboTests;
}
