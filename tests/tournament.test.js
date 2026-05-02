// tests/tournament.test.js
function assert(condition, message) {
    if (!condition) throw new Error(message || "Assertion failed");
}

function makePlayers(n) {
    let arr = [];
    for (let i = 0; i < n; i++) {
        arr.push({ id: 'p'+i, name: 'Player'+i, rating: 1300+50*i });
    }
    return arr;
}

// Test: Bracket construction and seeding
(function testBracket() {
    let t = new Tournament({
        players: makePlayers(8),
        size: 8,
        bestOf: 3,
        admin: null,
        name: 'Test Cup',
        seedByElo: true
    });
    assert(t.rounds.length === 3, 'Rounds for 8 players should be 3');
    assert(t.rounds[0].length === 4, 'First round has 4 matches');
    assert(t.rounds[1].length === 2, 'Second round has 2 matches');
    assert(t.rounds[2].length === 1, 'Finals has 1 match');
    // Check players appear in matches (
    let seen = [];
    t.rounds[0].forEach(m => { seen.push(m.p1.name); seen.push(m.p2.name); });
    assert(seen.length === 8, 'All players present in first round');
})();

// Test: Advance all (random, but test completed status and champion recorded)
(function testAdvance() {
    let t = new Tournament({
        players: makePlayers(8),
        size: 8,
        bestOf: 5,
        seedByElo: false
    });
    t.advanceAllRandom();
    // Should have all matches completed
    for (let r = 0; r < t.rounds.length; r++) {
        for (let m = 0; m < t.rounds[r].length; m++) {
            assert(t.rounds[r][m].completed === true, 'Match should be completed');
        }
    }
    // Champion exists
    let champ = t.getChampion();
    assert(champ && champ.name, 'Champion exists after tournament');
})();

// Test: Byes for non-power-of-2
(function testByes() {
    let t = new Tournament({
        players: makePlayers(5),
        size: 8,
        bestOf: 3
    });
    // There should be 3 byes
    let byes = 0;
    t.rounds[0].forEach(m => { if (m.p1.bye) byes++; if (m.p2.bye) byes++; });
    assert(byes === 3, 'Should pad with byes to reach bracket size');
})();

// Test: Tournament statistics
(function testStats() {
    let t = new Tournament({ players: makePlayers(16), size: 16 });
    t.advanceAllRandom();
    let stats = t.statistics;
    assert(stats.rounds === 4, 'Rounds for 16 players = 4');
    assert(stats.played === stats.totalMatches, 'All matches played');
    assert(stats.champion, 'Champion present in stats');
})();

// Test: History management
(function testHistory() {
    let t = new Tournament({ players: makePlayers(8), size: 8 });
    t.advanceAllRandom();
    t.saveToHistory();
    assert(t.history.length > 0, 'History saved');
    let last = t.history[t.history.length-1];
    assert(last.champion, 'Champion present in saved history');
})();

console.log('All tournament.js tests passed!');
