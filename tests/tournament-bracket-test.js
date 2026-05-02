// Standalone test for Tournament Bracket logic (Node.js compatible, pure JS, no dependencies)
// Usage: node tests/tournament-bracket-test.js
// Or: open in browser via <script> for browser compatibility

// ----------- STUBS/INCLUDES ---------
// We want tests to work both in browser and in Node.js
let TetrisGame, Tournament, Matchmaking;
if (typeof require === 'function' && typeof window === 'undefined') {
    TetrisGame = require('../js/game.js');
    Matchmaking = require('../js/matchmaking.js');
    Tournament = require('../js/tournament.js');
} else {
    TetrisGame = window.TetrisGame;
    Tournament = window.Tournament;
    Matchmaking = window.Matchmaking;
}

// Polyfill assert
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

// Tiny test runner
let results = [];
function test(name, fn) {
    try {
        fn();
        results.push({ name, ok: true });
    } catch(e) {
        results.push({ name, ok: false, err: e.message });
    }
}

function runTests() {
    test('Tournament can be created with config', function() {
        let cfg = { players: [{id:'1',name:'Alpha'},{id:'2',name:'Beta'}], size:2, bestOf:1, admin:null, name:'Cup', seedByElo:false };
        let t = new Tournament(cfg);
        assert(t.config.name === 'Cup', 'Tournament name is correct');
        assert(t.players.length === 2, 'Player count correct');
    });
    test('Seeding generates round 1 bracket', function() {
        let cfg = { players: [
            {id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'},{id:'d',name:'D'}
        ], size:4, bestOf:1, admin:null, name:'T2', seedByElo:true };
        let t = new Tournament(cfg);
        t.seedPlayers();
        assert(Array.isArray(t.bracket), 'Bracket array exists');
        assert(t.bracket.length === 2, 'Bracket has 2 matches at round 1');
        let m = t.bracket[0];
        assert('players' in m && m.players.length === 2, 'Match has two players');
    });
    test('Match completion advances bracket', function() {
        let cfg = { players: [
            {id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'},{id:'d',name:'D'}
        ], size:4, bestOf:1, admin:null, name:'T3', seedByElo:false };
        let t = new Tournament(cfg);
        t.seedPlayers();
        // Find first round matches
        let r1 = t.bracket.filter(m => m.round === 1);
        // Simulate results: match 0 winner goes to finals, then match 1
        t.onMatchComplete(r1[0], t.players[0]);
        t.onMatchComplete(r1[1], t.players[2]);
        let finals = t.bracket.filter(m => m.round === 2);
        assert(finals.length === 1, 'Finals match created');
        assert(finals[0].players.length === 2, 'Finals has two players');
    });
}

// Node.js CLI output
function summary() {
    let failCount = 0;
    results.forEach(res => {
        if (res.ok) {
            console.log('\x1b[32m✔\x1b[0m', res.name);
        } else {
            console.log('\x1b[31m✗', res.name, '-', res.err, '\x1b[0m');
            failCount++;
        }
    });
    if (failCount === 0) {
        console.log('\nAll tests passed.');
        process.exit(0);
    } else {
        console.log(`\n${failCount} test(s) failed.`);
        process.exit(1);
    }
}

// Run when file loaded (Node.js or browser)
(function() {
    if (typeof window === 'undefined') {
        runTests();
        summary();
    } else {
        setTimeout(function() {
            runTests();
            // Browser: Show in #test-results if exists
            if (document.getElementById('test-results')) {
                results.forEach(res => {
                    let d = document.createElement('div');
                    d.style.color = res.ok ? '#0c0' : '#c00';
                    d.textContent = (res.ok ? '✔' : '✗') + ' ' + res.name + (res.ok ? '' : ': ' + res.err);
                    document.getElementById('test-results').appendChild(d);
                });
            } else {
                results.forEach(res => {
                    if (res.ok) console.log('✔', res.name);
                    else console.log('✗', res.name, ':', res.err);
                });
            }
        }, 200); // Delay to allow Tournament to load if testing via HTML script tags
    }
})();
