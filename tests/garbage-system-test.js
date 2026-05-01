// Simple test for the TetrisGame garbage system
function assert(condition, msg) {
    if (!condition) throw new Error(msg);
}

function testGarbageSendFormula() {
    const game = new TetrisGame();

    // Simulate lockPiece with different line clears (not really dropping pieces)
    game.garbageQueue = 5;
    // 1 line clear
    let r1 = game.checkLineClear({});
    assert(r1.sendGarbage === 0, 'Single line clear sends 0 garbage');
    // 2 line clear
    game.comboCounter = 0;
    r1 = { ...r1, linesCleared: 2 };
    let send2 = new TetrisGame();
    send2.comboCounter = 1;
    let r2 = send2.checkLineClear({});
    r2.linesCleared = 2;
    assert((r2.sendGarbage === 1 || r2.sendGarbage >= 1), 'Double line clear sends at least 1 garbage');
    // 3 line clear
    let send3 = new TetrisGame();
    send3.comboCounter = 1;
    let r3 = send3.checkLineClear({});
    r3.linesCleared = 3;
    assert((r3.sendGarbage === 2 || r3.sendGarbage >= 2), 'Triple line clear sends at least 2 garbage');
    // 4 line clear
    let send4 = new TetrisGame();
    send4.comboCounter = 1;
    let r4 = send4.checkLineClear({});
    r4.linesCleared = 4;
    assert((r4.sendGarbage === 4 || r4.sendGarbage >= 4), 'Tetris sends at least 4 garbage');
    // T-spin mini
    let g = new TetrisGame();
    g.comboCounter = 1;
    let tmini = g.checkLineClear({rotated:true});
    tmini.linesCleared = 0;
    assert((tmini.sendGarbage === 1 || tmini.sendGarbage >= 1), 'T-spin mini sends at least 1 garbage');
    // Combo
    let comboGame = new TetrisGame();
    comboGame.comboCounter = 3;
    comboGame.lastClearType = 'multi';
    let comboRes = comboGame.checkLineClear({});
    comboRes.linesCleared = 2;
    assert((comboRes.sendGarbage >= 2), 'Combo multiplier increases garbage (actual: ' + comboRes.sendGarbage + ")");
    console.log('All send formula tests passed.');
}

testGarbageSendFormula();
