// tests/game.test.js
// Basic test for js/game.js with Node and browser (assert required)

// Load js/game.js in Node.js environment
declareGlobal('TetrisGame', '../js/game.js');

describe('TetrisGame', function() {
    it('should initialize empty grid', function() {
        const g = new TetrisGame();
        for (let row of g.grid) {
            for (let cell of row) {
                assert(cell === 0, 'Grid not empty');
            }
        }
    });
    it('should increment score when lines cleared', function() {
        const g = new TetrisGame();
        g.grid[19] = Array(g.cols).fill(1);
        g.clearLines();
        assert(g.lines === 1, 'Lines not incremented');
        assert(g.score > 0, 'No score awarded');
    });
});

// --- Utility: Simple test framework for assert-based tests ---
function describe(name, fn) {
    console.log(name);
    fn();
}
function it(msg, fn) {
    try {
        fn();
        console.log('  \x1b[32m✓\x1b[0m', msg);
    } catch (e) {
        console.log('  \x1b[31m✗\x1b[0m', msg);
        throw e;
    }
}
function declareGlobal(name, relPath) {
    // Node only; browser already has window objects.
    if (typeof window === 'undefined' && typeof global !== 'undefined') {
        const exp = require(relPath);
        if (typeof exp === 'function') {
            global[name] = exp;
        } else if (typeof exp === 'object' && exp[name]) {
            global[name] = exp[name];
        } else {
            // module.exports = TetrisGame or {TetrisGame:..., ...}
            global[name] = exp;
        }
    }
}
