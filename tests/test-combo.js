// Run this in browser console or load via <script> in tests/index.html
function assert(cond, msg) {
    if (!cond) throw new Error('Assert failed: ' + (msg || ''));
}

function testComboSystem() {
    let game = new TetrisGame();
    // Prepare manual grid/piece
    game.grid = game.createGrid();
    game.currentPiece = {
        shape: [[1]],
        color: '#f00',
        x: 0,
        y: 19,
        type: 'T',
    };
    // Place first piece, no line clear
    game.lockPiece();
    assert(game.comboCounter === 0, 'Combo should not start if no line clear');
    // Place next piece clearing a line
    game.grid[19] = Array(game.cols).fill('#111');
    game.grid[19][0] = 0; // leave one cell
    game.currentPiece = {
        shape: [[1]],
        color: '#f00',
        x: 0,
        y: 19,
        type: 'T',
    };
    game.lockPiece();
    assert(game.comboCounter === 1, 'Combo counter should be 1 after first clear');
    // Place piece for second consecutive clear
    game.grid[18] = Array(game.cols).fill('#222');
    game.grid[18][1] = 0;
    game.currentPiece = {
        shape: [[1]],
        color: '#0f0',
        x:1,
        y:18,
        type:'O',
    };
    game.lockPiece();
    assert(game.comboCounter === 2, 'Combo counter should be 2');
    // Now, place a piece that does NOT clear
    game.currentPiece = {
        shape: [[1]],
        color: '#00f',
        x: 2,
        y: 17,
        type: 'I',
    };
    game.lockPiece();
    assert(game.comboCounter === 0, 'Combo should reset when placing without clear');
    // Check max combo
    assert(game.maxCombo === 2, 'Max combo should be 2');
    // Test scoring bonus
    let game2 = new TetrisGame();
    game2.currentPiece = { shape: [[1]], color: '#0fc', x:0, y:19, type:'L'};
    game2.grid[19] = Array(game2.cols).fill('#999');
    game2.grid[19][0]=0;
    let startScore = game2.score;
    game2.lockPiece();
    let bonus1 = game2.score - startScore - 100; // linesCleared*100 is default
    assert(bonus1 === 50, 'Combo 1 should give +50 points');
    // Combo 2
    game2.grid[18] = Array(game2.cols).fill('#699');
    game2.grid[18][1]=0;
    game2.currentPiece = { shape: [[1]], color: '#0fa', x:1, y:18, type:'O'};
    startScore = game2.score;
    game2.lockPiece();
    let bonus2 = game2.score - startScore - 100;
    assert(bonus2 === 100, 'Combo 2 should give +100 points');
    // Combo 3
    game2.grid[17] = Array(game2.cols).fill('#c99');
    game2.grid[17][2]=0;
    game2.currentPiece = { shape: [[1]], color:'#0ae', x:2, y:17, type:'Z'};
    startScore = game2.score;
    game2.lockPiece();
    let bonus3 = game2.score - startScore - 100;
    assert(bonus3 === 150, 'Combo 3+ should give +150 points');
    console.log('All combo system tests passed!');
}
testComboSystem();
