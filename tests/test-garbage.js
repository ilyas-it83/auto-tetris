// Simple assert-based test for garbage formula
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// Mock TetrisGame
class MockGame {
    constructor() {
        this.cols = 10;
        this.rows = 20;
        this.grid = Array(this.rows).fill(0).map(() => Array(this.cols).fill(0));
        this.garbageQueue = 0;
        this.pendingSentGarbage = 0;
        this.comboCounter = 0;
        this.backToBack = false;
        this.lastClearType = null;
        this.lastWasTSpin = false;
        this.lastWasMini = false;
    }
    applyGarbageLogic(clearResult) {
        let garbage = 0;
        if (clearResult.tSpin) {
            if (clearResult.mini) { garbage = 1; }
            else {
                if (clearResult.linesCleared === 1) garbage = 2;
                else if (clearResult.linesCleared === 2) garbage = 4;
                else if (clearResult.linesCleared === 3) garbage = 6;
            }
        } else {
            const formula = [0, 0, 1, 2, 4];
            garbage = formula[clearResult.linesCleared] || 0;
        }
        if (clearResult.combo > 1 && clearResult.linesCleared > 0) {
            garbage += clearResult.combo - 1;
        }
        if (clearResult.backToBack && garbage > 0) {
            garbage = Math.max(0, garbage - 1);
        }
        this.pendingSentGarbage = garbage;
        return garbage;
    }
}

(function testGarbageFormulas() {
    let game = new MockGame();
    // Test line clears
    assert(game.applyGarbageLogic({linesCleared:1,tSpin:false,mini:false,combo:1,backToBack:false})===0, '1 line clear');
    assert(game.applyGarbageLogic({linesCleared:2,tSpin:false,mini:false,combo:1,backToBack:false})===1, '2 lines clear');
    assert(game.applyGarbageLogic({linesCleared:3,tSpin:false,mini:false,combo:1,backToBack:false})===2, '3 lines clear');
    assert(game.applyGarbageLogic({linesCleared:4,tSpin:false,mini:false,combo:1,backToBack:false})===4, 'Tetris');
    // T-spins
    assert(game.applyGarbageLogic({linesCleared:1,tSpin:true,mini:true,combo:1,backToBack:false})===1, 'T-spin mini');
    assert(game.applyGarbageLogic({linesCleared:1,tSpin:true,mini:false,combo:1,backToBack:false})===2, 'T-spin single');
    assert(game.applyGarbageLogic({linesCleared:2,tSpin:true,mini:false,combo:1,backToBack:false})===4, 'T-spin double');
    assert(game.applyGarbageLogic({linesCleared:3,tSpin:true,mini:false,combo:1,backToBack:false})===6, 'T-spin triple');
    // Combo multiplier
    assert(game.applyGarbageLogic({linesCleared:2,tSpin:false,mini:false,combo:3,backToBack:false})===3, 'Combo on 2 lines');
    // Back-to-back cancellation
    assert(game.applyGarbageLogic({linesCleared:4,tSpin:false,mini:false,combo:1,backToBack:true})===3, 'B2B Tetris');
    console.log('Garbage logic tests passed.');
})();
