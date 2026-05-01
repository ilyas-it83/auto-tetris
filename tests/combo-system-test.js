// tests/combo-system-test.js
// Run in Node or in browser using <script>
if (typeof require !== 'undefined') {
    var TetrisGame = require('../js/game.js');
}
function assert(cond, msg) {
    if (!cond) throw new Error(msg||'Assertion failed');
}
function simulateLineClear(game, times) {
    // Fill the bottom line with blocks, drop a single I piece on top
    for (let t=0;t<times;t++) {
        for (let i=0; i<game.cols; i++) {
            game.grid[game.rows-1][i] = '#00ffdd';
        }
        game.currentPiece = {
            shape: [[1,1,1,1]],
            color: '#00ffff',
            x: 0, y: 0
        };
        game.lockPiece();
    }
}
console.log('Combo System Test suite:');
let g = new (typeof TetrisGame!=='undefined' ? TetrisGame : window.TetrisGame)();
g.reset();
// Test: No combo at start
assert(g.comboCounter === 0, 'Combo must be 0 at start');
// Test: Single line clear activates combo 1
simulateLineClear(g, 1);
assert(g.comboCounter === 1, 'Combo increases to 1 after clear');
assert(g.getComboScore() === 50, 'Combo 1 gives +50 pts');
// Another line clear: combo 2, +100 pts
simulateLineClear(g, 1);
assert(g.comboCounter === 2, 'Combo increases to 2 after another clear');
assert(g.getComboScore() === 100, 'Combo 2 gives +100 pts');
// Third consecutive clear: combo 3, +150 pts
simulateLineClear(g, 1);
assert(g.comboCounter === 3, 'Combo increases to 3 after another clear');
assert(g.getComboScore() === 150, 'Combo 3+ gives +150 pts');
// Fourth consecutive clear: combo 4, still 150 pts
simulateLineClear(g, 1);
assert(g.comboCounter === 4, 'Combo increases to 4');
assert(g.getComboScore() === 150, 'Combo 4+ still gives +150 pts');
// Break combo by not clearing
// Simulate a piece that doesn't clear
let startScore = g.score;
g.currentPiece = { shape: [[1]], color:'#00f',x:0,y:0 };
g.lockPiece();
assert(g.comboCounter === 0, 'Combo resets to 0 after no clear');
assert(g.getComboScore() === 0, 'No combo score after break');
// Now clear again: should go back to combo 1
simulateLineClear(g, 1);
assert(g.comboCounter === 1, 'Combo goes back to 1 after a clear');
// Check maxCombo tracking
assert(g.maxCombo >= 4, 'maxCombo tracked at highest combo value');
console.log('All combo system tests passed!');
