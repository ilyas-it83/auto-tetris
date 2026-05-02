// tests/test-garbage-system.js
const assert = (cond, msg) => {
    if (!cond) throw new Error(msg);
};

function testGarbageLineFormula() {
    const game = new TetrisGame();
    // Line clear garbage: 1=0, 2=1, 3=2, 4=4
    assert(game.handleGarbageSend(1, null, false, false) === 0, 'Single line clear = 0 garbage');
    assert(game.handleGarbageSend(2, null, false, false) === 1, 'Double line clear = 1 garbage');
    assert(game.handleGarbageSend(3, null, false, false) === 2, 'Triple line clear = 2 garbage');
    assert(game.handleGarbageSend(4, null, false, false) === 4, 'Tetris = 4 garbage');
    // T-spin bonuses: mini=1, single=2, double=4, triple=6
    assert(game.handleGarbageSend(1, 'mini', false, false) === 1, 'T-spin mini = 1 garbage');
    assert(game.handleGarbageSend(1, 1, false, false) === 2, 'T-spin single = 2 garbage');
    assert(game.handleGarbageSend(1, 2, false, false) === 4, 'T-spin double = 4 garbage');
    assert(game.handleGarbageSend(1, 3, false, false) === 6, 'T-spin triple = 6 garbage');
    // Combo multiplier
    game.comboChain = 3;
    assert(game.handleGarbageSend(2, null, true, false) === 1+3, 'Double+combo[3]=4 garbage');
    // Back-to-back garbage cancellation: cancels incoming if present
    game.pendingIncomingGarbage = 2;
    const sent = game.handleGarbageSend(4, null, false, true);
    assert(game.pendingIncomingGarbage === 0, 'Back-to-back cancels incoming garbage');
    assert(sent === 2, 'Tetris sends (4-2=2) garbage after cancel');
}

function testGarbageRowHoleRandomness() {
    const game = new TetrisGame();
    for (let i = 0; i < 10; i++) {
        let row = game.createGarbageRow();
        const holes = row.filter(x => x === 0).length;
        assert(holes === 1, 'Garbage row must have one hole');
    }
}

function testGarbageVisualQueue() {
    const game = new TetrisGame();
    game.receiveGarbage(5);
    assert(game.getIncomingGarbageBar() === 5, 'Incoming garbage bar reflects pending lines');
    game.processGarbageQueue(); // will start rising event
    assert(game.garbageRisingEvent, 'Garbage rising event triggered');
}

try {
    testGarbageLineFormula();
    testGarbageRowHoleRandomness();
    testGarbageVisualQueue();
    console.log('Garbage line system tests passed.');
} catch (e) {
    console.error('Garbage line system test failed:', e.message);
}
