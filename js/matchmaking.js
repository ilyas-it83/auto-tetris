// matchmaking.js
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Matchmaking = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function () {
    // ELO Utility functions
    function expectedScore(ratingA, ratingB) {
        return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
    }
    function kFactor(isProvisional) {
        return isProvisional ? 32 : 16;
    }
    
    function calculateElo(oldRating, opponentRating, score, isProvisional, gamesPlayed) {
        var provisional = isProvisional && (gamesPlayed < 10);
        var k = kFactor(provisional);
        var expected = expectedScore(oldRating, opponentRating);
        return oldRating + k * (score - expected);
    }

    // Player class extension for ELO and history
    function updatePlayerElo(player, opponent, score) {
        var oldRating = player.rating;
        var newRating = calculateElo(
            oldRating,
            opponent.rating,
            score,
            player.isProvisional,
            player.gamesPlayed
        );
        player.gamesPlayed++;
        if (player.gamesPlayed >= 10) {
            player.isProvisional = false;
        }
        player.rating = Math.round(newRating);
        if (!player.ratingHistory) player.ratingHistory = [];
        if (!player.matchHistory) player.matchHistory = [];
        player.ratingHistory.push({ rating: player.rating });
        player.matchHistory.push({
            opponent: opponent.name,
            opponentRating: opponent.rating,
            result: score,
            rating: player.rating,
            time: Date.now()
        });
    }

    // Matchmaking Queue
    function MatchmakingQueue() {
        this.queue = [];
    }

    // Try to match player with best fit, or queue up
    MatchmakingQueue.prototype.enqueue = function(player, onMatched, onTimeout) {
        var RANGE_STEP = 100;
        var MAX_RANGE = 1000;
        var BASE_RANGE = 200;
        var MAX_WAIT = 60 * 1000;
        var searchRange = BASE_RANGE;
        var startTime = (typeof Date !== 'undefined') ? Date.now() : 0;
        var matched = false;
        var self = this;
        // Try to find a match immediately
        function tryMatch() {
            // Remove already matched/leaving players
            self.queue = self.queue.filter(function(e) { return (e.player && e.player.id !== player.id); });
            for (var i = 0; i < self.queue.length; i++) {
                var entry = self.queue[i];
                var diff = Math.abs(entry.player.rating - player.rating);
                if (diff <= searchRange) {
                    matched = true;
                    // Remove matched player
                    self.queue.splice(i, 1);
                    if (typeof onMatched === 'function') onMatched(entry.player);
                    return true;
                }
            }
            return false;
        }
        // If queued, periodically expand search range
        function expandRangeLoop() {
            if (matched) return;
            var waited = ((typeof Date !== 'undefined') ? Date.now() : 0) - startTime;
            // Expand range every 5 seconds
            if (waited > 0 && waited % 5000 < 50 && searchRange < MAX_RANGE) {
                searchRange += RANGE_STEP;
            }
            if (tryMatch()) return;
            if (waited >= MAX_WAIT) {
                // Timeout
                if (typeof onTimeout === 'function') onTimeout();
                // Remove self from queue
                self.queue = self.queue.filter(function(e) { return e.player.id !== player.id; });
                matched = true;
                return;
            }
            if (typeof setTimeout !== 'undefined') {
                setTimeout(expandRangeLoop, 100);
            }
        }
        if (tryMatch()) {
            return;
        } else {
            this.queue.push({ player: player });
            expandRangeLoop();
        }
    };

    // Expose ELO and matchmaking system
    return {
        calculateElo: calculateElo,
        updatePlayerElo: updatePlayerElo,
        MatchmakingQueue: MatchmakingQueue,
        expectedScore: expectedScore
    };
}));
