// tests/matchmaking.test.js
// Requires js/matchmaking.js, js/main.js loaded
function assert(expr, msg) {
    if (!expr) throw new Error(msg||"Assertion failed");
}

// ELO computation test
(function() {
    var mm = typeof Matchmaking !== 'undefined' ? Matchmaking : require('../js/matchmaking.js');
    function makePlayer(rating, games) { return { rating: rating, gamesPlayed: games, isProvisional: games<10, ratingHistory: [{rating:rating}], matchHistory: [], name:'P'+rating, id:'id'+rating }; }
    var a = makePlayer(1500, 0), b = makePlayer(1550, 12);
    var aExpected = mm.expectedScore(a.rating, b.rating);
    assert(Math.abs(aExpected-0.428)<0.01, 'ExpectedScore A vs B');
    // Win for A
    var newA = mm.calcNewRating(a, b, 1), newB = mm.calcNewRating(b, a, 0);
    assert(newA > a.rating, 'A should gain elo');
    assert(newB < b.rating, 'B should lose elo');
    // Draw
    var drawA = mm.calcNewRating(a, b, 0.5);
    var drawB = mm.calcNewRating(b, a, 0.5);
    assert(drawA > a.rating - 1, "Draw rating close to original");
    // UpdateRatings correctly advances history & stats
    var oldA = a.rating;
    mm.updateRatings(a, b, 1);
    assert(a.rating !== oldA, 'Rating updated');
    assert(a.ratingHistory.length > 1, 'History updates');
    assert(!a.isProvisional || a.gamesPlayed<10, 'Provisional flag');
    // Queue system
    var c = makePlayer(1500, 6);
    var matched = false;
    mm.enqueue(a, function(op){ matched=!!op; });
    setTimeout(function(){
        mm.enqueue(c, function(op){
            assert(op.id===a.id, 'Matched with correct player');
            console.log('All matchmaking tests passed!');
        });
    }, 20);
})();
