// tests/elo.test.js
// Simple assert-based ELO unit test
var assert = function(cond, msg) {
    if (!cond) throw new Error('Assert failed: ' + msg);
};

// Import matchmaking.js if in Node
if(typeof require !== 'undefined' && typeof module !== 'undefined') {
    var Matchmaking = require('../js/matchmaking.js');
}

function testEloKfactor() {
    var K32 = Matchmaking.calculateElo(1500, 1500, 1, 3); // win, provisional K=32
    assert(K32 > 1500, 'K=32 win increases Elo');
    var K16 = Matchmaking.calculateElo(1500, 1500, 1, 11); // win, established K=16
    assert(K16 > 1500, 'K=16 win increases Elo');
    assert(K32 - 1500 > K16 - 1500, 'K=32 is higher than K=16');
}
function testEloDraw() {
    var elo = Matchmaking.calculateElo(1500, 1600, 0.5, 3);
    assert(elo !== 1500, 'Draw changes Elo');
}
function testEloLoss() {
    var elo = Matchmaking.calculateElo(1500, 1500, 0, 3);
    assert(elo < 1500, 'Loss lowers Elo');
}
function testMatchmakingQueue() {
    var queue = new Matchmaking.MatchQueue();
    var p1 = new Matchmaking.Player('1','A');
    var p2 = new Matchmaking.Player('2','B');
    p2.rating = 1680;
    var matched = null;
    queue.joinQueue(p1, function(opponent){matched = opponent;});
    queue.joinQueue(p2, function(opponent){matched = opponent;});
    setTimeout(function(){
        assert(matched!==null, 'Matchmaking found match');
        assert(matched.id==='2' || matched.id==='1', 'Correct player matched');
    }, 600);
}
function runTests() {
    testEloKfactor();
    testEloDraw();
    testEloLoss();
    console.log('ELO tests passed');
    // testMatchmakingQueue(); // requires async, for browser only
}
if(typeof window==='undefined') runTests();
