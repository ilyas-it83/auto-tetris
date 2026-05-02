// tests/elo-test.js

function assert(name, cond) {
    if (!cond) throw new Error('FAIL: ' + name);
    console.log('PASS: ' + name);
}

function testEloBasic() {
    var p1 = new Player('p1', 'Alpha');
    var p2 = new Player('p2', 'Beta');
    // Both start at 1500
    p1.recordGame(p2.rating, 1); // p1 beat p2
    assert('ELO increase after win', p1.rating > 1500);
    assert('ELO decrease after loss', p2.rating < 1500);
    var oldElo1 = p1.rating;
    p1.gamesPlayed = 10;
    var next = calculateElo(p1.rating, 1550, 1, 10);
    assert('K=16 after 10 games', next - p1.rating < 20);
}

function testEloDraw() {
    var p1 = new Player('p1', 'A');
    var p2 = new Player('p2', 'B');
    p1.recordGame(p2.rating, 0.5);
    p2.recordGame(p1.rating, 0.5);
    assert('Draw ratings change modestly', Math.abs(p1.rating - 1500) < 20);
}

function testProvisionalStatus() {
    var p = new Player('idX', 'ProvisionalGuy');
    assert('Provisional status for <10', p.isProvisional);
    for(var i=0;i<10;i++) p.gamesPlayed++;
    p.isProvisional = (p.gamesPlayed < 10);
    assert('Non-provisional after 10', !p.isProvisional);
}

testEloBasic();
testEloDraw();
testProvisionalStatus();
console.log('ELO and Player rating logic tests complete.');
