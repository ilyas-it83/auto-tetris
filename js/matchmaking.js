// matchmaking.js
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Matchmaking = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function() {
    // Simple ELO math, K-factor
    function calculateElo(current, opponent, result, gamesPlayed) {
        let K = (gamesPlayed < 10) ? 32 : 16;
        let expected = 1/(1+Math.pow(10, (opponent-current)/400));
        return Math.round(current + K * (result - expected));
    }
    function seedPlayers(players) {
        return players.slice().sort(function(a, b) {
            return b.rating - a.rating;
        });
    }
    return {
        calculateElo: calculateElo,
        seedPlayers: seedPlayers
    };
}));
