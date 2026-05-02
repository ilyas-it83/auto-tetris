// tests/test_garbage.js
function assert(cond, msg) {
    if (!cond) throw new Error(msg);
}

function dummyTetrisGame() {
    // Minimal stub to test garbage logic
    let TetrisGame;
    // Try to load TetrisGame class from different environments
    if (typeof module !== 'undefined' && typeof require === 'function') {
        // CommonJS (Node)
        TetrisGame = require('../js/game.js');
        if (TetrisGame && TetrisGame.TetrisGame) TetrisGame = TetrisGame.TetrisGame;
    } else if (typeof window !== 'undefined' && window.TetrisGame) {
        TetrisGame = window.TetrisGame;
    } else if (typeof self !== 'undefined' && self.TetrisGame) {
        TetrisGame = self.TetrisGame;
    }
    if (!TetrisGame || typeof TetrisGame !== 'function') {
        throw new Error('TetrisGame is not defined or could not be loaded');
    }
    let tg = new TetrisGame();
    return tg;
}

// 1. Garbage calculation logic
describe('Garbage calculation', function() {
    it('Single line clear (no tspin, combo)', function() {
        let game = dummyTetrisGame();
        let g = game.calculateGarbageSent(1, null, 0, false);
        assert(g === 0, '1 line should send 0 garbage');
    });
    it('Double line clear', function() {
        let game = dummyTetrisGame();
        let g = game.calculateGarbageSent(2, null, 0, false);
        assert(g === 1, '2 lines should send 1 garbage');
    });
    it('Triple line clear', function() {
        let game = dummyTetrisGame();
        let g = game.calculateGarbageSent(3, null, 0, false);
        assert(g === 2, '3 lines should send 2 garbage');
    });
    it('Tetris (4 lines)', function() {
        let game = dummyTetrisGame();
        let g = game.calculateGarbageSent(4, null, 0, false);
        assert(g === 4, '4 lines should send 4 garbage');
    });
    it('T-spin mini', function() {
        let game = dummyTetrisGame();
        let g = game.calculateGarbageSent(1, 'mini', 0, false);
        assert(g === 1, 'T-spin mini should send 1 garbage');
    });
    it('T-spin double', function() {
        let game = dummyTetrisGame();
        let g = game.calculateGarbageSent(2, 2, 0, false);
        assert(g === 4, 'T-spin double should send 4 garbage');
    });
    it('Combo bonus', function() {
        let game = dummyTetrisGame();
        let g = game.calculateGarbageSent(2, null, 3, false);
        assert(g === 1 + 2, 'Combo 3 with double should send 3 garbage');
    });
    it('B2B bonus for Tetris', function() {
        let game = dummyTetrisGame();
        let g = game.calculateGarbageSent(4, null, 0, true);
        assert(g === 5, 'Back-to-back Tetris should send 5 garbage');
    });
});

describe('Garbage reception and rising', function() {
    it('Queue and rise incoming garbage', function() {
        let game = dummyTetrisGame();
        game.receiveGarbage(3);
        assert(game.pendingIncomingGarbage === 3, '3 incoming garbage lines queued');
        assert(game.pendingIncomingQueue.length === 1, 'Queue length = 1');
    });
    it('Create garbage line with hole', function() {
        let game = dummyTetrisGame();
        let row = game.createGarbageLine();
        let holes = row.filter(x => x === 0).length;
        let garb = row.filter(x => x === 'garbage').length;
        assert(holes === 1, 'Exactly one hole in garbage row');
        assert(garb === game.cols-1, 'Rest are garbage blocks');
    });
});

function describe(name, fn) {
    console.log('Suite: ' + name);
    fn();
}
function it(msg, fn) {
    try {
        fn();
        console.log('\t\u2714 ' + msg);
    } catch(e) {
        console.error('\t\u2717 ' + msg + ': ' + e.message);
    }
}
