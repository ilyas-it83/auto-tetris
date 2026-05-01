// tests/test-elo.js
// Run this in browser console or as node script
function assert(cond, msg) {
    if (!cond) throw new Error('Assertion failed: ' + msg);
}

// Minimal mock Player class
function TestPlayer(rating, games) {
    this.rating = rating;
    this.gamesPlayed = games;
    this.isProvisional = games<10;
    this.ratingHistory = [{rating:rating}];
}

function expectedScore(rA, rB) {
    return 1 / (1 + Math.pow(10, (rB - rA) / 400));
}
function updateElo(playerA, playerB, resultA, resultB) {
    let kA = playerA.gamesPlayed < 10 ? 32 : 16;
    let kB = playerB.gamesPlayed < 10 ? 32 : 16;
    let expectedA = expectedScore(playerA.rating, playerB.rating);
    let expectedB = expectedScore(playerB.rating, playerA.rating);
    playerA.rating = Math.round(playerA.rating + kA * (resultA - expectedA));
    playerB.rating = Math.round(playerB.rating + kB * (resultB - expectedB));
    playerA.gamesPlayed += 1;
    playerB.gamesPlayed += 1;
    playerA.isProvisional = playerA.gamesPlayed < 10;
    playerB.isProvisional = playerB.gamesPlayed < 10;
    playerA.ratingHistory.push({ rating: playerA.rating });
    playerB.ratingHistory.push({ rating: playerB.rating });
}

// Tests
let p1 = new TestPlayer(1500, 0);
let p2 = new TestPlayer(1500, 0);
updateElo(p1, p2, 1, 0); // p1 wins
assert(p1.rating > 1500, 'Winner rating increases');
assert(p2.rating < 1500, 'Loser rating decreases');
let preDraw1 = p1.rating;
let preDraw2 = p2.rating;
updateElo(p1, p2, 0.5, 0.5); // draw
assert(p1.rating < preDraw1, 'Draw reduces rating if higher');
assert(p2.rating > preDraw2, 'Draw increases rating if lower');

// K-factor changes after 10 games
let pa = new TestPlayer(1500, 9);
let pb = new TestPlayer(1400, 9);
updateElo(pa, pb, 1, 0);
assert(pa.isProvisional === false, 'Provisional ends after 10 games');
assert(pa.ratingHistory.length === 2, 'Rating history update');

console.log('ELO tests passed.');
