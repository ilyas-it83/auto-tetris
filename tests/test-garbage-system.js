// tests/test-garbage-system.js
const TetrisGame = (typeof require !== 'undefined') ? require('../js/game.js') : window.TetrisGame;

function assert(condition, msg) {
    if (!condition) throw new Error('Assertion failed: ' + msg);
}

function testGarbageFormula() {
    const g = new TetrisGame();
    // Normal clears
    assert(g.calculateGarbage(1, 'normal', null, 0, false) === 0, 'Single line no garbage');
    assert(g.calculateGarbage(2, 'normal', null, 0, false) === 1, 'Double line garbage');
    assert(g.calculateGarbage(3, 'normal', null, 0, false) === 2, 'Triple line garbage');
    assert(g.calculateGarbage(4, 'normal', null, 0, false) === 4, 'Tetris line garbage');
    // T-spin
    assert(g.calculateGarbage(1, 'tspin', 'mini', 0, false) === 1, 'T-spin mini garbage');
    assert(g.calculateGarbage(1, 'tspin', 'single', 0, false) === 2, 'T-spin single garbage');
    assert(g.calculateGarbage(1, 'tspin', 'double', 0, false) === 4, 'T-spin double garbage');
    assert(g.calculateGarbage(1, 'tspin', 'triple', 0, false) === 6, 'T-spin triple garbage');
}

function testComboMultiplier() {
    const g = new TetrisGame();
    // Combo
    assert(g.calculateGarbage(2, 'normal', null, 2, false) === 2, 'Double line w/ 2 combo = 1+1');
    assert(g.calculateGarbage(4, 'normal', null, 3, false) === 6, 'Tetris w/ 3 combo = 4+2');
}

function testBackToBackCancel() {
    const g = new TetrisGame();
    g.garbageQueue = 3;
    assert(g.calculateGarbage(4, 'normal', null, 0, true) === 1, 'Tetris (4), cancel 3, 1 left');
    g.garbageQueue = 4;
    assert(g.calculateGarbage(4, 'normal', null, 0, true) === 0, 'Tetris (4), cancel all 4');
}

function testGarbageRise() {
    const g = new TetrisGame();
    // Add garbage
    g.queueIncomingGarbage(3);
    assert(g.garbageQueue === 3, 'Garbage queue 3');
    g.applyGarbageLines();
    assert(g.garbageQueue === 0, 'Garbage queue emptied');
    var garbageRows = g.grid.slice(0, 3);
    garbageRows.forEach(row => {
        let holes = row.filter(cell => cell === 0).length;
        assert(holes === 1, 'Garbage line has one hole');
    });
}

function testVisualBar() {
    const g = new TetrisGame();
    g.sendGarbage(5);
    assert(g.visualGarbageBar === 5, 'Visual outgoing bar 5');
    g.queueIncomingGarbage(4);
    assert(g.visualIncomingGarbage === 4, 'Visual incoming bar 4');
}

function runAll() {
    testGarbageFormula();
    testComboMultiplier();
    testBackToBackCancel();
    testGarbageRise();
    testVisualBar();
    console.log('All garbage system tests passed!');
}

if (typeof window !== 'undefined') {
    window.runGarbageSystemTests = runAll;
} else {
    runAll();
}
