// matchmaking.js
// Pure vanilla JS matchmaking/elo system
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Matchmaking = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function() {
    // Queue of player objects waiting for a match
    var queue = [];

    // Get K-factor given games played
    function kFactor(player) {
        return player.gamesPlayed < 10 ? 32 : 16;
    }

    // Expected score versus opponent
    function expectedScore(playerELO, oppELO) {
        return 1 / (1 + Math.pow(10, (oppELO - playerELO) / 400));
    }

    // Calculate new rating
    function calcNewRating(player, opponent, result /* 1 = win, 0 = loss, 0.5 = draw */) {
        var k = kFactor(player);
        var exp = expectedScore(player.rating, opponent.rating);
        return Math.round(player.rating + k * (result - exp));
    }

    // Update player ratings after a single match
    function updateRatings(playerA, playerB, resultA /* 1 = win, 0 = loss, 0.5 = draw */) {
        var oldRatingA = playerA.rating;
        var oldRatingB = playerB.rating;
        var newA = calcNewRating(playerA, playerB, resultA);
        var newB = calcNewRating(playerB, playerA, 1-resultA);
        playerA.ratingHistory = playerA.ratingHistory || [{rating: oldRatingA}];
        playerB.ratingHistory = playerB.ratingHistory || [{rating: oldRatingB}];
        playerA.rating = newA;
        playerB.rating = newB;
        playerA.ratingHistory.push({rating:newA});
        playerB.ratingHistory.push({rating:newB});
        playerA.gamesPlayed = (playerA.gamesPlayed||0) + 1;
        playerB.gamesPlayed = (playerB.gamesPlayed||0) + 1;
        if (playerA.gamesPlayed >= 10) playerA.isProvisional = false;
        if (playerB.gamesPlayed >= 10) playerB.isProvisional = false;
        playerA.matchHistory = playerA.matchHistory || [];
        playerB.matchHistory = playerB.matchHistory || [];
        playerA.matchHistory.push({opponent:playerB.name, result:resultA, old:oldRatingA, new:newA, ts:Date.now()});
        playerB.matchHistory.push({opponent:playerA.name, result:1-resultA, old:oldRatingB, new:newB, ts:Date.now()});
    }

    // ENQUEUE: Add player to matchmaking queue; returns opponent if matched
    function enqueue(player, onMatched) {
        // Only enqueue if not already in queue
        if (queue.find(q=>q.player.id===player.id)) return;
        var ratingRange = 200;
        var waitTime = 0;
        var waitStart = Date.now();
        var foundMatch = false;
        var expandDelay = 15000; // expand range every 15s up to max 1000
        function tryMatch() {
            if (foundMatch) return;
            var range = ratingRange + Math.floor((Date.now()-waitStart)/expandDelay)*200;
            range = Math.min(range, 1000);
            for (var i=0; i<queue.length; ++i) {
                var other = queue[i].player;
                var diff = Math.abs(player.rating-other.rating);
                if (player.id!==other.id && diff<=range) {
                    foundMatch = true;
                    var otherOnMatched = queue[i].onMatched;
                    queue.splice(i,1);
                    if (onMatched) onMatched(other);
                    if (otherOnMatched) otherOnMatched(player);
                    return;
                }
            }
            // Not found, check timeout
            if (Date.now()-waitStart > 60000) {
                // Cancel queue after 60s
                if (onMatched) onMatched(null);
                return;
            }
            setTimeout(tryMatch, 250);
        }
        queue.push({player:player, onMatched:onMatched});
        tryMatch();
    }

    // Remove player from queue
    function dequeue(playerId) {
        for (var i=0; i<queue.length; ++i) {
            if (queue[i].player.id === playerId) {
                queue.splice(i,1);
                return true;
            }
        }
        return false;
    }

    // Get leaderboard (sorted array of players)
    function getLeaderboard(players) {
        return players.slice().sort(function(a,b){return b.rating-a.rating;});
    }

    // Get recent history for player (last 10)
    function getRecentMatches(player) {
        if (!player.matchHistory) return [];
        return player.matchHistory.slice(-10).reverse();
    }

    // Public API
    return {
        enqueue: enqueue,
        dequeue: dequeue,
        updateRatings: updateRatings,
        calcNewRating: calcNewRating,
        expectedScore: expectedScore,
        kFactor: kFactor,
        getLeaderboard: getLeaderboard,
        getRecentMatches: getRecentMatches,
        // For testing/exposing queue
        __queue: function() { return queue.map(q=>q.player.name); }
    }
}));
