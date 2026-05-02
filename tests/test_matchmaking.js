// tests/test_matchmaking.js
// Simple assert-based tests for matchmaking/ELO ranking (browser/Node compatible)

(function (root) {
    function assert(condition, message) {
        if (!condition) {
            throw new Error(message || "Assertion failed");
        }
    }

    // Import dependencies
    var Player, Matchmaking;
    if (typeof require === 'function' && typeof module !== 'undefined' && module.exports) {
        // Node.js
        Matchmaking = require('../js/matchmaking.js');
        Player = require('../js/main.js').Player;
    } else {
        // Browser global
        Matchmaking = root.Matchmaking;
        Player = root.Player;
    }

    // --- Test ELO Calculation ---
    function testEloCalculation() {
        var ratingA = 1500, ratingB = 1500;
        // Player A wins
        var nextA = Matchmaking.calculateElo(ratingA, ratingB, 1, 0);
        var nextB = Matchmaking.calculateElo(ratingB, ratingA, 0, 0);
        assert(nextA > ratingA, 'Winner should gain ELO');
        assert(nextB < ratingB, 'Loser should lose ELO');

        // Player B wins, more decisive match
        nextA = Matchmaking.calculateElo(1400, 1600, 0, 11); // not provisional
        nextB = Matchmaking.calculateElo(1600, 1400, 1, 12);
        assert(nextA < 1400, 'Lower-rated loser drops ELO');
        assert(nextB > 1600, 'Higher-rated winner gains ELO');
    }

    // --- Test Player Rating Updated ---
    function testPlayerRatingUpdates() {
        var p = new Player('1', 'TestA');
        var q = new Player('2', 'TestB');
        var before = p.rating;
        // p wins
        p.updateRating(q.rating, 1);
        assert(p.rating > before, 'ELO increases after win');
        var after = p.rating;
        // p loses
        p.updateRating(q.rating, 0);
        assert(p.rating < after, 'ELO decreases after loss');
    }

    // --- Test Assert Throws ---
    function testAsserts() {
        var caught = false;
        try {
            assert(false, 'This should throw');
        } catch (e) { caught = true; }
        assert(caught, 'Failed assert should throw');
    }

    function runAll() {
        var passed = 0, failed = 0;
        function test(name, fn) {
            try {
                fn();
                if (typeof console !== 'undefined' && console.log) console.log("PASS ", name);
                passed++;
            } catch (e) {
                if (typeof console !== 'undefined' && console.error) console.error("FAIL ", name, "-", e.message);
                failed++;
            }
        }
        test('ELO Calculation', testEloCalculation);
        test('Player Rating Updates', testPlayerRatingUpdates);
        test('Assert Throws', testAsserts);
        if (typeof console !== 'undefined' && console.log) console.log('Matchmaking Tests:', passed, 'passed,', failed, 'failed');
        return { passed: passed, failed: failed };
    }

    // Run automatically if not imported (Node.js: require.main === module, browser: no module)
    var isNode = (typeof module !== 'undefined' && module.exports);
    var shouldAutoRun = false;
    if (isNode) {
        shouldAutoRun = (typeof require !== 'undefined' && require.main === module);
    } else {
        shouldAutoRun = true;
    }
    if (shouldAutoRun) {
        runAll();
    }

    // Export for Node and browser global
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { runAll: runAll };
    } else {
        root.tests_matchmaking = { runAll: runAll };
    }

})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
