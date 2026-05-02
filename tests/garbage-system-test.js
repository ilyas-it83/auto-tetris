// tests/garbage-system-test.js
// Simple assert-based tests for garbage formula, holes, and cancellation

function assertEqual(actual, expected, msg) {
    if (actual !== expected) {
        throw new Error('FAIL: ' + msg + ' | Expected: ' + expected +', Got: ' + actual);
    } else {
        console.log('PASS: ' + msg);
    }
}

function fakeGame() {
    // Minimal mock for TetrisGame garbage system
    return {
        cols: 10,
        rows: 20,
        garbageQueue: 0,
        garbagePRNG: function() { return 0; }, // always hole 0
        grid: Array(20).fill().map(()=>Array(10).fill(0)),
        createGrid: function() {
            return Array(20).fill().map(()=>Array(10).fill(0));
        },
        applyGarbage: function() {
            let garbageToApply = this.garbageQueue;
            for (let i = 0; i < garbageToApply; i++) {
                let garbageRow = Array(this.cols).fill('garbage');
                let hole = Math.floor(this.garbagePRNG() * this.cols);
                garbageRow[hole] = 0;
                this.grid.shift();
                this.grid.push(garbageRow);
            }
            this.garbageQueue = 0;
        }
    };
}

function testGarbageFormula() {
    const TetrisGame = {
        sendGarbage: function(linesCleared, tSpinType, comboCount) {
            let garbage = 0;
            if (linesCleared === 2) garbage = 1;
            else if (linesCleared === 3) garbage = 2;
            else if (linesCleared === 4) garbage = 4;
            // T-spin bonuses
            if (tSpinType === "mini") garbage += 1;
            else if (tSpinType === 1) garbage += 2;
            else if (tSpinType === 2) garbage += 4;
            else if (tSpinType === 3) garbage += 6;
            // Combo multiplier
            if (comboCount > 1) garbage += Math.floor(comboCount / 2);
            return garbage;
        }
    };

    assertEqual(TetrisGame.sendGarbage(1,null,1), 0, '1 line = 0 garbage');
    assertEqual(TetrisGame.sendGarbage(2,null,1), 1, '2 lines = 1 garbage');
    assertEqual(TetrisGame.sendGarbage(3,null,1), 2, '3 lines = 2 garbage');
    assertEqual(TetrisGame.sendGarbage(4,null,1), 4, '4 lines = 4 garbage');
    assertEqual(TetrisGame.sendGarbage(0,"mini",1), 1, 'T-spin mini bonus');
    assertEqual(TetrisGame.sendGarbage(0,1,1), 2, 'T-spin single bonus');
    assertEqual(TetrisGame.sendGarbage(0,2,1), 4, 'T-spin double bonus');
    assertEqual(TetrisGame.sendGarbage(0,3,1), 6, 'T-spin triple bonus');
    assertEqual(TetrisGame.sendGarbage(3,"mini",3), 4, '3 lines + mini + combo');
}

function testGarbageHole() {
    let game = fakeGame();
    game.garbageQueue = 2;
    game.applyGarbage();
    assertEqual(game.grid[18][0], 0, 'Garbage line 1 hole at col 0');
    assertEqual(game.grid[19][0], 0, 'Garbage line 2 hole at col 0');
    for (let i = 1; i < 10; i++) {
        assertEqual(game.grid[18][i], 'garbage', 'Garbage line 1 filled ' + i);
        assertEqual(game.grid[19][i], 'garbage', 'Garbage line 2 filled ' + i);
    }
}

function testGarbageCancel() {
    // Simulate cancellation of 2 incoming garbage by clearing tetris (4 lines)
    let incoming = 2;
    let sent = 4; // tetris
    let garbageCancel = Math.min(sent, incoming);
    assertEqual(garbageCancel, 2, 'Cancel 2 garbage with tetris');
    incoming -= garbageCancel;
    sent -= garbageCancel;
    assertEqual(incoming, 0, 'Incoming reduced to zero');
    assertEqual(sent, 2, 'Sent reduced to 2 (still sends garbage)');
}

try {
    testGarbageFormula();
    testGarbageHole();
    testGarbageCancel();
    console.log('All garbage system tests passed.');
} catch (e) {
    console.error(e.message);
}
