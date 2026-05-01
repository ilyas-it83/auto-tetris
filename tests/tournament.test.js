// Simple assert helper
function assert(condition, message) {
    if (!condition) throw new Error('Assertion failed: ' + (message || ''));
}

// Minimal fake player objects
function makePlayers(n) {
    var arr = [];
    for(var i=0;i<n;i++) {
        arr.push({ id: 'p'+i, name: 'Player'+i, rating: 1500 + Math.floor(Math.random()*500) });
    }
    return arr;
}

function testTournamentBracket() {
    var Tournament = (typeof require === 'function') ? require('../js/tournament.js') : window.Tournament;
    var players8 = makePlayers(8);
    var t = new Tournament({ players: players8, matchLength: 3, bracketSize: 8 });
    assert(t.rounds.length === 1, 'Should have 1 round after init');
    assert(t.rounds[0].length === 4, 'First round should have 4 matches');
    var m = t.rounds[0][0];
    // Simulate advance for all R1
    for(var i=0;i<t.rounds[0].length;i++){
        t.advanceMatch(t.rounds[0][i].id, t.rounds[0][i].p1.id, [{ winnerId: t.rounds[0][i].p1.id, replay: '' }]);
    }
    assert(t.rounds.length === 2, 'Should have 2 rounds after R1 completion');
    assert(t.rounds[1].length === 2, 'Round 2 should have 2 matches');
    // Simulate semi-final
    for(var i=0;i<t.rounds[1].length;i++){
        t.advanceMatch(t.rounds[1][i].id, t.rounds[1][i].p1.id, [{ winnerId: t.rounds[1][i].p1.id, replay: '' }]);
    }
    assert(t.rounds.length === 3, 'Should have 3 rounds after SF');
    // Final
    t.advanceMatch(t.rounds[2][0].id, t.rounds[2][0].p1.id, [{ winnerId: t.rounds[2][0].p1.id, replay: '' }]);
    assert(t.rounds[2][0].winner, 'Final match should have winner');
    assert(t.isCompleted(), 'Tournament should be completed');
    assert(t.getChampion(), 'Champion should exist');
    console.log('[PASS] testTournamentBracket');
}
function testBracketSeedingByElo() {
    var Tournament = (typeof require === 'function') ? require('../js/tournament.js') : window.Tournament;
    var players = makePlayers(8);
    // intentionally boost one
    players[2].rating = 9999;
    var t = new Tournament({ players: players, matchLength: 3, bracketSize: 8 });
    // Seeded?
    assert(t.rounds[0][0].p1.name === players[2].name || t.rounds[0][0].p2.name === players[2].name, 'Highest ELO should be seeded');
    console.log('[PASS] testBracketSeedingByElo');
}
function testBestOf5Series() {
    var Tournament = (typeof require === 'function') ? require('../js/tournament.js') : window.Tournament;
    var p = makePlayers(2);
    var t = new Tournament({ players: p, matchLength: 5, bracketSize: 8 });
    var match = t.rounds[0][0];
    // Simulate wins
    var p1win = 0, p2win = 0;
    var winReq = 3;
    for (var i=0; i < winReq * 2 - 1; i++) {
        var winner = (i%2 === 0) ? match.p1.id : match.p2.id;
        t.advanceMatch(match.id, winner, [{ winnerId: winner, replay: '' }]);
        if(i === winReq - 1) break;
    }
    assert(match.status === 'completed', 'Series ends when winReq reached');
    console.log('[PASS] testBestOf5Series');
}

function runAllTests() {
    testTournamentBracket();
    testBracketSeedingByElo();
    testBestOf5Series();
    console.log('All tournament tests passed!');
}

if (typeof window !== 'undefined') {
    window.onload = runAllTests;
} else {
    runAllTests();
}
