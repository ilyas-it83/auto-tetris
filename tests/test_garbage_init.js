// tests/test_garbage_init.js
if (typeof require !== 'undefined') var TetrisGame = require('../js/game.js');

function assert(condition, msg) {
    if (!condition) throw new Error(msg || 'Assertion failed');
}

function testGarbageInitialization() {
    var game = new TetrisGame();
    // Ensure empty grid after constructor
    for (var y = 0; y < game.rows; y++) {
        for (var x = 0; x < game.cols; x++) {
            assert(game.grid[y][x] === 0, 'Initial field cell not empty');
        }
    }
    // Apply 4 garbage rows with hole at column 3
    game.applyGarbageRows(4, 3);
    // Check bottom 4 rows
    for (var r = game.rows - 4; r < game.rows; r++) {
        for (var c = 0; c < game.cols; c++) {
            if (c === 3) {
                assert(game.grid[r][c] === 0, 'Garbage row did not set hole');
            } else {
                assert(game.grid[r][c] === 'garbage', 'Garbage row did not set garbage');
            }
        }
    }
    // Now, reset and test addGarbage (with PRNG determinism)
    game.resetField();
    game.garbageHoleSeed = 123;
    game.prng = typeof mulberry32 !== 'undefined' ? mulberry32(123) : (TetrisGame.mulberry32 ? TetrisGame.mulberry32(123) : (()=>0.5));
    game.addGarbage(2);
    // Holes must be in-bounds, and value must be correct
    for (var r = game.rows - 2; r < game.rows; r++) {
        var holes = 0;
        for (var c = 0; c < game.cols; c++) {
            if (game.grid[r][c] === 0) holes++;
            else assert(game.grid[r][c] === 'garbage', 'addGarbage: cell value incorrect');
        }
        assert(holes === 1, 'addGarbage: more than one hole in row');
    }
}

(function(){
    try {
        testGarbageInitialization();
        if (typeof document !== 'undefined') {
            let d = document.createElement('pre');
            d.textContent = 'test_garbage_init.js: PASSED';
            document.body.appendChild(d);
        } else {
            // Node.js
            console.log('test_garbage_init.js: PASSED');
        }
    } catch(e) {
        if (typeof document !== 'undefined') {
            let d = document.createElement('pre');
            d.textContent = 'test_garbage_init.js: FAILED\n' + e;
            d.style.color = 'red';
            document.body.appendChild(d);
        } else {
            console.error('test_garbage_init.js: FAILED', e);
        }
        if (typeof process !== 'undefined' && process.exit) process.exit(1);
    }
})();
