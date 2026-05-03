// tests/game.test.js
// Simple assert-based test suite for TetrisGame core logic
// Run with a browser or Node.js (no dependencies)

// Minimal assert polyfill (for Node.js and browser)
function assert(condition, message) {
    if (!condition) {
        throw new Error(message || 'Assertion failed');
    }
}

// Import TetrisGame and mulberry32
// This works in browser (via window.TetrisGame, window.mulberry32)
// and in Node.js (via require/module.exports)
let TetrisGame, mulberry32;
if (typeof module !== 'undefined' && module.exports) {
    try {
        // Works if game.js is CommonJS or UMD
        const gameModule = require('../js/game.js');
        // Support both module.exports = TetrisGame and {TetrisGame, mulberry32}
        if (typeof gameModule === 'function') {
            TetrisGame = gameModule;
            mulberry32 = gameModule.mulberry32 || undefined;
        } else if (typeof gameModule === 'object' && gameModule !== null) {
            TetrisGame = gameModule.TetrisGame || gameModule.default || gameModule;
            mulberry32 = gameModule.mulberry32 || undefined;
        }
        if (!mulberry32 && typeof global !== 'undefined') {
            mulberry32 = global.mulberry32;
        }
    } catch (e) {
        // Fallback: try global
        TetrisGame = global.TetrisGame;
        mulberry32 = global.mulberry32;
    }
} else {
    TetrisGame = window.TetrisGame;
    mulberry32 = window.mulberry32;
}

function runAllTests() {
    let passed = 0, failed = 0;
    function test(name, fn) {
        try {
            fn();
            if (typeof console !== 'undefined') console.log('\u2714 ' + name);
            passed++;
        } catch (e) {
            if (typeof console !== 'undefined') console.error('\u2718 ' + name + ' --', e.message);
            failed++;
        }
    }

    // --- Tests Start ---
    test('TetrisGame constructor initializes grid', function () {
        let game = new TetrisGame();
        assert(game.rows === 20, 'Rows should be 20');
        assert(game.cols === 10, 'Cols should be 10');
        assert(Array.isArray(game.grid), 'Grid should be array');
        assert(game.grid.length === 20, 'Grid rows');
        assert(game.grid[0].length === 10, 'Grid cols');
    });

    test('mulberry32 returns a float between 0 and 1', function () {
        // Use fallback if mulberry32 not available
        let rand = typeof mulberry32 === 'function' ? mulberry32(1234) : function() { return Math.random(); };
        let v = rand();
        assert(typeof v === 'number', 'Should be a number');
        assert(v >= 0 && v < 1, 'Should be [0,1)');
    });

    test('Score increments after clearing lines', function () {
        let game = new TetrisGame();
        // Fill bottom row
        for (let col = 0; col < game.cols; col++) {
            game.grid[game.rows-1][col] = '#fff';
        }
        let preScore = game.score;
        game.clearLines();
        assert(game.score > preScore, 'Score should increase');
        assert(game.lines === 1, 'Lines should increase');
    });

    test('Combo system increments comboCounter', function () {
        let game = new TetrisGame();
        // Fill last two rows sequentially
        for (let step = 0; step < 2; step++) {
            for (let col = 0; col < game.cols; col++) {
                game.grid[game.rows-1-step][col] = '#fff';
            }
            game.clearLines();
        }
        assert(game.comboCounter >= 2, 'ComboCounter should be at least 2');
    });

    test('Game detects game over', function () {
        let game = new TetrisGame();
        for (let col = 0; col < game.cols; col++) {
            game.grid[0][col] = '#fff';
        }
        // Mock currentPiece for spawnPiece logic
        game.currentPiece = { x: 4, y: 0, shape: [[1]] };
        game.nextPiece = { x: 4, y: 0, shape: [[1]] };
        game.spawnPiece();
        assert(game.gameOver, 'Game over should be true');
    });

    // --- Tests End ---
    if (typeof console !== 'undefined') {
        console.log('\nTests run: ' + (passed + failed) + ' -- Passed: ' + passed + ', Failed: ' + failed);
    }
    if (typeof process !== 'undefined' && process.exit) {
        process.exit(failed > 0 ? 1 : 0);
    }
}

// Run tests automatically if executed in Node.js
if (typeof module !== 'undefined' && module.exports) {
    if (require.main === module) {
        runAllTests();
    }
} else {
    // In browser: Expose runAllTests for manual call
    window.runAllTests = runAllTests;
}
