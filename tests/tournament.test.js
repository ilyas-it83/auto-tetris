// tournament.test.js
// Simple assert-based JS tests; run in browser console or with node

function assert(cond, message) {
    if (!cond) throw new Error(message || 'Assertion failed');
}

(function(){
    var p1 = {id:'a', name:'Alice', rating:1600};
    var p2 = {id:'b', name:'Bob', rating:1500};
    var p3 = {id:'c', name:'Carol', rating:1400};
    var p4 = {id:'d', name:'Dan', rating:1300};
    var tt = new Tournament({
        size: 8,
        bestOf: 3,
        players: [p1,p2,p3,p4],
        seedBy:'elo',
        admin: {id:'admin', name:'Admin'}
    });
    tt.generateBracket();

    assert(tt.bracket.length === 3, 'Should have 3 rounds for 8 slot bracket');
    assert(tt.bracket[0].length === 4, 'First round should have 4 matches');
    assert(tt.bracket[1].length === 2, 'Second round should have 2 matches');
    assert(tt.bracket[2].length === 1, 'Final round should have 1 match');
    // Byes are filled by null
    let nonnull = 0;
    for (let i=0;i<4;++i) if(tt.bracket[0][i].players[0]&&tt.bracket[0][i].players[1])nonnull++;
    assert(nonnull <=2, 'Most first-round matches should contain byes for 4 players in 8 bracket');

    // Simulate player 0 winning all the way (always in slot 0)
    let currNode = tt.bracket[0][0];
    tt.recordGameResult(0,0,0,null); tt.recordGameResult(0,0,0,null); // Should finish this match
    assert(currNode.match.status === 'done', 'Match should be done when player wins 2 in best-of-3');
    let child = currNode.child; assert(child, 'Should advance to next round');
    tt.recordGameResult(1,0,0); tt.recordGameResult(1,0,0);
    let final = child.child;
    if (final) {
        tt.recordGameResult(2,0,0); tt.recordGameResult(2,0,0);
        assert(tt.status==='finished', 'Tournament is finished');
        assert(tt.champion.id==='a', 'Alice is champion');
    }
    console.log('Tournament bracket and progression PASS');
})();
