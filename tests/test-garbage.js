// test-garbage.js
function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'assertion failed');
}

function testGarbageFormula() {
    // Need an instance to access static method
    let scenarios = [
        // linesCleared, isTSpin, isMini, isBackToBack, combo, wantGarbage
        {l: 0, t: false, m: false, b2b: false, c: 1, want: 0},
        {l: 1, t: false, m: false, b2b: false, c: 1, want: 0},
        {l: 2, t: false, m: false, b2b: false, c: 1, want: 1},
        {l: 3, t: false, m: false, b2b: false, c: 1, want: 2},
        {l: 4, t: false, m: false, b2b: false, c: 1, want: 4},
        {l: 4, t: false, m: false, b2b: true, c: 1, want: 5}, // B2B Tetris
        {l: 1, t: true, m: false, b2b: false, c: 1, want: 2},
        {l: 1, t: true, m: false, b2b: true, c: 1, want: 3}, // B2B T-spin single
        {l: 1, t: true, m: true, b2b: false, c: 1, want: 1},
        {l: 2, t: true, m: false, b2b: false, c: 1, want: 4},
        {l: 3, t: true, m: false, b2b: false, c: 1, want: 6},
        // Combo bonuses
        {l: 3, t: false, m: false, b2b: false, c: 2, want: 3}, // combo 2: +1
        {l: 4, t: false, m: false, b2b: true, c: 3, want: 7}, // combo 3, B2B Tetris
        {l: 1, t: true, m: false, b2b: false, c: 4, want: 5}, // combo 4, t-spin single
    ];
    for (let sc of scenarios) {
        let info = {
            linesCleared: sc.l,
            isTSpin: sc.t,
            isMini: sc.m,
            isBackToBack: sc.b2b,
            combo: sc.c
        };
        let got = TetrisGame.getGarbageForClear(info);
        assert(got === sc.want, `Garbage for lines:${sc.l}, tspin:${sc.t}, mini:${sc.m}, b2b:${sc.b2b}, combo:${sc.c}: got ${got}, want ${sc.want}`);
    }
    console.log('testGarbageFormula passed');
}

testGarbageFormula();
