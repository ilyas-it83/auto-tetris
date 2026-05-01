// tournament.test.js
// Simple tournament bracket logic unit test

function assert(cond, msg) {
    if (!cond) throw new Error('Assertion failed: ' + (msg || ''));
}

function runTournamentTests() {
    // Test single-elimination bracket generation
    const players = [];
    for (let i = 0; i < 8; i++) {
        players.push({ id: 'p'+i, name: 'Player'+i, rating: 1200 + i*10 });
    }
    const tournament = new Tournament({
        players: players,
        bracketSize: 8,
        matchType: 'bo3',
        adminId: players[0].id
    });
    assert(tournament.rounds.length === 3, 'Should have 3 rounds for 8 players');
    assert(tournament.matches.length === 15, 'Should have 15 total matches');
    assert(tournament.rounds[0].length === 4, 'Round 1 should have 4 matches');
    assert(tournament.rounds[1].length === 2, 'Round 2 should have 2 matches');
    assert(tournament.rounds[2].length === 1, 'Final round should 1 match');
    // Simulate progressing bracket
    const winners = ['p0','p1','p2','p3','p0','p2','p0'];
    for (let r = 0; r < tournament.rounds.length; r++) {
        for (let m = 0; m < tournament.rounds[r].length; m++) {
            let match = tournament.rounds[r][m];
            if (match.status === 'pending') {
                tournament.reportMatchResult(match.matchId, winners.shift());
            }
        }
    }
    assert(tournament.status === 'finished', 'Tournament should be finished');
    assert(tournament.winner === 'p0', 'Player 0 should be champion');
    const res = tournament.getTournamentResults();
    assert(res.champion === 'Player0', 'Champion name should be Player0');
    assert(res.rounds === 3, 'Should be 3 rounds in results');
    console.log('Tournament tests passed');
}

try {
    runTournamentTests();
} catch(e) {
    console.error(e.message);
}
