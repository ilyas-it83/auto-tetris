// tests/test_invisible_mode.js
function assertEqual(val, expected, msg) {
    if (val !== expected) throw new Error(msg + ': expected ' + expected + ', got ' + val);
}
function assert(cond, msg) {
    if (!cond) throw new Error('Assertion failed: ' + msg);
}
function testInvisibleModeLockAndVisibility() {
    let game = new TetrisGame();
    game.setInvisibleMode('medium');
    // Place a block at 5,10
    game.grid[10][5] = 'orange';
    game.invisibleGrid[10][5] = {visible: true, fade:1, placedAt: 0};
    assert(game.getCellVisibility(10, 5).visible === false, 'Medium invisible cell is invisible');

    game.setInvisibleMode('easy');
    game.grid[10][5] = 'red';
    game.invisibleGrid[10][5] = {visible:true, fade: 1, placedAt: game.frame};
    // After 0 frames: should be visible, 1.0 opacity
    assertEqual(game.getCellVisibility(10,5).opacity, 1, 'Easy fade, 0frames opacity=1');
    game.frame += 60; // half of fadeTime
    game.updateInvisibleGrid();
    let op = game.getCellVisibility(10,5).opacity;
    assert(op < 1 && op > 0.5, 'Easy fade, opacity fades correctly at halfway');
    game.frame += 100;
    game.updateInvisibleGrid();
    let op2 = game.getCellVisibility(10,5).opacity;
    assert(Math.abs(op2-0.5) < 0.01, 'Easy fade, at end fade minimum 0.5');

    game.setInvisibleMode('hard');
    assertEqual(game.getGhostEnabled(), false, 'Hard disables ghost');
}
function runAllInvisibleModeTests() {
    try {
        testInvisibleModeLockAndVisibility();
        console.log('All invisible mode tests passed.');
        document && (document.body.innerHTML += '<div style="color:green;font-weight:bold">All invisible mode tests passed.</div>');
    } catch(e) {
        console.error(e);
        document && (document.body.innerHTML += '<div style="color:red;font-weight:bold">'+e.message+'</div>');
    }
}
if (typeof window !== 'undefined') {
    window.onload = runAllInvisibleModeTests;
} else {
    runAllInvisibleModeTests();
}
