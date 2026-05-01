// matchmaking.js
(function (root, factory) {
    // UMD for browser, AMD, Node.js
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Matchmaking = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function () {

    // --- ELO RATING SYSTEM ---
    var K_FACTOR_PROVISIONAL = 32;
    var K_FACTOR_ESTABLISHED = 16;
    var PROVISIONAL_GAMES = 10;
    var START_ELO = 1500;
    
    /**
     * Calculate expected score for player given their ELO and opponent's ELO
     * @param {number} playerELO
     * @param {number} opponentELO
     * @returns {number}
     */
    function calculateExpected(playerELO, opponentELO) {
        // Probability player wins
        return 1 / (1 + Math.pow(10, (opponentELO - playerELO) / 400));
    }
    /**
     * Calculate new ELO after a game
     * @param {number} oldELO
     * @param {number} opponentELO
     * @param {number} result (1 = win, 0 = loss, 0.5 = draw)
     * @param {boolean} provisional
     * @param {number} gamesPlayed
     * @returns {number} new ELO
     */
    function calculateNewELO(oldELO, opponentELO, result, provisional, gamesPlayed) {
        var k = (provisional || gamesPlayed < PROVISIONAL_GAMES) ? K_FACTOR_PROVISIONAL : K_FACTOR_ESTABLISHED;
        var expected = calculateExpected(oldELO, opponentELO);
        return Math.round(oldELO + k * (result - expected));
    }

    // --- PLAYER QUEUE ---
    /**
     * MatchmakingQueue holds waiting players and matches on ELO proximity
     */
    function MatchmakingQueue() {
        this.waitingPlayers = [];
        this.matchCallbacks = [];
        this.baseRange = 200;
        this.maxWait = 60000; // 60s
        this.expansionStep = 100;
        this.maxExpansion = 800; // ±800 max (after 1 min)
    }
    /**
     * Enqueue player, callback is called when matched
     * @param {object} player - must have .rating
     * @param {function} callback
     */
    MatchmakingQueue.prototype.enqueue = function(player, callback) {
        var now = Date.now ? Date.now() : (new Date()).getTime();
        this.waitingPlayers.push({player: player, time: now, range: this.baseRange});
        this.matchCallbacks.push(callback);
        this.tryMatch();
    };
    /**
     * Try to match players in queue: closest ELOs within range get paired
     */
    MatchmakingQueue.prototype.tryMatch = function() {
        if (this.waitingPlayers.length < 2) return;
        // Find closest pairs within range
        for (var i = 0; i < this.waitingPlayers.length; i++) {
            var pA = this.waitingPlayers[i];
            for (var j = i + 1; j < this.waitingPlayers.length; j++) {
                var pB = this.waitingPlayers[j];
                var diff = Math.abs(pA.player.rating - pB.player.rating);
                var maxRange = Math.max(pA.range, pB.range);
                if (diff <= maxRange) {
                    // Matched
                    var cbA = this.matchCallbacks[i];
                    var cbB = this.matchCallbacks[j];
                    var playerA = pA.player;
                    var playerB = pB.player;
                    // Remove both entries: highest index first
                    this.waitingPlayers.splice(j, 1);
                    this.waitingPlayers.splice(i, 1);
                    this.matchCallbacks.splice(j, 1);
                    this.matchCallbacks.splice(i, 1);
                    // Notify both
                    if (typeof cbA === 'function') cbA(playerA, playerB);
                    if (typeof cbB === 'function') cbB(playerB, playerA);
                    // Only match one pair at a time
                    return;
                }
            }
        }
    };
    /**
     * Expands ELO search range for waiting players over time
     * Should be called periodically (e.g. setInterval)
     */
    MatchmakingQueue.prototype.tick = function() {
        var now = Date.now ? Date.now() : (new Date()).getTime();
        var totalExpansions = Math.floor((this.maxExpansion - this.baseRange) / this.expansionStep);
        for (var i = 0; i < this.waitingPlayers.length; i++) {
            var wp = this.waitingPlayers[i];
            var waited = now - wp.time;
            var expansions = Math.floor(waited / (this.maxWait / totalExpansions));
            var range = this.baseRange + expansions * this.expansionStep;
            if (range > this.maxExpansion) range = this.maxExpansion;
            this.waitingPlayers[i].range = range;
        }
        this.tryMatch();
    };

    // --- Periodic tick (browser only) ---
    if (typeof window !== 'undefined' && typeof window.setInterval === 'function') {
        setInterval(function () {
            if (window.Matchmaking && window.Matchmaking.queue) {
                window.Matchmaking.queue.tick();
            }
        }, 1000);
    }

    // --- LEADERBOARD HELPERS ---
    /**
     * Sort array of players by rating, descending
     * @param {Array} players
     * @returns {Array} sorted copy
     */
    function getLeaderboard(players) {
        return players.slice().sort(function(a, b){ return b.rating - a.rating; });
    }

    // --- EXPORT ---
    return {
        calculateExpected: calculateExpected,
        calculateNewELO: calculateNewELO,
        MatchmakingQueue: MatchmakingQueue,
        getLeaderboard: getLeaderboard,
        START_ELO: START_ELO,
        PROVISIONAL_GAMES: PROVISIONAL_GAMES
    };
}));
