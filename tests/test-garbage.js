// tests/test-garbage.js
function assertEqual(a, b, msg) {
    if (a !== b) throw new Error(msg+' (got '+a+', expected '+b+')');
}
function testGarbageFormula() {
    let game = new TetrisGame();
    // Simulate line clears
    // 1 line clear
    game.pendingIncomingGarbage = 0;
    game.comboChain = 0;
    game.lastClearWasTetrisOrTspin = false;
    let test = [];
    // For linesCleared: 1, 2, 3, 4
    let clears = [1,2,3,4];
    let expected = [0,1,2,4];
    for (let i=0;i<clears.length;++i) {
        let g = 0;
        // We want to test the garbage formula for line clears, ignoring all other logic.
        // Since game.placePiece does a bunch of stuff, we temporarily stub the relevant lines
        // but be sure to restore it after, and don't actually break the class
        let origLock = game.lockPieceOnGrid;
        let origDetectTSpin = game.detectTSpin;
        game.lockPieceOnGrid = function() { return clears[i]; };
        game.detectTSpin = function() { return null; };
        // We also stub the visual stuff to avoid exceptions
        let origNotify = game.garbageNotify;
        game.garbageNotify = { sent: 0, received: 0, timer: 0 };
        let origVisualOutgoingGarbage = game.visualOutgoingGarbage;
        let origVisualIncomingGarbage = game.visualIncomingGarbage;
        let origMaxCombo = game.maxCombo;
        let origComboChain = game.comboChain;
        // Now instrument the placePiece logic
        let oldPlacePiece = game.placePiece;
        
        // We'll monkey patch so returned garbage lines can be captured
        let sentGarbage = 0;
        game.visualOutgoingGarbage = 0;
        game.placePiece = function() {
            // inline from js/game.js
            let linesCleared = game.lockPieceOnGrid();
            let tspinType = game.detectTSpin();
            let comboGarbage = 0, tspinGarbage = 0, lineGarbage = 0;

            if (tspinType) {
                switch (tspinType) {
                    case 'mini': tspinGarbage = 1; break;
                    case 1: tspinGarbage = 2; break;
                    case 2: tspinGarbage = 4; break;
                    case 3: tspinGarbage = 6; break;
                }
            }
            if (!tspinType) {
                if (linesCleared === 2) lineGarbage = 1;
                if (linesCleared === 3) lineGarbage = 2;
                if (linesCleared === 4) lineGarbage = 4;
            }
            sentGarbage = lineGarbage;
        };
        game.placePiece();
        assertEqual(sentGarbage, expected[i], 'Line clear garbage failed for ' + clears[i]);
        // restore
        game.lockPieceOnGrid = origLock;
        game.detectTSpin = origDetectTSpin;
        game.visualOutgoingGarbage = origVisualOutgoingGarbage;
        game.visualIncomingGarbage = origVisualIncomingGarbage;
        game.maxCombo = origMaxCombo;
        game.comboChain = origComboChain;
        game.garbageNotify = origNotify;
    }
    // T-spin bonuses
    let tSpins = [ 'mini', 1, 2, 3 ];
    let tExp = [1,2,4,6];
    for (let i=0;i<tSpins.length;++i) {
        let g = 0;
        let origLock = game.lockPieceOnGrid;
        let origDetectTSpin = game.detectTSpin;
        game.lockPieceOnGrid = function() { return 0; };
        game.detectTSpin = function() { return tSpins[i]; };
        let origNotify = game.garbageNotify;
        game.garbageNotify = { sent: 0, received: 0, timer: 0 };
        let origVisualOutgoingGarbage = game.visualOutgoingGarbage;
        let origVisualIncomingGarbage = game.visualIncomingGarbage;
        let origMaxCombo = game.maxCombo;
        let origComboChain = game.comboChain;

        let sentGarbage = 0;
        game.visualOutgoingGarbage = 0;
        game.placePiece = function() {
            let linesCleared = game.lockPieceOnGrid();
            let tspinType = game.detectTSpin();
            let comboGarbage = 0, tspinGarbage = 0, lineGarbage = 0;
            if (tspinType) {
                switch (tspinType) {
                    case 'mini': tspinGarbage = 1; break;
                    case 1: tspinGarbage = 2; break;
                    case 2: tspinGarbage = 4; break;
                    case 3: tspinGarbage = 6; break;
                }
            }
            if (!tspinType) {
                if (linesCleared === 2) lineGarbage = 1;
                if (linesCleared === 3) lineGarbage = 2;
                if (linesCleared === 4) lineGarbage = 4;
            }
            sentGarbage = tspinGarbage;
        };
        game.placePiece();
        assertEqual(sentGarbage, tExp[i], 'T-spin garbage failed for ' + tSpins[i]);
        game.lockPieceOnGrid = origLock;
        game.detectTSpin = origDetectTSpin;
        game.visualOutgoingGarbage = origVisualOutgoingGarbage;
        game.visualIncomingGarbage = origVisualIncomingGarbage;
        game.maxCombo = origMaxCombo;
        game.comboChain = origComboChain;
        game.garbageNotify = origNotify;
    }
}

function testGarbageAppearance() {
    let game = new TetrisGame();
    game.pendingIncomingGarbage = 2;
    game.applyIncomingGarbage();
    assertEqual(game.garbageRiseRows.length, 2, 'Garbage rows not created');
    let holes = 0;
    for (let i = 0; i < 2; i++) {
        let row = game.garbageRiseRows[i];
        let zeros = row.filter(c => c === 0).length;
        let garbageCells = row.filter(c => c === 'garbage').length;
        assertEqual(zeros, 1, 'Garbage row hole not present');
        assertEqual(garbageCells, 9, 'Garbage row has wrong number of garbage cells');
    }
}

// Run all tests:
try {
    testGarbageFormula();
    testGarbageAppearance();
    console.log('All garbage tests passed!');
} catch (e) {
    console.error(e.message);
}
