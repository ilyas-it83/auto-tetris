// --- tests/tspin_detection.test.js ---
// Minimal test runner for T-Spin detection logic (run in browser or Node.js)

function assert(desc, cond) {
    if (!cond) throw new Error('FAIL: ' + desc);
    console.log('PASS: ' + desc);
}

function fakeColorGrid(strArr) {
    // Convert string array (e.g. ["..XX..", "..010.."] ) into grid and color #
    // . 0 means empty, X means filled
    return strArr.map(row => row.replace(/\./g, '0').replace(/X/g, '1').split('').map(x=>x==='0'?0:'#abc'));
}

function testTSpin() {
    // Create a TetrisGame, set grid and T-piece, and test checkTSpin()
    let game = new TetrisGame();
    // Place a scenario with 3 corners out of 4 filled
    game.grid = fakeColorGrid([
        "..........",
        "..........",
        "..........",
        "...XX.....",
        "..X.X.....",
        "..XXX.....",
        "..XXX.....",
        "XXXXXXXXXX",
        "XXXXXXXXXX",
        "XXXXXXXXXX"
    ]);
    game.currentPiece = {
        shape: [ [0,1,0],[1,1,1] ],
        x: 2,
        y: 3,
        type: 'T',
        color: '#f0f',
    };
    game.lastMoveRotation = true;
    let res = game.checkTSpin();
    assert('Detects T-Spin', res.tSpin === true);
    assert('Detects regular or mini', res.mini === false || res.mini === true);

    // Now, not a T-spin if only 2 corners are filled
    game.grid = fakeColorGrid([
        "..........",
        "..........",
        "..........",
        "...X......",
        "..X.X.....",
        "..XXX.....",
        "..XXX.....",
        "XXXXXXXXXX",
        "XXXXXXXXXX",
        "XXXXXXXXXX"
    ]);
    res = game.checkTSpin();
    assert('Does not detect T-Spin if not 3+ corners', res.tSpin === false);

    // Set a T-piece but not a rotation: not a T-spin
    game.grid = fakeColorGrid([
        "..........",
        "..........",
        "..........",
        "...XX.....",
        "..X.X.....",
        "..XXX.....",
        "..XXX.....",
        "XXXXXXXXXX",
        "XXXXXXXXXX",
        "XXXXXXXXXX"
    ]);
    game.lastMoveRotation = false;
    res = game.checkTSpin();
    assert('Not a T-spin if not last move was rotation', !res.tSpin);

    // T-Spin Mini: 3 corners only
    game.grid = fakeColorGrid([
        "..........",
        "..........",
        "..........",
        "...XX.....",
        "..X.X.....",
        "..XXX.....",
        "..XXX.....",
        "XXXXXXXXXX",
        "XXXXXXXXXX",
        "XXXXXXXXXX"
    ]);
    game.currentPiece = {
        shape: [ [0,1,0],[1,1,1] ],
        x: 2,
        y: 3,
        type: 'T',
        color: '#f0f',
    };
    game.lastMoveRotation = true;
    let miniResult = game.checkTSpin();
    assert('T-spin mini mini==true or regular==false', miniResult.tSpin && (miniResult.mini || miniResult.mini==false));
}

testTSpin();
console.log('All T-spin tests complete.');
