// Run with: open this file in browser or run with Node.js

function assert(cond, msg) {
    if (!cond) throw new Error('Assertion failed: ' + msg);
}

// Sample players
let players = [];
for (let i = 0; i < 8; i++) {
    players.push({
        id: 'p' + (i + 1),
        name: 'AI-' + (i + 1),
        elo: 1200 + i * 100
    });
}
let tournament = new Tournament(players, { matchMode: 'best-of-3' });

// Assert bracket generation
assert(tournament.rounds.length === 3, 'Should have 3 rounds for 8 players');
assert(tournament.rounds[0].length === 4, 'Should have 4 matches in first round (8/2)');
assert(tournament.rounds[1].length === 2, 'Should have 2 matches in semifinals');
assert(tournament.rounds[2].length === 1, 'Should have 1 final match');

// Test automatic advancement
let match0 = tournament.rounds[0][0];
let match1 = tournament.rounds[0][1];
tournament.recordGameResult(0, 0, 0); // p1 wins first game
assert(match0.score[0] === 1, 'First match p1 score should be 1');
tournament.recordGameResult(0, 0, 0); // p1 wins again
assert(match0.score[0] === 2, 'First match p1 score should be 2');
assert(match0.winner === match0.p1, 'First match winner should be p1');

// Test bracket advancement
let semi1 = tournament.rounds[1][0];
assert(semi1.p1 && semi1.p1.id === match0.p1.id, 'Semifinal should get winner as p1');

// Test champion celebration
let finalMatch = tournament.rounds[2][0];
finalMatch.p1 = semi1.p1;
finalMatch.p2 = players[5];
finalMatch.score = [2, 1];
finalMatch.winner = finalMatch.p1;
tournament.champion = finalMatch.p1;
let champ = tournament.getChampionCelebration();
assert(champ && champ.message.indexOf('Champion') !== -1, 'Champion celebration should show message');

console.log('Tournament Bracket Unit Tests Passed');
