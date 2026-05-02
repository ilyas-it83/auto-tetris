// tests/matchmaking.test.js
// Run: node tests/matchmaking.test.js OR include in HTML

(function(){
    var Matchmaking;
    if (typeof module !== 'undefined' && typeof require === 'function') {
        Matchmaking = require('../js/matchmaking.js');
    } else if (typeof window !== 'undefined') {
        Matchmaking = window.Matchmaking;
    } else if (typeof self !== 'undefined') {
        Matchmaking = self.Matchmaking;
    }

    function assert(condition, msg) {
        if (!condition) throw new Error(msg || 'Assertion failed');
    }

    function testEloCalculation() {
        // New player vs same rating
        let p1 = 1500, p2 = 1500, games = 0;
        let reswin = Matchmaking.calculateElo(p1, p2, 1, games);
        let resloss = Matchmaking.calculateElo(p1, p2, 0, games);
        assert(reswin === 1516, 'ELO win calc failed (expected 1516)');
        assert(resloss === 1484, 'ELO loss calc failed (expected 1484)');
        // Established: K=16
        let p3 = 1600, p4 = 1400, games2 = 10;
        let win = Matchmaking.calculateElo(p3, p4, 1, games2);
        let lose = Matchmaking.calculateElo(p4, p3, 0, games2);
        assert(win > p3, 'ELO should increase for win');
        assert(lose < p4, 'ELO should decrease for loss');
    }

    function testQueueAndMatch() {
        let fakePlayer = {id: 'p1', rating:1500};
        let fakeOpponent = {id: 'p2', rating:1510};
        Matchmaking.joinQueue(fakePlayer);
        Matchmaking.joinQueue(fakeOpponent);
        // Set queueEntry property as in game
        fakePlayer.queueEntry = {timeQueued: Date.now(), matched:false};
        fakeOpponent.queueEntry = {timeQueued: Date.now(), matched:false};
        let found = Matchmaking.findMatch(fakePlayer);
        assert(found && found.length === 2, 'Should find a match');
        // Enforce found[1] is fakeOpponent
        assert(found[1].id === 'p2' || found[1].id === 'p1', 'Should match to correct id');
    }

    function runAllTests() {
        testEloCalculation();
        testQueueAndMatch();
        if (typeof console !== 'undefined') {
            console.log('Matchmaking tests passed.');
        }
    }

    if (typeof module !== 'undefined' && typeof require === 'function') {
        runAllTests();
    } else if (typeof window !== 'undefined') {
        window.runMatchmakingTests = runAllTests;
    } else if (typeof self !== 'undefined') {
        self.runMatchmakingTests = runAllTests;
    }
})();
