// tests/test-matchmaking.js
// Simple assert-based testing for matchmaking and ELO logic

/*
This test file should run in both:
- Browser: load via <script>
- Node.js: run as 'node tests/test-matchmaking.js'
If Node.js is unavailable, recommend running in browser: open tests/matchmaking-test.html
*/

// Polyfill: Provide minimal 'window' if running in Node.js or test runner
if (typeof window === 'undefined') {
    global.window = {};
}

// Polyfill: Provide minimal 'document' if running in Node.js, so UI logic is skipped
if (typeof document === 'undefined') {
    global.document = undefined;
}

// Polyfill: Provide minimal 'localStorage' if running outside browser
if (typeof localStorage === 'undefined') {
    global.localStorage = {
        _data: {},
        getItem: function(key) { return this._data.hasOwnProperty(key) ? this._data[key] : null; },
        setItem: function(key, val) { this._data[key] = String(val); },
        removeItem: function(key) { delete this._data[key]; },
        clear: function() { this._data = {}; }
    };
}

// Polyfill: Provide Date.now if missing
if (!Date.now) {
    Date.now = function() { return new Date().getTime(); };
}

// Minimal require/import: include matchmaking system for tests
// In browser, these classes exist on window; in Node.js, load from relative path
let Player, Match, MatchmakingQueue, Leaderboard;

if (typeof window !== 'undefined' && window.Player) {
    Player = window.Player;
    Match = window.Match;
    MatchmakingQueue = window.MatchmakingQueue;
    Leaderboard = window.Leaderboard;
} else if (typeof require !== 'undefined') {
    // Node.js environment
    const fs = require('fs');
    const path = require('path');
    const mmPath = path.resolve(__dirname, '../js/matchmaking.js');
    let mmCode = fs.readFileSync(mmPath, 'utf8');
    // Evaluate matchmaking.js, capturing classes and polyfills for non-browser
    let w = {};
    let script = new Function('window', mmCode + '\nreturn window;');
    w = script(w);
    Player = w.Player;
    Match = w.Match;
    MatchmakingQueue = w.MatchmakingQueue;
    Leaderboard = w.Leaderboard;
}
// Else: fallback, do nothing (can't load matchmaking.js)

function assert(cond, msg) {
    if (!cond) throw new Error('Test failed: ' + msg);
}

function testEloCalculation() {
    let pA = new Player('idA', 'Alice');
    let pB = new Player('idB', 'Bob');
    assert(pA.rating === 1500, 'Initial rating should be 1500');
    let m = new Match(pA, pB);
    m.conclude('A');
    assert(pA.rating > 1500, 'Winner rating should increase');
    assert(pB.rating < 1500, 'Loser rating should decrease');
    m = new Match(pA, pB);
    m.conclude('B');
    assert(pB.rating > pA.rating, 'Bob should move ahead after win');
}

function testProvisionalPeriod() {
    let p = new Player('x', 'Test');
    for (let i = 0; i < 10; i++) {
        p.updateRating(p.rating + 10);
    }
    assert(!p.isProvisional, 'Should exit provisional after 10 games');
}

function testMatchmakingQueue() {
    let q = new MatchmakingQueue();
    let p0 = new Player('p0', 'P0');
    let p1 = new Player('p1', 'P1');
    let p2 = new Player('p2', 'P2');
    p0.rating = 1560; p1.rating = 1580; p2.rating = 1900;
    q.addPlayer(p0);
    q.addPlayer(p1);
    q.addPlayer(p2);
    let match = q.findMatch(p0);
    assert(match && match[0] === p0 && match[1] === p1, 'Should match P0 and P1');
    q.addPlayer(p2);
    let match2 = q.findMatch(p2);
    assert(match2 === null, 'Should not match P2 (no similar rating)');
}

function runAllTests() {
    testEloCalculation();
    testProvisionalPeriod();
    testMatchmakingQueue();
    return true;
}

// Detect environment and run appropriately
if (
    (typeof window !== 'undefined' && window.Player) ||
    (typeof Player !== 'undefined' && Player)
) {
    try {
        runAllTests();
        if (typeof console !== 'undefined' && console.log) {
            console.log('All matchmaking tests passed.');
        }
        if (typeof document !== 'undefined' && document) {
            let resultPanel = document.createElement('div');
            resultPanel.className = 'test-result-panel';
            resultPanel.style = 'margin:18px;padding:10px;background:#202f64;color:#f7ffa0;border-radius:9px;font-size:1.2em;box-shadow:0 2px 8px #223';
            resultPanel.innerHTML = '<b>All matchmaking tests passed!</b>';
            document.body.appendChild(resultPanel);
        }
    } catch (e) {
        if (typeof console !== 'undefined' && console.error) {
            console.error(e);
        }
        if (typeof document !== 'undefined' && document) {
            let resultPanel = document.createElement('div');
            resultPanel.className = 'test-result-panel';
            resultPanel.style = 'margin:18px;padding:10px;background:#822;color:#fff;border-radius:9px;font-size:1.2em;box-shadow:0 2px 8px #400';
            resultPanel.innerHTML = '<b>Test failed:</b> ' + e;
            document.body.appendChild(resultPanel);
        }
        throw e;
    }
} else {
    // No Player class present: print meaningful error
    if (typeof console !== 'undefined' && console.error) {
        console.error('Matchmaking tests could not run: Player/Matchmaking classes not found. Run in browser or ensure Node.js can access js/matchmaking.js');
    }
    if (typeof document !== 'undefined' && document) {
        let resultPanel = document.createElement('div');
        resultPanel.className = 'test-result-panel';
        resultPanel.style = 'margin:18px;padding:10px;background:#822;color:#fff;border-radius:9px;font-size:1.2em;box-shadow:0 2px 8px #400';
        resultPanel.innerHTML = '<b>Matchmaking test error:</b> Player/Matchmaking classes not found.';
        document.body.appendChild(resultPanel);
    }
}
