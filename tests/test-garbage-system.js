// tests/test-garbage-system.js
(function () {
    var TetrisGame = typeof window !== 'undefined' ? window.TetrisGame : (typeof module !== 'undefined' && module.exports ? require('../js/game.js') : window.TetrisGame);
    function assert(cond, msg) {
        if (!cond) throw new Error('Assertion failed: ' + msg);
    }
    // Garbage formula tests
    var game = new TetrisGame();
    var tests = [];

    function makeGridFilled(rows) {
        let grid = [];
        for (let r = 0; r < game.rows; r++) {
            let fill = (r >= game.rows - rows) ? new Array(game.cols).fill('#eee') : new Array(game.cols).fill(0);
            grid.push(fill);
        }
        return grid;
    }

    // 2-line clear: Should send 1
    game.grid = makeGridFilled(2);
    game.checkLineClear();
    tests.push(game.garbageQueue === 1);

    // 3-line clear: Should send 2
    game.grid = makeGridFilled(3);
    game.garbageQueue = 0;
    game.checkLineClear();
    tests.push(game.garbageQueue === 2);

    // 4-line clear: Should send 4
    game.grid = makeGridFilled(4);
    game.garbageQueue = 0;
    game.checkLineClear();
    tests.push(game.garbageQueue === 4);

    // T-spin Mini bonus (simulate):
    game.garbageQueue = 0;
    game.processGarbageSend(0, "mini");
    tests.push(game.garbageQueue === 1);

    // T-spin Single bonus:
    game.garbageQueue = 0;
    game.processGarbageSend(0, 1);
    tests.push(game.garbageQueue === 2);

    // T-spin Double bonus:
    game.garbageQueue = 0;
    game.processGarbageSend(0, 2);
    tests.push(game.garbageQueue === 4);

    // T-spin Triple bonus:
    game.garbageQueue = 0;
    game.processGarbageSend(0, 3);
    tests.push(game.garbageQueue === 6);

    // Combo multiplier:
    game.garbageQueue = 0;
    game.processGarbageSend(4, null, false, 4);
    // 4 line = 4, combo 4 => 4 * 1 = 4 bonus, total 8
    tests.push(game.garbageQueue === 8);

    // Garbage Cancel:
    game.pendingIncomingGarbage = 5;
    game.processGarbageSend(4, null, true);
    tests.push(game.pendingIncomingGarbage === 0);

    // Garbage Receiving:
    game.pendingIncomingGarbage = 0;
    game.receiveGarbage(3);
    tests.push(game.pendingIncomingGarbage === 3);
    assert(tests.every(Boolean), 'Garbage system tests passed.');
    if (typeof window !== 'undefined') {
        alert('All Garbage System Tests Passed!');
    } else {
        console.log('All Garbage System Tests Passed!');
    }
}());
