<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Combo System Test</title></head>
<body>
<script>
function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'Assertion failed');
}
function mockDocumentCombo() {
    if (typeof document !== 'undefined') return;
    global.document = {
        getElementById: (id) => {
            return {
                textContent: '',
                style: {display:''},
                className:'',
                addEventListener: ()=>{},
            };
        }
    };
}
// Load game.js as a global if not already loaded.
// In browser, TetrisGame would already be global; in Node, try require.
var TetrisGame;
(function(){
    if (typeof window !== 'undefined' && window.TetrisGame) {
        TetrisGame = window.TetrisGame;
    } else if (typeof require !== 'undefined') {
        TetrisGame = require('../js/game.js');
    }
})();
mockDocumentCombo();
let game = new TetrisGame();
game.reset();
// Simulate line clears
function simulateLineClears(counts) {
    counts.forEach(c => {
        game.handleLineClear(c);
    });
}
// 1. Combo starts on consecutive clears
simulateLineClears([1, 1, 1]);
assert(game.comboCounter === 3, 'Combo counter should be 3');
assert(game.maxCombo === 3, 'Max combo should be 3');
assert(game.score > 0, 'Score should increase for combos');
// 2. Combo break
simulateLineClears([0]);
assert(game.comboCounter === 0, 'Combo counter resets on non-clear');
// 3. Score awarded properly
let comboScoreTable = [0,50,100,150];
let g = new TetrisGame();
g.reset();
function simulateLineClearsAlt(gameInst, counts) {
    counts.forEach(c => {
        gameInst.handleLineClear(c);
    });
}
simulateLineClearsAlt(g, [1]); // Combo 1: +50
g.score = g.score||0;
simulateLineClearsAlt(g, [1]); // Combo 2: +100
similateLineClearsAlt(g, [1,1]); // Combo 3+: +150 twice
assert(g.score === 50+100+150+150, 'Score must match combo bonuses');
// 4. Max combo updates
let g2 = new TetrisGame();
g2.reset();
simulateLineClearsAlt(g2, [1,1,0,1,1,1,1]);
assert(g2.maxCombo === 4, 'Max combo should be highest chain');
console.log('Combo System tests passed.');
</script>
</body>
</html>
