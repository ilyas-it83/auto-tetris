// tests/elo-tests.js
// Run by loading in browser with <script>

function assert(msg, pred) {
    if (!pred) throw new Error('Assertion failed: ' + msg);
    else console.log('PASS:', msg);
}

// ELO Calculation
const playerInit = 1500;
const opponentInit = 1500;
// Simulate wins/losses for first 12 games (provisional K=32, then K=16)
let profile = new PlayerProfile('test_player');
for (let i = 0; i < 12; i++) {
    let prev = profile.rating;
    let result = i % 2 === 0 ? 1 : 0; // win, loss, win, loss...
    profile.recordResult(opponentInit, result);
    let expected = EloRating.expected(prev, opponentInit);
    let k = EloRating.getKFactor(i);
    let calc = Math.round(prev + k * (result - expected));
    assert(`ELO update matches for game ${i + 1}`, profile.rating === calc);
}

assert('K=32 for first 10 games', EloRating.getKFactor(0) === 32 && EloRating.getKFactor(9) === 32);
assert('K=16 for established', EloRating.getKFactor(10) === 16);

// Matchmaking
let queue = new MatchmakingQueue();
let pA = new PlayerProfile('A');
let pB = new PlayerProfile('B');
pA.rating = 1500;
pB.rating = 1510;
queue.join({id: pA.id, rating: pA.rating, joinedAt: Date.now()});
queue.join({id: pB.id, rating: pB.rating, joinedAt: Date.now()});
let match = queue.findMatch({id: "A", rating: 1500, joinedAt: Date.now()});
assert('Matchmaking finds correct opponent', match && match.id === 'B');
queue.leave("A");
queue.leave("B");

console.log('All tests passed.');
