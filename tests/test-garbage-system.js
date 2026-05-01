// tests/test-garbage-system.js
function assert(cond, msg) {
    if (!cond) throw new Error('Assertion failed: ' + msg);
}

// Create game instance
const game = new TetrisGame();

// Simulate sending garbage for multi-line clear
function testMultiLineGarbage() {
    game.visualOutgoingGarbage = 0;
    game.processLineClear({ lines: 2, tspinType: null, comboCount: 1, backToBack: false });
    assert(game.visualOutgoingGarbage === 1, '2 lines clear should send 1 garbage');
    game.visualOutgoingGarbage = 0;
    game.processLineClear({ lines: 3, tspinType: null, comboCount: 1, backToBack: false });
    assert(game.visualOutgoingGarbage === 2, '3 lines clear should send 2 garbage');
    game.visualOutgoingGarbage = 0;
    game.processLineClear({ lines: 4, tspinType: null, comboCount: 1, backToBack: false });
    assert(game.visualOutgoingGarbage === 4, '4 lines clear should send 4 garbage');
}

testMultiLineGarbage();

function testTSpinGarbage() {
    game.visualOutgoingGarbage = 0;
    game.processLineClear({ lines: 1, tspinType: 'mini', comboCount: 1, backToBack: false });
    assert(game.visualOutgoingGarbage === 1, 'T-spin Mini should send 1 garbage');
    game.visualOutgoingGarbage = 0;
    game.processLineClear({ lines: 1, tspinType: 'single', comboCount: 1, backToBack: false });
    assert(game.visualOutgoingGarbage === 2, 'T-spin Single should send 2 garbage');
    game.visualOutgoingGarbage = 0;
    game.processLineClear({ lines: 2, tspinType: 'double', comboCount: 1, backToBack: false });
    assert(game.visualOutgoingGarbage === 4, 'T-spin Double should send 4 garbage');
    game.visualOutgoingGarbage = 0;
    game.processLineClear({ lines: 3, tspinType: 'triple', comboCount: 1, backToBack: false });
    assert(game.visualOutgoingGarbage === 6, 'T-spin Triple should send 6 garbage');
}

testTSpinGarbage();

function testComboMultiplier() {
    game.visualOutgoingGarbage = 0;
    game.processLineClear({ lines: 2, tspinType: null, comboCount: 4, backToBack: false });
    assert(game.visualOutgoingGarbage === 4, 'Combo multiplier adds properly: 1 base + 3 combo = 4');
}

testComboMultiplier();

function testGarbageCancel() {
    game.visualIncomingGarbage = 3;
    game.visualOutgoingGarbage = 0;
    game.processLineClear({ lines: 4, tspinType: null, comboCount: 1, backToBack: true });
    assert(game.visualIncomingGarbage === 0, 'Back-to-back clears cancel incoming garbage');
}

testGarbageCancel();

console.log('Garbage line tests passed!');
