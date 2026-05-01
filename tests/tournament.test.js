// tournament.test.js - Simple assert-based tests for Tournament system
function assert(expr, msg) {
    if (!expr) throw new Error('Assert failed: ' + msg);
}

// Test Tournament bracket generation
(function testBracketGeneration() {
    let players = [];
    for (let i = 0; i < 8; i++) {
        players.push({ id: 'id'+i, name: 'Player'+i, elo: Math.floor(Math.random()*2000) });
    }
    let t = new Tournament({matchFormat: 3, maxPlayers: 8});
    t.setPlayers(players);
    t.seedPlayersByELO();
    assert(t.players.length === 8, 'Should have 8 players');
    t.startTournament(3, 8);
    assert(t.rounds.length === 3, 'Should have 3 rounds for 8 players');
    assert(t.rounds[0].length === 4, 'First round should have 4 matches');
    assert(t.rounds[1].length === 2, 'Second round should have 2 matches');
    assert(t.rounds[2].length === 1, 'Final round should have 1 match');
    console.log('Bracket generation ok');
})();

(function testMatchAdvancement() {
    let players = [];
    for (let i = 0; i < 8; i++) {
        players.push({ id: 'id'+i, name: 'Player'+i, elo: 1200+i*50 });
    }
    let t = new Tournament({matchFormat: 3, maxPlayers: 8});
    t.setPlayers(players);
    t.startTournament(3, 8);
    // simulate winners
    for (let r = 0; r < t.rounds.length; r++) {
        for (let m = 0; m < t.rounds[r].length; m++) {
            let match = t.rounds[r][m];
            t.advanceMatch(r, m, match.p1);
        }
    }
    assert(t.state === 'finished', 'Tournament should be finished');
    assert(t.stats.champions.length === 1, 'Should have one champion');
    console.log('Match advancement ok');
})();

(function testBestOfN() {
    let players = [
        {id:'x1', name:'A', elo:1600},
        {id:'x2', name:'B', elo:1400}
    ];
    let t = new Tournament({matchFormat:5, maxPlayers:2});
    t.setPlayers(players);
    t.startTournament(5,2);
    let m = t.rounds[0][0];
    t.addGameResult(0,0,players[0],null);
    t.addGameResult(0,0,players[0],null);
    t.addGameResult(0,0,players[0],null); // 3 wins
    assert(m.winner && m.winner.id === 'x1', 'Best-of-5 winner is A');
    console.log('Best-of-N ok');
})();

console.log('All tournament tests passed!');
