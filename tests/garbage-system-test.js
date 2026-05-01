// tests/garbage-system-test.js
// Simple assert test runner for Tetris garbage system

function assert(cond, msg) {
    if (!cond) throw new Error(msg || "Assertion failed");
}

function stubGame() {
    let g = new TetrisGame();
    g.grid = g.createGrid();
    return g;
}

function testGarbageFormula() {
    let g = stubGame();
    // Non-T-spin clears
    assert(g.garbageAmount(1, false, false) === 0, "1 line clear should send 0 garbage");
    assert(g.garbageAmount(2, false, false) === 1, "2 line clear should send 1 garbage");
    assert(g.garbageAmount(3, false, false) === 2, "3 line clear should send 2 garbage");
    assert(g.garbageAmount(4, false, false) === 4, "Tetris clear should send 4 garbage");

    // T-spin
    assert(g.garbageAmount(1, true, true) === 1, "T-spin Mini should send 1 garbage");
    assert(g.garbageAmount(1, true, false) === 2, "T-spin Single should send 2 garbage");
    assert(g.garbageAmount(2, true, false) === 4, "T-spin Double should send 4 garbage");
    assert(g.garbageAmount(3, true, false) === 6, "T-spin Triple should send 6 garbage");
}

function testGarbageQueueReception() {
    let g = stubGame();
    assert(g.garbageQueue === 0, "Initial garbage queue == 0");
    g.receiveGarbage(4);
    assert(g.garbageQueue === 4, "Receiving garbage adds to queue");
}

function testAddGarbageLinesRandomHole() {
    let g = stubGame();
    g.grid = g.createGrid();
    g.addGarbageLines(2);
    let lastRow = g.grid[g.rows-1];
    let lastRowHoles = lastRow.reduce((a, c) => a + (c === 0 ? 1 : 0), 0);
    assert(lastRowHoles === 1, "Each garbage row should have exactly 1 hole");
}

function testComboBonusGarbage() {
    let g = stubGame();
    assert(g.comboGarbageAmount(0) === 0, "Combo 0 = 0");
    assert(g.comboGarbageAmount(1) === 1, "Combo 1 = 1");
    assert(g.comboGarbageAmount(2) === 1, "Combo 2 = 1");
    assert(g.comboGarbageAmount(3) === 2, "Combo 3 = 2");
    assert(g.comboGarbageAmount(4) === 4, "Combo 4 = 4");
    assert(g.comboGarbageAmount(20) === 4, "Combo >=4 = 4");
}

function runGarbageSystemTests() {
    console.log('Tetris Garbage System Tests');
    testGarbageFormula();
    testGarbageQueueReception();
    testAddGarbageLinesRandomHole();
    testComboBonusGarbage();
    console.log('All garbage system tests passed!');
}

if (typeof window === 'undefined') {
    // Node.js
    global.TetrisGame = require('../js/game.js').TetrisGame;
    runGarbageSystemTests();
}
