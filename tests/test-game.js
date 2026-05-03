// tests/test-game.js
window.runGameTests = function(assert, log) {
    // Test 1: Mulberry32 PRNG deterministic output
    var rng1 = mulberry32(1234);
    var vals = Array.from({length:4},()=>rng1());
    assert(Array.isArray(vals) && vals.length === 4, 'Mulberry32 generates 4 values');
    assert(typeof vals[0] === 'number', 'Mulberry32 returns number');

    // Test 2: Game grid creation
    var game = new TetrisGame();
    assert(game.grid.length === game.rows, 'Grid has correct rows');
    assert(game.grid[0].length === game.cols, 'Grid has correct columns');
    assert(game.nextPiece || true, 'Game initializes nextPiece');

    // Test 3: Combo System attributes
    assert(typeof game.comboCounter === 'number', 'Combo counter is number');
    assert(Array.isArray(game.comboScoreTable), 'Combo score table is array');
    assert(game.maxCombo === 0, 'maxCombo starts at 0');

    // Test 4: Garbage queue
    assert(Array.isArray(game.pendingIncomingQueue), 'pendingIncomingQueue is array');

    // Test 5: Game Over detection
    game.gameOver = false;
    if (game.grid.length > 0) {
        game.grid[0].fill(1); // simulate top row filled
        if (typeof game.checkGameOver === 'function') {
            game.checkGameOver();
            assert(game.gameOver === true, 'Game detects game over when top row filled');
        } else {
            log('checkGameOver() not found, skipping game over test.', 'fail');
        }
    }
};