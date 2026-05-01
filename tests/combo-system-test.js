// Simple assert-based tests for Tetris Combo System
function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'Assertion failed!');
}

function mockGameState() {
    const g = new TetrisGame();
    g.score = 0;
    g.comboCounter = 0;
    g.maxCombo = 0;
    g.comboMilestone = false;
    g.comboEffectTimer = 0;
    g.comboActive = false;
    g.comboScoreTable = [0, 50, 100, 150];
    g.isMultiplayer = false;
    return g;
}

// Test 1: Increasing combo on consecutive clears
test('Combo increments and awards points correctly', () => {
    const g = mockGameState();
    let lines;
    lines = 1; g.handleCombo(lines);
    assert(g.comboCounter === 1, 'Combo should be 1 after first clear');
    assert(g.score === 50, 'Score bonus for combo 1');
    assert(g.comboMilestone === false || g.comboEffectTimer > 0, 'Should not show milestone for combo 1');
    lines = 2; g.handleCombo(lines);
    assert(g.comboCounter === 2, 'Combo should be 2 after second consecutive clear');
    assert(g.score === 150, 'Score should accumulate with combo');
    lines = 3; g.handleCombo(lines);
    assert(g.comboCounter === 3, 'Combo should be 3 after third consecutive clear');
    assert(g.score === 300, 'Score should be 300 after three combo bonuses');
});

test('Combo resets on no line clear', () => {
    const g = mockGameState();
    g.handleCombo(1); // 1 clear
    g.handleCombo(0); // no clear
    assert(g.comboCounter === 0, 'Combo should reset to 0 on no clear');
    assert(g.comboActive === false, 'Combo active should be false after break');
});

test('Combo milestone triggers at 2+', () => {
    const g = mockGameState();
    g.handleCombo(1);
    g.handleCombo(2);
    assert(g.comboCounter === 2, 'Combo at 2');
    assert(g.comboMilestone === true, 'Milestone true when combo >=2');
});

test('Max combo updates', () => {
    const g = mockGameState();
    g.handleCombo(1); // 1
    g.handleCombo(1); // 2
    g.handleCombo(0); // break
    g.handleCombo(2); // 1
    g.handleCombo(3); // 2
    g.handleCombo(3); // 3
    assert(g.maxCombo === 3, 'Should track max combo');
});

test('Multiplayer combo garbage', () => {
    const g = mockGameState();
    g.isMultiplayer = true;
    g.comboCounter = 3;
    g.comboGarbage = Math.floor(g.comboCounter/2);
    g.sendComboGarbage();
    assert(g.sentGarbage === 1, 'Should send 1 garbage for 3 combo');
});

// Simple test runner
test.runner = function() {
    let pass = 0, fail = 0;
    for (const [name, fn] of Object.entries(test.tests)) {
        try {
            fn();
            console.log('PASS', name);
            pass++;
        } catch (e) {
            console.log('FAIL', name, e.toString());
            fail++;
        }
    }
    console.log(`Combo System Tests: ${pass} passed, ${fail} failed.`);
};

test.tests = {};
function test(name, fn) {
    test.tests[name] = fn;
}

// Run tests if not under Node module\if (typeof module === 'undefined' || !module.parent) {
    test.runner();
}
