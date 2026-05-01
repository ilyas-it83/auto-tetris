// tests/test-matchmaking.js
const assert = (cond, msg) => { if (!cond) throw new Error(msg||'assert failed'); };
let Matchmaking;
try {
    // Try to require as Node.js module
    Matchmaking = require('../js/matchmaking.js');
} catch (e) {
    // Fallback to global/window for browser
    Matchmaking = (typeof window !== 'undefined' ? window.Matchmaking : null);
}

function testEloBasicWin() {
    let rA = 1500, rB = 1500;
    let newAwin = Matchmaking.calculateElo(rA, rB, 1, true, 1);
    assert(Math.round(newAwin) === 1516, 'Basic win ELO (provisional) failed');
    let newAloss = Matchmaking.calculateElo(rA, rB, 0, true, 1);
    assert(Math.round(newAloss) === 1484, 'Basic loss ELO (provisional) failed');
}

function testEloEstablishK() {
    let rA = 1516, rB = 1484;
    let newA = Matchmaking.calculateElo(rA, rB, 1, false, 12); // use k=16
    assert(Math.round(newA) === 1523, 'Established player win K=16 failed');
    let newB = Matchmaking.calculateElo(rB, rA, 0, false, 12);
    assert(Math.round(newB) === 1477, 'Established player lose K=16 failed');
}

function testExpectedScore() {
    // Should be around 0.76 if 1600 vs 1400
    let exp = Matchmaking.expectedScore(1600, 1400);
    assert(Math.abs(exp-0.75975) < 0.01, 'ExpectedScore calculation failed');
}

function testMatchmakingQueue(done) {
    let q = new Matchmaking.MatchmakingQueue();
    let p1 = {id:'a',rating:1500};
    let p2 = {id:'b',rating:1550};
    let matched = false;
    let doneCalled = false;
    q.enqueue(p1, function(op){
        matched = (op.id==='b');
    });
    // Enqueue p2, should match immediately
    q.enqueue(p2, function(op){
        matched = (op.id==='a');
    });
    // Wait briefly for async matching
    setTimeout(function() {
        assert(matched, 'MatchmakingQueue failed to match players');
        if (typeof done === 'function' && !doneCalled) { doneCalled = true; done(); }
        else console.log('All matchmaking tests passed.');
    }, 300);
}

function runAllTests() {
    testEloBasicWin();
    testEloEstablishK();
    testExpectedScore();
    testMatchmakingQueue(function() { if (typeof window === 'undefined') process.exit(0); });
}

if (typeof module !== 'undefined' && module.exports) {
    runAllTests();
} else {
    window.onload = runAllTests;
}
