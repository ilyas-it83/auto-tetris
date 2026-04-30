// tests/test_bumpiness.js
// Simple assert-based test file for the bumpiness heuristic

function assert(condition, msg) {
    if (!condition) throw new Error(msg || 'Assertion failed');
}

function testBumpiness() {
    // Fake a game and AI instance
    const fakeGame = {
        cols: 4,
        rows: 6
    };
    const ai = new AIPlayer(fakeGame);

    // Grid 1: perfectly flat
    // 0 - empty, 1 - block
    const grid1 = [
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [1, 1, 1, 1],
        [1, 1, 1, 1],
    ];
    let heights1 = ai.getColumnHeights(grid1);
    assert(JSON.stringify(heights1) === '[3,3,3,3]', 'Flat grid heights wrong');
    assert(ai.calculateBumpiness(heights1) === 0, 'Flat grid bumpiness should be 0');

    // Grid 2: stairs
    const grid2 = [
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 1],
        [0, 0, 1, 1],
        [0, 1, 1, 1],
        [1, 1, 1, 1],
    ];
    let heights2 = ai.getColumnHeights(grid2);
    assert(JSON.stringify(heights2) === '[1,2,3,4]', 'Stairs heights wrong');
    assert(ai.calculateBumpiness(heights2) === 3, 'Stairs bumpiness wrong');

    // Grid 3: random spikes
    const grid3 = [
        [1, 0, 1, 0],
        [1, 0, 0, 0],
        [1, 1, 0, 1],
        [1, 1, 1, 1],
        [1, 1, 1, 1],
        [1, 1, 1, 1],
    ];
    let heights3 = ai.getColumnHeights(grid3);
    // Should be [6,4,6,4] (from row 0 to 5, see blocks in row 0 col 0, etc.)
    assert(JSON.stringify(heights3) === '[6,4,6,4]', 'Spike heights wrong');
    assert(ai.calculateBumpiness(heights3) === 6, 'Spike bumpiness wrong');

    // Negative bumpiness weight increases score for flat
    ai.bumpinessWeight = -0.5;
    let bumpinessScore = ai.bumpinessWeight * ai.calculateBumpiness([3,3,3,3]);
    assert(bumpinessScore === 0, 'Flat board score wrong');
    bumpinessScore = ai.bumpinessWeight * ai.calculateBumpiness([1,2,3,4]);
    assert(bumpinessScore === -1.5, 'Stairs bumpiness score wrong');

    console.log('testBumpiness PASSED');
}

testBumpiness();
