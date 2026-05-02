// tests/test-garbage.js
// Simple assert-based browser/Node test for garbage line system

function assert(condition, msg) {
    if (!condition) throw new Error(msg||"Assertion failed");
}

(function(){
    var TetrisGame = (typeof require==='function') ? require('../js/game.js') : window.TetrisGame;
    var game = new TetrisGame();
    // --- Test 1: Garbage formula for clears ---
    function fillRows(game, n) {
        for (let row = game.rows - n; row < game.rows; row++) {
            for (let col = 0; col < game.cols; col++) {
                game.grid[row][col]='a';
            }
        }
    }
    game.currentPiece = {
        type: 'I',
        color: '#fff',
        shape: [[1,1,1,1]],
        x: 3,
        y: game.rows-4
    };
    fillRows(game,1);
    let res = game.lock(); // lock should trigger clear
    assert(res.cleared===1, 'Should clear 1 line');
    assert(res.garbageSent===0, 'No garbage for single clear');

    game = new TetrisGame();
    game.currentPiece = {
        type: 'O',
        color: '#fff',
        shape: [[1,1],[1,1]],
        x: 4,
        y: game.rows-3
    };
    fillRows(game,2);
    let res2 = game.lock();
    assert(res2.cleared===2, 'Should clear 2 lines');
    assert(res2.garbageSent===1, 'Garbage=1 for double line clear');

    // --- Test 2: Incoming garbage is queued and animated ---
    game = new TetrisGame();
    game.queueIncomingGarbage(3);
    assert(game.pendingIncomingGarbage===3, 'Incoming garbage queued');
    game.currentPiece = {
        type: 'I', color:'#fff',shape:[[1,1,1,1]],x:3,y:1
    };
    let r = game.lock(); // Should not clear line, result: applies garbage
    assert(game.garbageRisingEvent===true, 'Should start garbage animation');
    assert(game.garbageRiseRows.length===3, 'Correct number of garbage rows');
    // Fake animation finish:
    game.garbageRiseTimer = 0;
    game.updateGarbageRisingAnimation();
    assert(game.grid.slice(-3).every(row=>row.includes('garbage')), 'Garbage rows at bottom');

    // --- Test 3: Combo grants extra garbage ---
    game = new TetrisGame();
    fillRows(game,2);
    game.currentPiece = { type:'O',color:'#fff',shape:[[1,1],[1,1]],x:4,y:game.rows-3 };
    let res3 = game.lock(); // clear
    fillRows(game,2);
    game.currentPiece = { type:'O',color:'#fff',shape:[[1,1],[1,1]],x:4,y:game.rows-3 };
    let res4 = game.lock(); // clear again --> combo
    assert(res4.garbageSent===2, 'Combo bonus=comboCounter-1, so double clear in combo=2 outgoing');
    console.log('All garbage line system tests passed.');
})();
