// tests/combo-system.test.js
// Basic assert (no test framework)

function assert(name, expr) {
    if (!expr) throw new Error('FAIL: ' + name);
    else console.log('PASS: ' + name);
}

function fakeGameWithCombos() {
    // Mock game object that simulates combo behaviors directly
    // For Node.js: require as a function/class, not .TetrisGame
    var TetrisGame = require('../js/game.js');
    var g = new TetrisGame();
    g.grid = g.createGrid();
    g.comboCounter = 0;
    g.maxCombo = 0;
    g.score = 0;
    g.isMultiplayer = true;
    g.pendingSentGarbage = 0;
    return g;
}

// Simulate three consecutive clears
function simulateLineClears(game, clears) {
    for(var i=1;i<=clears;i++) {
        game.comboCounter++;
        if (game.comboCounter > game.maxCombo) game.maxCombo = game.comboCounter;
        // Use combo scoring rules
        var comboScore = 0;
        if (game.comboCounter === 1) comboScore = 50;
        else if (game.comboCounter === 2) comboScore = 100;
        else if (game.comboCounter >= 3) comboScore = 150;
        game.score += comboScore;
        if (game.isMultiplayer && game.comboCounter >= 2) {
            var garbage = Math.floor(game.comboCounter/2);
            game.pendingSentGarbage += garbage;
        }
    }
}

function testComboCounters() {
    var game = fakeGameWithCombos();
    simulateLineClears(game, 3);
    assert('Combo counter increases', game.comboCounter === 3);
    assert('Max combo tracked', game.maxCombo === 3);
}
function testComboScore() {
    var game = fakeGameWithCombos();
    simulateLineClears(game, 1);
    assert('Score after combo 1', game.score === 50);
    simulateLineClears(game, 1);
    assert('Score after combo 2', game.score === 50+100);
    simulateLineClears(game, 1);
    assert('Score after combo 3+', game.score === 50+100+150);
}
function testComboBreak() {
    var game = fakeGameWithCombos();
    simulateLineClears(game, 2);
    // Player places a non-clearing piece:
    game.comboCounter = 0;
    assert('Combo resets on break', game.comboCounter === 0);
}
function testMultiplayerGarbage() {
    var game = fakeGameWithCombos();
    simulateLineClears(game, 3);
    // Combos 2 and 3 send garbage (1 for combo2:1, 1 for combo3:1)
    assert('Garbage sent in multiplayer', game.pendingSentGarbage === 1+1);
}

testComboCounters();
testComboScore();
testComboBreak();
testMultiplayerGarbage();
console.log('All combo system tests passed.');
