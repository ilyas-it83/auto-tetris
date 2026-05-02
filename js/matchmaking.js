// matchmaking.js
(function (root, factory) {
    // Detect common environments and attach accordingly
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof exports === 'object' && typeof module !== 'undefined') {
        module.exports = factory();
    } else {
        root.Matchmaking = factory();
    }
}(typeof self !== 'undefined' ? self
   : (typeof window !== 'undefined' ? window
   : (typeof global !== 'undefined' ? global
   : this)), function () {

    // --- ELO Calculation ---
    // K-factor 32 if <10 games, else 16
    // Provisional: first 10 games
    function calculateElo(playerElo, opponentElo, result, gamesPlayed) {
        var K = gamesPlayed < 10 ? 32 : 16;
        var expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
        var newElo = Math.round(playerElo + K * (result - expected));
        return newElo;
    }

    // --- Matchmaking Queue ---
    // Each player queued: {id, rating, timeQueued, ...}
    var matchmakingQueue = [];
    function joinQueue(player) {
        // Support objects with or without queueEntry property
        matchmakingQueue.push({
            id: player.id,
            player: player,
            rating: player.rating,
            timeQueued: (player.queueEntry && player.queueEntry.timeQueued) ? player.queueEntry.timeQueued : Date.now(),
            matched: false
        });
    }
    function leaveQueue(playerId) {
        for (var i = 0; i < matchmakingQueue.length; i++) {
            if (matchmakingQueue[i].id === playerId) {
                matchmakingQueue.splice(i, 1);
                break;
            }
        }
    }
    // Returns: [player, opponent] if match found, else null
    function findMatch(player) {
        var range = 200;
        var wait = 0;
        var playerEntry = null;
        // Locate this player's entry for accurate timeQueued (for pure objects, not game Player)
        for (var j = 0; j < matchmakingQueue.length; j++) {
            if (matchmakingQueue[j].id === player.id) {
                playerEntry = matchmakingQueue[j];
                break;
            }
        }
        // Use player.queueEntry or fallback to entry
        var timeQueued = (player.queueEntry && player.queueEntry.timeQueued) ? player.queueEntry.timeQueued : (playerEntry ? playerEntry.timeQueued : Date.now());
        wait = Math.floor((Date.now() - timeQueued) / 1000);
        range += Math.floor(wait / 10) * 100; // +100 every 10 sec
        if (wait > 60) range = 100000;
        for (var i = 0; i < matchmakingQueue.length; i++) {
            var entry = matchmakingQueue[i];
            if (entry.id !== player.id && !entry.matched) {
                var theirRange = range;
                var theirWait = 0;
                if (entry.timeQueued) {
                    theirWait = Math.floor((Date.now() - entry.timeQueued) / 1000);
                    theirRange += Math.floor(theirWait / 10) * 100;
                    if (theirWait > 60) theirRange = 100000;
                }
                if (Math.abs(entry.rating - player.rating) <= Math.max(range, theirRange)) {
                    entry.matched = true;
                    if (player.queueEntry) player.queueEntry.matched = true;
                    if (playerEntry) playerEntry.matched = true;
                    leaveQueue(entry.id); // Remove from queue
                    leaveQueue(player.id);
                    return [player, entry.player];
                }
            }
        }
        return null;
    }

    // --- Leaderboard ---
    function renderLeaderboard(players, elementId) {
        if (typeof document === 'undefined') return;
        var el = document.getElementById(elementId);
        if (!el) return;
        var sorted = players.slice().sort(function(a,b){return b.rating - a.rating;});
        var html = '<h3>Leaderboard</h3>';
        html += '<table class="leaderboard-table" style="width:100%;margin:auto"><tr><th>Rank</th><th>Name</th><th>ELO</th><th>Games</th></tr>';
        for (var i=0;i<sorted.length;i++) {
            html += '<tr>'+
                '<td>'+(i+1)+'</td>' +
                '<td>'+sorted[i].name+'</td>' +
                '<td>'+(sorted[i].rating)+(sorted[i].isProvisional?'<span style="color:#ffd700;font-size:0.9em" title="Provisional"> (P)</span>':'')+'</td>' +
                '<td>'+sorted[i].gamesPlayed+'</td>'+
                '</tr>';
        }
        html += '</table>';
        el.innerHTML = html;
    }

    // --- API ---
    return {
        calculateElo: calculateElo,
        joinQueue: joinQueue,
        leaveQueue: leaveQueue,
        findMatch: findMatch,
        matchmakingQueue: matchmakingQueue,
        renderLeaderboard: renderLeaderboard
    };
}));
