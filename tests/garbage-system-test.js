// tests/garbage-system-test.js
(function(){
var assert = function(cond, msg) { if (!cond) throw new Error(msg); };
var TetrisGame = window.TetrisGame || (typeof require !== 'undefined' ? require('../js/game.js') : null);

function createFilledGrid(game, lines, color) {
    var row = (new Array(game.cols)).fill(color || 'x');
    for (var i = 0; i < lines; i++) game.grid[game.rows-1-i] = row.slice();
}

function runGarbageTests() {
    var game = new TetrisGame();
    // Outgoing garbage formula
    var scenarios = [
        { lines: 1, tSpin: null, want: 0 },
        { lines: 2, tSpin: null, want: 1 },
        { lines: 3, tSpin: null, want: 2 },
        { lines: 4, tSpin: null, want: 4 },
        { lines: 2, tSpin: {mini:true}, want: 2 }, // 1+1 mini bonus
        { lines: 1, tSpin: {mini:false}, want: 2 }, // single
        { lines: 2, tSpin: {mini:false}, want: 4 }, // double
        { lines: 3, tSpin: {mini:false}, want: 6 }, // triple
        { lines: 4, tSpin: {mini:false}, want: 4 }, // T-Spin triple doesn't exist in rules, but should stack
    ];
    scenarios.forEach(function(s, i){
        game.garbageQueue = 0; game.pendingSentGarbage = 0;
        // simulate clear result
        game.handleGarbageSend({
            linesCleared: s.lines,
            tSpin: s.tSpin,
            comboCount: 1,
            isB2B: false
        });
        assert(game.pendingSentGarbage === s.want, 'Scenario '+i+': expected '+s.want+' got '+game.pendingSentGarbage);
    });
    // Combo multiplier
    var g2 = new TetrisGame();
    for(var combo=1;combo<5;combo++) {
        g2.handleGarbageSend({linesCleared:2,tSpin:null,comboCount:combo,isB2B:false});
        var want = 1 + Math.max(combo-1,0);
        assert(g2.pendingSentGarbage===want, 'Combo '+combo+': expected '+want+' got '+g2.pendingSentGarbage);
    }
    // Garbage appears from bottom
    var g3 = new TetrisGame();
    g3.garbageQueue = 5;
    assert(g3.garbageQueue===5);
    g3.handleGarbageReceive({});
    assert(g3.garbageRisingEvent, 'garbageRisingEvent should be true');
    g3.garbageRiseTimer = 25;
    g3.finishGarbageRise();
    assert(g3.garbageQueue===0, 'Garbage queue should be 0 after rise');
    // Random hole
    var foundHole = false;
    for(var i=0;i<10;i++){
        var gg = new TetrisGame();
        gg.garbageQueue = 1;
        gg.handleGarbageReceive({});
        var row = gg.garbageRiseRows.length > 0 ? gg.garbageRiseRows[0] : null;
        assert(row,'No garbage row?');
        var zeros = row.filter(function(v){return v===0;});
        var nonG = row.filter(function(v){return v==='garbage';});
        if(zeros.length===1 && nonG.length===gg.cols-1) foundHole=true;
    }
    assert(foundHole, 'Random hole not found in 10 attempts');
    console.log('All garbage system tests passed!');
}

if (typeof window !== 'undefined') {
    window.runGarbageTests = runGarbageTests;
} else {
    runGarbageTests();
}
})();
