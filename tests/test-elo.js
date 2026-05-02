// tests/test-elo.js
(function(){
    var assert = function(cond, msg) { if (!cond) throw new Error(msg); };
    var dummyP1 = { rating: 1500, gamesPlayed: 0 };
    var dummyP2 = { rating: 1500, gamesPlayed: 0 };
    var matchmaking;
    // Try global Matchmaking first - works in browser
    if (typeof Matchmaking !== 'undefined') {
        matchmaking = Matchmaking;
    } else if (typeof require === 'function') {
        // Try Node.js require
        var path = require('path');
        var fs = require('fs');
        var vm = require('vm');
        // Load the script as standalone, injecting module & exports
        var code = fs.readFileSync(path.resolve(__dirname, '../js/matchmaking.js'), 'utf8');
        var sandbox = { module: { exports: {} }, exports: {}, setTimeout: setTimeout, clearTimeout: clearTimeout, console: console, Date: Date, Math: Math, window: undefined, global: undefined };
        vm.createContext(sandbox);
        vm.runInContext(code, sandbox, { filename: 'matchmaking.js' });
        matchmaking = sandbox.module.exports;
    } else {
        throw new Error('Cannot find Matchmaking module');
    }

    // Initial rating
    assert(matchmaking.calculateElo(1500, 1500, 1, 0) === 1516, 'Win: Elo should go up for win');
    assert(matchmaking.calculateElo(1500, 1500, 0, 0) === 1484, 'Lose: Elo should go down for loss');
    assert(matchmaking.calculateElo(1500, 1500, 0.5, 0) === 1500, 'Draw: Elo unchanged for draw (equal rating)');

    // Higher/lower rating
    assert(matchmaking.calculateElo(1520, 1500, 1, 0) > 1520, 'Win lower ELO should increase more');
    assert(matchmaking.calculateElo(1480, 1500, 0, 0) < 1480, 'Lose lower ELO should decrease more');

    // After 11 games -> K=16
    assert(matchmaking.calculateElo(1500, 1500, 1, 12) === 1508, 'K=16 after 10 games (Win)');
    assert(matchmaking.calculateElo(1500, 1500, 0, 12) === 1492, 'K=16 after 10 games (Lose)');

    // Expected value function
    var exp = matchmaking.getExpected(1600, 1400);
    assert(exp > 0.75 && exp < 0.76, 'Expected value for big ELO gap');

    // Queue and matchmaking
    var dummyA = { id:'a', rating:1550, gamesPlayed:0 };
    var dummyB = { id:'b', rating:1490, gamesPlayed:0 };
    matchmaking.joinMatchmaking(dummyA);
    matchmaking.joinMatchmaking(dummyB);
    var match = matchmaking.tryFindMatch();
    assert(Array.isArray(match) && match.length == 2, 'Match found for similar ELOs');
    matchmaking.leaveMatchmaking(dummyA);
    matchmaking.leaveMatchmaking(dummyB);

    if (typeof console !== 'undefined' && typeof console.log === 'function') {
        console.log('All ELO/matchmaking tests passed!');
    }
})();
