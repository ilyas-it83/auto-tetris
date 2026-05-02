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
    // Player pool and queue
    var queue = [];
    var allPlayers = [];
    var matches = [];
    var leaderboard = [];
    var MATCH_RANGE_INITIAL = 200;
    var MATCH_RANGE_EXPAND_PER_SEC = 20;
    var QUEUE_INTERVAL_MS = 1000;
    var MAX_WAIT_SEC = 60;

    function getPlayerById(id) {
        return allPlayers.find(function(p){return p.id===id;});
    }
    function getRandomName() {
        var names = ['Alex','Taylor','Jordan','Morgan','Casey','Riley','Skyler','Avery','Parker','Quinn','Rory'];
        return names[Math.floor(Math.random()*names.length)]+(Math.floor(Math.random()*1000));
    }
    // ELO core logic
    function expectedScore(rA, rB) {
        return 1/(1 + Math.pow(10, (rB - rA)/400));
    }
    function kFactor(player) {
        return player.isProvisional ? 32 : 16;
    }
    function updateRatings(resultA, playerA, playerB) {
        // resultA = 1 win, 0.5 draw, 0 loss
        var expA = expectedScore(playerA.rating, playerB.rating);
        var expB = expectedScore(playerB.rating, playerA.rating);
        var kA = kFactor(playerA);
        var kB = kFactor(playerB);
        // Use Math.round only after adding delta, to minimize rounding error accumulation:
        var newRatingA = Math.round(playerA.rating + kA * (resultA - expA));
        var newRatingB = Math.round(playerB.rating + kB * ((1 - resultA) - expB));
        playerA.rating = newRatingA;
        playerB.rating = newRatingB;
        playerA.gamesPlayed++;
        playerB.gamesPlayed++;
        if (playerA.gamesPlayed >= 10) playerA.isProvisional = false;
        if (playerB.gamesPlayed >= 10) playerB.isProvisional = false;
        if (playerA.ratingHistory) playerA.ratingHistory.push({rating: playerA.rating});
        if (playerB.ratingHistory) playerB.ratingHistory.push({rating: playerB.rating});
    }
    // Matchmaking logic
    function joinMatchmaking(player) {
        queue.push({
            player: player,
            ts: Date.now(),
            range: MATCH_RANGE_INITIAL
        });
        player.lookingForMatch = true;
    }
    function leaveMatchmaking(player) {
        queue = queue.filter(function(q){return q.player.id !== player.id;});
        player.lookingForMatch = false;
    }
    function matchmakingTick() {
        if (queue.length < 2) return;
        queue.forEach(function(entry) {
            var waitSec = (Date.now() - entry.ts) / 1000;
            entry.range = MATCH_RANGE_INITIAL + Math.floor(waitSec * MATCH_RANGE_EXPAND_PER_SEC);
            if (waitSec > MAX_WAIT_SEC) entry.range = 10000; // match with anyone
        });
        for (var i = 0; i < queue.length; ++i) {
            var entryA = queue[i];
            for (var j = i+1; j < queue.length; ++j) {
                var entryB = queue[j];
                var diff = Math.abs(entryA.player.rating - entryB.player.rating);
                var minRange = Math.min(entryA.range, entryB.range);
                if (diff <= minRange) {
                    // Found
                    startMatch(entryA.player, entryB.player);
                    leaveMatchmaking(entryA.player);
                    leaveMatchmaking(entryB.player);
                    return; // Re-run on next tick
                }
            }
        }
    }
    function startMatch(playerA, playerB) {
        // Simulate an AI-only match automatically & show modal
        var resultA = Math.random() < expectedScore(playerA.rating, playerB.rating) ? 1 : 0;
        var resultB = 1 - resultA;
        updateRatings(resultA, playerA, playerB);
        // Record in match histories
        var match = {
            playerA: playerA.name, playerB: playerB.name,
            ratingA: playerA.rating, ratingB: playerB.rating,
            winner: (resultA === 1 ? playerA.name : playerB.name),
            time: new Date().toISOString()
        };
        matches.push(match);
        playerA.matchHistory.push(match);
        playerB.matchHistory.push(match);
        if (typeof document !== 'undefined') {
            setTimeout(function(){
                // Optionally, flash a summary in the UI
                var msg = document.getElementById('match-result-modal');
                if (!msg) {
                    msg = document.createElement('div');
                    msg.id = 'match-result-modal';
                    msg.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);background:#1a2b44;padding:18px 28px;border-radius:11px;box-shadow:0 8px 32px #000C;font-size:1.2em;z-index:999;color:#fff;transition:opacity 0.45s';
                    document.body.appendChild(msg);
                }
                msg.innerHTML = 'Match: <b>' + playerA.name + '</b> vs <b>' + playerB.name + '</b><br>' +
                    'Winner: <b>' + ((resultA) ? playerA.name : playerB.name) + '</b> ' +
                    '<br><small>' + playerA.name + ' Rating: ' + playerA.rating + ', ' + playerB.name + ' Rating: ' + playerB.rating + '</small>';
                msg.style.opacity = '1';
                setTimeout(function(){ msg.style.opacity = '0'; }, 2500);
            }, 500);
        }
        if (typeof Leaderboard !== 'undefined') {
            if (window.leaderboard) window.leaderboard.render();
        }
        if (typeof playerA.displayProfile === 'function') playerA.displayProfile();
        if (typeof playerB.displayProfile === 'function') playerB.displayProfile();
    }
    function getLeaderboard() {
        return allPlayers.slice().sort(function(a,b){return b.rating - a.rating;});
    }
    function simulatePlayers(n) {
        for(var i=0;i<n;++i){
            var p = new Player('__cpu_'+i, getRandomName());
            p.rating = 1400+Math.floor(Math.random()*200);
            p.gamesPlayed = 10+Math.floor(Math.random()*90);
            p.isProvisional = false;
            allPlayers.push(p);
        }
    }
    // Public API
    return {
        expectedScore: expectedScore,
        updateRatings: updateRatings,
        joinMatchmaking: joinMatchmaking,
        leaveMatchmaking: leaveMatchmaking,
        matchmakingTick: matchmakingTick,
        getLeaderboard: getLeaderboard,
        matches: matches,
        allPlayers: allPlayers,
        simulatePlayers: simulatePlayers
    };
}));
// Queue periodic matchmaking tick
if (typeof window !== 'undefined') {
    setInterval(function(){
        if (typeof Matchmaking !== 'undefined' && typeof Matchmaking.matchmakingTick==='function') {
            Matchmaking.matchmakingTick();
        }
    }, 1000);
}
