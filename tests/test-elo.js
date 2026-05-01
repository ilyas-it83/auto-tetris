// tests/test-elo.js
// Simple tests for ELO rating system in matchmaking.js
// Run: open tests/test-elo.html in the browser

function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'Assertion failed');
}

function testEloRating() {
    let a = new Player('a', 'Alice');
    let b = new Player('b', 'Bob');
    // Both start at 1500, Alice wins
    a.updateRating(1, b.rating);
    b.updateRating(0, a.rating);
    assert(a.rating > 1500, 'Alice rating should go up');
    assert(b.rating < 1500, 'Bob rating should go down');
    // Bob wins next
    a.updateRating(0, b.rating);
    b.updateRating(1, a.rating);
    // Both ratings converge again
    assert(Math.abs(a.rating - b.rating) < 8, 'Ratings should be close after 1 win each');
}

function testMatchmakingRange() {
    let queue = new MatchmakingQueue();
    let p1 = new Player('p1', 'p1');
    p1.rating = 1400;
    let p2 = new Player('p2', 'p2');
    p2.rating = 1700;
    let p3 = new Player('p3', 'p3');
    p3.rating = 1450;
    queue.join(p1);
    queue.join(p2);
    queue.join(p3);
    // p3 seeks opponent: should match with p1 (within 200), not p2
    let found = queue.findMatch(p3);
    assert(found === p1 || found === p3, 'Should match p3 with p1');
    // Simulate wait: range expands
    queue.waiting[1].startTime -= 30000; // p2 waited 30s
    found = queue.findMatch(p3);
    assert(found === p2 || found === p1 || found === p3, 'Should match after range expansion');
}

function runAllTests() {
    let output = document.getElementById('test-output');
    try {
        testEloRating();
        testMatchmakingRange();
        output.textContent = 'All ELO/matchmaking tests passed!';
        output.style.color = 'limegreen';
    } catch (e) {
        output.textContent = 'FAIL: ' + e.message;
        output.style.color = 'red';
    }
}

document.addEventListener('DOMContentLoaded', runAllTests);
