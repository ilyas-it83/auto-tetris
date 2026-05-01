// tests/elo.test.js - Basic dependency-free test suite for ELO/Matchmaking

function assert(cond, msg) {
    if (!cond) throw new Error(msg||'Assertion failed');
}

function runEloTests() {
    var p1 = new Player('p1','Alice');
    var p2 = new Player('p2','Bob');
    assert(p1.rating === 1500, 'Player starts 1500');
    assert(p1.isProvisional, 'Player should be provisional');
    assert(Elo.getK(p1) === 32, 'K=32 for new');
    // Win
    let r = Elo.newRating(p1, p2, 1);
    assert(r > 1500, 'Win increases rating');
    // Draw
    let r2 = Elo.newRating(p1, p2, 0.5);
    assert(Math.abs(r2-1500)<20, 'Draw is close to old');
    // Loss
    let r3 = Elo.newRating(p1, p2, 0);
    assert(r3 < 1500, 'Loss decreases rating');
    // Hand-provisionals
    for (let i=0;i<15;i++) {
        p1.updateRating(Elo.newRating(p1, p2, 1));
    }
    assert(!p1.isProvisional, 'Not provisional after 10');
    assert(Elo.getK(p1) === 16, 'K=16 when established');

    // Matchmaking pairing
    let queue = new MatchmakingQueue();
    let all = [];
    for(let i=0;i<8;i++){
        let p = new Player('x'+i,'P'+i); p.rating = 1500+i*60; all.push(p);
        queue.join(p);
    }
    queue.tick();
    let totalMatched = 0;
    let pairs = [];
    while (queue.matchPairs.length) {
        let m = queue.popMatch();
        totalMatched++;
        pairs.push(m);
        assert(Math.abs(m[0].rating - m[1].rating) <= 200, 'Matched within 200 elo');
    }
    assert(totalMatched>0,'Pairs made');
    console.log('ELO/Matchmaking tests passed.');
}

try{
    runEloTests();
}catch(e){
    console.error(e);
}
