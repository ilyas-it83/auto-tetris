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
    // --- ELO Calculation ---
    function calculateElo(playerElo, opponentElo, result, gamesPlayed) {
        var K = (gamesPlayed < 10) ? 32 : 16; // Provisional period: K=32 first 10, then K=16
        var expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
        var newRating = Math.round(playerElo + K * (result - expected));
        return newRating;
    }

    // --- Matchmaking Queue ---
    function MatchmakingQueue() {
        this.queue = [];
        this.matchId = 1;
        this.waitStartTimes = {};
    }
    MatchmakingQueue.prototype.join = function(player) {
        var now = Date.now();
        var alreadyIn = false;
        for (var i = 0; i < this.queue.length; i++) {
            if (this.queue[i].id === player.id) {
                alreadyIn = true;
                break;
            }
        }
        if (!alreadyIn) {
            this.queue.push(player);
            this.waitStartTimes[player.id] = now;
        }
    };
    MatchmakingQueue.prototype.leave = function(player) {
        for (var i = 0; i < this.queue.length; i++) {
            if (this.queue[i].id === player.id) {
                this.queue.splice(i, 1);
                break;
            }
        }
        delete this.waitStartTimes[player.id];
    };
    MatchmakingQueue.prototype.findOpponent = function(player, maxWaitMs) {
        // Match with player in rating ±200, expand by 50 every 10 sec wait
        var start = this.waitStartTimes[player.id] || Date.now();
        var waitSec = Math.floor((Date.now() - start) / 1000);
        var range = 200 + Math.floor(waitSec / 10) * 50;
        range = Math.min(range, 1000);
        var bestMatch = null, bestDiff = Infinity;
        for (var i = 0; i < this.queue.length; i++) {
            var p = this.queue[i];
            if (p.id === player.id) continue;
            var diff = Math.abs(player.rating - p.rating);
            if (diff <= range && diff < bestDiff) {
                bestMatch = p;
                bestDiff = diff;
            }
        }
        if (bestMatch) {
            this.leave(player);
            this.leave(bestMatch);
            return bestMatch;
        } else if (waitSec > (maxWaitMs/1000)) {
            // Pop first other player after max wait
            for (var i = 0; i < this.queue.length; i++) {
                var p = this.queue[i];
                if (p.id !== player.id) {
                    this.leave(player);
                    this.leave(p);
                    return p;
                }
            }
        }
        return null;
    };

    // --- Leaderboard ---
    function Leaderboard() {
        this.players = [];
    }
    Leaderboard.prototype.setPlayers = function(players) {
        this.players = players;
    };
    Leaderboard.prototype.getSorted = function() {
        return this.players.slice().sort(function(a, b) {
            return b.rating - a.rating;
        });
    };
    Leaderboard.prototype.render = function(domId) {
        if (typeof document === 'undefined') return;
        var panel = document.getElementById(domId);
        if (!panel) {
            panel = document.createElement('div');
            panel.id = domId;
            document.body.appendChild(panel);
        }
        var sorted = this.getSorted();
        var html = '<h3>Leaderboard</h3><ol class="leaderboard-list">';
        for (var i = 0; i < sorted.length && i < 20; i++) {
            html += '<li> <span class="rank">'+(i+1)+'.</span> <b>'+sorted[i].name+'</b> <span class="elo">'+sorted[i].rating+'</span>'+
                    (sorted[i].isProvisional ? ' <span title="Provisional" style="color:#ffd700">(P)</span>' : '') + '</li>';
        }
        html += '</ol>';
        panel.innerHTML = html;
    };

    // --- Exposed API ---
    return {
        calculateElo: calculateElo,
        MatchmakingQueue: MatchmakingQueue,
        Leaderboard: Leaderboard
    };
}));
