// tests/test-tournament.js
function assert(x, msg) { if (!x) throw new Error('FAIL: ' + (msg || 'assertion')); }
function fakePlayer(id, name) {
    return {id:id, name: name, rating: 1000+Math.floor(Math.random()*1000)};
}
function testBracketGen() {
    var players = [];
    for (var i=0;i<8;i++) players.push(fakePlayer('p'+i, 'Test'+i));
    var tourn = new Tournament({players: players, maxPlayers: 8, matchType:3});
    tourn.generateBracket();
    assert(tourn.rounds.length === 3, 'Should have 3 rounds for 8 players');
    var f=tourn.rounds[0];
    assert(f.length === 4, 'First round have 4 matches');
    var m = f[0];
    assert(m.bestOf === 3, 'Match bestOf settings respected');
    assert(f[0].p1 && f[0].p2, 'Each first round match has two players');
}
function testAutoMatchAdvancement(){
    var players = [];
    for (var i=0;i<8;i++) players.push(fakePlayer('p'+i, 'AI'+i));
    var tourn = new Tournament({players:players,maxPlayers:8,matchType:3});
    tourn.generateBracket();
    tourn.start();
    runTournament(tourn);
    setTimeout(function(){
      assert(tourn.state==='completed', 'Tournament should complete');
      assert(tourn.winner, 'There should be a champion');
      console.log('testAutoMatchAdvancement OK');
    }, 1800);
}
function testHistoryStorage(){
    var players = [];
    for (var i=0;i<8;i++) players.push(fakePlayer('p'+i, 'Hist'+i));
    var tourn = new Tournament({players:players,maxPlayers:8});
    tourn.generateBracket();
    tourn.start();
    tourn.state = 'completed';
    tourn.winner = players[3];
    addTournamentToHistory(tourn);
    var h = getTournamentHistory();
    assert(h[0].winner && h[0].winner.name === players[3].name, 'History stores champion');
}
function runAll(){
    testBracketGen();
    testHistoryStorage();
    testAutoMatchAdvancement();
    console.log('All tournament.js tests running. (async testAutoMatchAdvancement result will print OK if pass)');
}
runAll();
