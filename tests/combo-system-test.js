/** Combo System Tests for TetrisGame
    Run by including this in a simple HTML file or node
**/
function assert(cond, msg) {
    if (!cond) throw new Error('Assert failed: ' + msg);
}
function fakeLineClear(game, numClears) {
    game.comboCounter = 0;
    game.maxCombo = 0;
    game.score = 0;
    let expectedScore = 0;
    for (let i = 0; i < numClears; i++) {
        game.handleCombo(1);
        // Combo scoring rules
        if (i === 0) expectedScore += 50;
        else if (i === 1) expectedScore += 100;
        else expectedScore += 150;
    }
    assert(game.comboCounter === numClears, 'Combo counter should equal clears');
    assert(game.maxCombo === numClears, 'Max combo tracked');
    assert(game.score === expectedScore, 'Score increment correct');
}
function fakeComboBreak(game) {
    game.comboCounter = 2;
    game.maxCombo = 2;
    game.score = 200;
    game.handleCombo(0);
    assert(game.comboCounter === 0, 'Combo breaks resets counter');
    assert(game.maxCombo === 2, 'Max combo persists');
    assert(game.score === 200, 'Score unchanged on combo break');
}
function testComboGarbage(game) {
    game.isMultiplayer = true;
    game.comboCounter = 3;
    game.handleCombo(1);
    assert(game.comboGarbage === 2, 'Combo garbage based on combo count');
    game.handleCombo(0);
    assert(game.comboGarbage === 0, 'Combo garbage resets on break');
}
function testComboMilestone(game) {
    game.comboCounter = 1;
    game.comboEffectTimer = 0;
    // Milestone hits at 2
    game.handleCombo(1);
    assert(game.comboEffectType === 'normal', 'Normal combo effect');
    game.handleCombo(1); // comboCounter=3
    assert(game.comboEffectType === 'milestone', 'Milestone combo effect at 3');
}
(function(){
    // Create needed directory structure if running under Node.js
    if (typeof require !== 'undefined' && typeof module !== 'undefined') {
        try {
            var fs = require('fs');
            if (!fs.existsSync(__dirname + '/../js')) {
                fs.mkdirSync(__dirname + '/../js', { recursive: true });
            }
            if (!fs.existsSync(__dirname + '/../tests')) {
                fs.mkdirSync(__dirname + '/../tests', { recursive: true });
            }
        } catch(e) {}
    }
    var TetrisGame = (typeof window !== 'undefined' ? window.TetrisGame : require('../js/game.js'));
    var game = new TetrisGame();
    fakeLineClear(game, 4);
    fakeComboBreak(game);
    testComboGarbage(game);
    testComboMilestone(game);
    console.log('Combo system tests passed.');
})();
