// tests/test_elo.js
function assert(cond, msg) {
    if (!cond) throw new Error('Assert failed: ' + (msg||''));
}
(function() {
    // Try to get Matchmaking object regardless of environment
    var MM;
    if (typeof window !== 'undefined' && window.Matchmaking) {
        MM = window.Matchmaking;
    } else if (typeof global !== 'undefined' && global.Matchmaking) {
        MM = global.Matchmaking;
    } else {
        MM = require('../js/matchmaking.js');
    }
    // New players provisional
    var alice = {rating: 1500, gamesPlayed: 0, isProvisional:true, ratingHistory:[{rating: 1500}]};
    var bob = {rating: 1500, gamesPlayed: 0, isProvisional:true, ratingHistory:[{rating: 1500}]};
    var kA = MM.ELO.getKFactor(alice);
    assert(kA===32, 'K-factor for new player should be 32');
    // Expectation
    var expA = MM.ELO.getExpected(1500, 1500);
    assert(Math.abs(expA-0.5)<1e-6, 'Expected score between equal ratings is 0.5');
    // Alice wins
    var new_A = MM.ELO.calculateNewElo(alice, bob, 1);
    assert(new_A > alice.rating, 'Winner rating should go up');
    // Update both ratings
    MM.ELO.updateRatings(alice, bob, 1);
    assert(alice.rating !== 1500 && bob.rating !== 1500, 'Ratings must update after match');
    // After 10 games, K drops
    alice.gamesPlayed = 10;
    bob.gamesPlayed = 10;
    kA = MM.ELO.getKFactor(alice);
    assert(kA===16, 'K-factor for established player should be 16');
    // After provisional, isProvisional false
    MM.ELO.updateRatings(alice, bob, 0);
    assert(alice.isProvisional === false, 'Provisional status removed after 10 games');
    // Higher/lower ELO expectation
    alice.rating = 1700; alice.gamesPlayed = 15; bob.rating = 1500; bob.gamesPlayed = 15;
    var expA2 = MM.ELO.getExpected(alice.rating, bob.rating);
    assert(expA2 < 0.8 && expA2 > 0.7, 'Higher ELO must have higher expectation');
    // Get leaderboard sorts
    var lis = [alice, bob];
    var lb = MM.getLeaderboard(lis);
    assert(lb[0].rating === alice.rating, 'Leaderboard sorts by rating desc');
    // Matchmaking finds correct range
    var c1 = {id:'1',rating:1500,gamesPlayed:5};
    var c2 = {id:'2',rating:1510,gamesPlayed:5};
    MM.queue.add(c1,function(){})
    MM.queue.add(c2,function(){})
    var m = MM.matches.find(function(mt){
        return mt.players && mt.players.indexOf(c1)!==-1 && mt.players.indexOf(c2)!==-1;
    });
    assert(!!m, 'Matchmaking must match in rating \u00b1200');
    MM.queue.remove(c1); MM.queue.remove(c2); // Clean-up
    console.log('All ELO/matchmaking tests passed.');
})()
