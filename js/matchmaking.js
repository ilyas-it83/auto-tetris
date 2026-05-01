// matchmaking.js
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Matchmaking = root.Matchmaking || {};
        Object.assign(root.Matchmaking, factory());
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function() {
    // --- ELO Calculation Functions --- //
    const INITIAL_RATING = 1500;
    const PROVISIONAL_GAMES = 10;
    const K_NEW = 32;
    const K_ESTABLISHED = 16;

    function expectedScore(playerELO, opponentELO) {
        return 1 / (1 + Math.pow(10, (opponentELO - playerELO) / 400));
    }

    function kFactor(player) {
        return player.gamesPlayed < PROVISIONAL_GAMES ? K_NEW : K_ESTABLISHED;
    }

    function updateElo(player, opponent, result) {
        // result: 1 = win, 0.5 = draw, 0 = loss
        let expected = expectedScore(player.rating, opponent.rating);
        let K = kFactor(player);
        let newRating = player.rating + K * (result - expected);
        newRating = Math.round(newRating);
        // Record rating history
        if (!player.ratingHistory) player.ratingHistory = [];
        player.ratingHistory.push({ rating: newRating });
        player.rating = newRating;
        player.gamesPlayed++;
        // Provisional status
        player.isProvisional = player.gamesPlayed < PROVISIONAL_GAMES;
        return newRating;
    }

    // --- Player Matching Queue (in-memory, local) --- //
    function MatchmakingQueue() {
        this.waiting = [];
    }

    // playerObj must have .id and .rating
    MatchmakingQueue.prototype.joinQueue = function(player, onMatch, maxWaitSec) {
        let self = this;
        let searchRange = 200;
        let interval = 2000;
        let waitedSec = 0;
        let found = false;
        let ticket = {
            player: player,
            onMatch: onMatch,
            timer: null,
            minRating: player.rating - searchRange,
            maxRating: player.rating + searchRange
        };
        function tryMatch() {
            waitedSec += interval / 1000;
            // Increase range every 6s
            if (waitedSec % 6 === 0) {
                searchRange += 150;
                ticket.minRating = player.rating - searchRange;
                ticket.maxRating = player.rating + searchRange;
            }
            // Look for compatible opponent
            for (let i = 0; i < self.waiting.length; ++i) {
                let opp = self.waiting[i];
                if (
                    opp.player.id !== player.id &&
                    opp.player.rating >= ticket.minRating &&
                    opp.player.rating <= ticket.maxRating &&
                    player.rating >= opp.minRating &&
                    player.rating <= opp.maxRating
                ) {
                    // Remove opponent from queue
                    self.waiting.splice(i, 1);
                    found = true;
                    clearTimeout(ticket.timer);
                    // Mutual callback
                    opp.onMatch(opp.player, player);
                    ticket.onMatch(player, opp.player);
                    return;
                }
            }
            // Not found, keep waiting
            if (!found && waitedSec < maxWaitSec) {
                ticket.timer = setTimeout(tryMatch, interval);
            } else if (!found) {
                // Timeout, remove from queue
                let idx = self.waiting.indexOf(ticket);
                if (idx >= 0) self.waiting.splice(idx, 1);
                if (ticket.onMatch) ticket.onMatch(player, null); // null = no match found
            }
        }
        // Add to queue
        this.waiting.push(ticket);
        ticket.timer = setTimeout(tryMatch, interval);
    };

    MatchmakingQueue.prototype.leaveQueue = function(player) {
        for (let i = 0; i < this.waiting.length; ++i) {
            if (this.waiting[i].player.id === player.id) {
                clearTimeout(this.waiting[i].timer);
                this.waiting.splice(i, 1);
                break;
            }
        }
    };

    // For testability: clear all tickets
    MatchmakingQueue.prototype.clear = function() {
        this.waiting.forEach(function(t) {
            clearTimeout(t.timer);
        });
        this.waiting = [];
    };

    // --- Expose API --- //
    return {
        MatchmakingQueue: MatchmakingQueue,
        updateElo: updateElo,
        expectedScore: expectedScore,
        kFactor: kFactor,
        INITIAL_RATING: INITIAL_RATING,
        PROVISIONAL_GAMES: PROVISIONAL_GAMES
    };
}));
