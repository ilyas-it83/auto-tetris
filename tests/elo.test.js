// elo.test.js
// Simple vanilla JS test for ELO calculation

function assert(condition, msg) {
    if (!condition) throw new Error(msg || 'Assertion failed');
}

function testELOCalculation() {
    let pA = new Player('a', 'Alice');
    let pB = new Player('b', 'Bob');
    let oldA = pA.rating;
    let oldB = pB.rating;
    // Alice wins
    pA.updateRating(pB.rating, 1);
    pB.updateRating(oldA, 0);
    assert(pA.rating > oldA, 'Winner should gain ELO');
    assert(pB.rating < oldB, 'Loser should lose ELO');

    // Draw
    let beforeA = pA.rating;
    let beforeB = pB.rating;
    pA.updateRating(pB.rating, 0.5);
    pB.updateRating(beforeA, 0.5);
    assert(Math.abs(pA.rating - beforeA) < 16, 'Draw effect should be modest');

    // Established player (gamesPlayed >= 10)
    for (let i = 0; i < 10; i++) pA.gamesPlayed++;
    let kOld = pA.getKFactor();
    assert(kOld === 16, 'K-factor should be 16 for established');
}

function testProvisionalPeriod() {
    let p = new Player('x', 'Test');
    assert(p.provisional, 'Should start as provisional');
    for (let i = 0; i < 10; i++) p.updateRating(1500, 1);
    assert(!p.provisional, 'Should not be provisional after 10 games');
}

function runAll() {
    try {
        testELOCalculation();
        testProvisionalPeriod();
        document.body.innerHTML += '<div style="color:#00ffa0;padding:7px;">ELO Tests Passed</div>';
    } catch (e) {
        document.body.innerHTML += '<div style="color:#ff0000;padding:7px;">ELO Tests Failed: ' + e.message + '</div>';
    }
}

window.addEventListener('load', runAll);
