// zen-mode.test.js
function assert(cond, msg) {
    if (!cond) throw new Error('[Test Failed] ' + msg);
}
function mockGame() {
    var TetrisGame = window.TetrisGame || (typeof require==='function'&&require('../js/game.js'));
    return new TetrisGame();
}
(function ZEN_MODE_TESTS(){
console.log('--- Zen mode tests ---');
let game = mockGame();
game.enableZenMode();
assert(game.zenMode, 'Zen mode flag should be true after enableZenMode');
assert(game.zenShowGrid, 'Zen mode grid flag should default true');
assert(game.zenShowGhost, 'Zen mode ghost flag should default true');
assert(game.zenShowTspinGuides, 'Zen mode tspin guides default true');
game.manualDrop();
assert(!game.gameOver, 'Zen mode must not trigger game over after manual drop');
game.currentPiece = {x:0,y:0,shape:[[1]],color:'#f00'};
game.grid[0][0] = 1; // fill top
let result = game.checkGameOver();
assert(result === false, 'Zen mode disables gameOver regardless board state');
game.disableZenMode();
assert(!game.zenMode, 'disableZenMode disables zenMode');
console.log('All Zen mode unit tests passed.');
})();
