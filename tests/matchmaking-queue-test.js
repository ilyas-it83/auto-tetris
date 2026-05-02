// tests/matchmaking-queue-test.js

function assert(name, cond) {
    if (!cond) throw new Error('FAIL: ' + name);
    console.log('PASS: ' + name);
}

function testMatchRange() {
    var q = new MatchmakingQueue();
    var p1 = new Player('idA', 'A');
    var p2 = new Player('idB', 'B');
    p2.rating = 1600;
    var matched = false;
    q.join(p1, function(op) {
        assert('Matched player is correct (p2)', op.id === 'idB');
        matched = true;
    });
    setTimeout(function(){
        q.join(p2, function(op2) {
            assert('Reverse match also correct (p1)', op2.id === 'idA');
        });
    }, 15);
    setTimeout(function(){
        assert('Match occurred within range', matched === true);
        console.log('Matchmaking queue simple test complete.');
    }, 30);
}

testMatchRange();
