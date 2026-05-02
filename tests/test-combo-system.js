// tests/test-combo-system.js
function assert(condition, message) {
    if (!condition) throw new Error('Assert failed: ' + (message || ''));
}

// Minimal test runner
function testComboSystem() {
    let game = new TetrisGame();
    // simulate line clears
    game.comboCounter = 0;
    game.maxCombo = 0;
    game.score = 0;

    // Combo 1
    game.updateCombo(1);
    assert(game.comboCounter === 1, 'Combo should be 1');
    assert(game.score === 50, 'Score should be 50 for Combo 1');
    assert(game.maxCombo === 1, 'Max combo should be 1');
    // Combo 2
    game.updateCombo(1);
    assert(game.comboCounter === 2, 'Combo should be 2');
    assert(game.score === 150, 'Score should be 150 after Combo 2');
    assert(game.maxCombo === 2, 'Max combo should be 2');
    // Combo 3
    game.updateCombo(1);
    assert(game.comboCounter === 3, 'Combo should be 3');
    assert(game.score === 300, 'Score should be 300 after Combo 3');
    assert(game.maxCombo === 3, 'Max combo should be 3');
    // Combo 4
    game.updateCombo(1);
    assert(game.comboCounter === 4, 'Combo should be 4');
    assert(game.score === 450, 'Score should be 450 after Combo 4');
    assert(game.maxCombo === 4, 'Max combo should be 4');
    // Combo break
    game.updateCombo(0);
    assert(game.comboCounter === 0, 'Combo should break to 0');
    assert(game.comboBreak === true, 'Combo break flag should be true');
    // Garbage for combos: 1 garbage per 2 combo.
    game.comboCounter = 3;
    game.updateCombo(1);
    assert(game.comboGarbage === Math.floor(game.comboCounter / 2), 'Combo garbage should be correct');
    console.log('Combo system tests passed');
}

testComboSystem();
