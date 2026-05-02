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

    // ELO calculation
    function calculateElo(playerElo, opponentElo, result, gamesPlayed) {
        var isProvisional = gamesPlayed < 10;
        var K = isProvisional ? 32 : 16;
        var expected = 1 / (1 + Math.pow(10, ((opponentElo - playerElo) / 400)));
        var newRating = Math.round(playerElo + K * (result - expected));
        return newRating;
    }

    // Matchmaking Queue
    function Queue() {
        this.waiting = [];
        this.maxWait = 60000; // ms
        this.range = 200; // initial ELO range
    }
    // playerObj: {id, rating, ...}
    Queue.prototype.join = function(player, callback) {
        // Remove any stale previous entry
        this.remove(player.id);
        var entry = {
            player: player,
            time: Date.now(),
            callback: callback,
            range: this.range
        };
        this.waiting.push(entry);
        // Try to match immediately
        this.tryMatch();
    };
    Queue.prototype.remove = function(id) {
        this.waiting = this.waiting.filter(function(w) {
            return w.player.id !== id;
        });
    };
    Queue.prototype.tryMatch = function() {
        var i = 0;
        while (i < this.waiting.length) {
            var p1 = this.waiting[i];
            var now = Date.now();
            var matched = false;
            for (var j = i + 1; j < this.waiting.length; j++) {
                var p2 = this.waiting[j];
                var diff = Math.abs(p1.player.rating - p2.player.rating);
                // Expand range if waiting too long
                var maxRange = p1.range + Math.floor(((now - p1.time) / 10000) * 50);
                var maxRange2 = p2.range + Math.floor(((now - p2.time) / 10000) * 50);
                var effRange = Math.max(maxRange, maxRange2);
                if (diff <= effRange) {
                    // Found match
                    var pp1 = p1.player;
                    var pp2 = p2.player;
                    var cb1 = p1.callback;
                    var cb2 = p2.callback;
                    this.remove(pp1.id);
                    this.remove(pp2.id);
                    if (typeof cb1 === 'function') cb1(pp2);
                    if (typeof cb2 === 'function') cb2(pp1);
                    matched = true;
                    break;
                }
            }
            if (!matched) {
                // Timeout
                if (now - p1.time > this.maxWait) {
                    this.remove(p1.player.id);
                    if (typeof p1.callback === 'function') p1.callback(null);
                    // Don't increment i; waiting list is now shorter
                    continue;
                }
                i++;
            }
        }
    };
    // To run matching periodically
    Queue.prototype.tick = function() {
        this.tryMatch();
    };

    // Leaderboard
    function Leaderboard() {
        this.players = [];
    }
    Leaderboard.prototype.setPlayers = function(players) {
        this.players = players || [];
    };
    Leaderboard.prototype.getSorted = function() {
        return this.players.slice().sort(function(a, b) {
            return b.rating - a.rating;
        });
    };
    Leaderboard.prototype.render = function(panelId) {
        if (typeof document === 'undefined') return;
        var panel = document.getElementById(panelId);
        if (!panel) {
            panel = document.createElement('div');
            panel.id = panelId;
            panel.className = 'leaderboard-panel';
            document.body.appendChild(panel);
        }
        var sorted = this.getSorted();
        var html = '<h3>Leaderboard</h3><table class="leaderboard-table">' +
            '<tr><th>Rank</th><th>Name</th><th>ELO</th>' +
            '<th>Games</th></tr>';
        for (var i = 0; i < sorted.length; i++) {
            html += '<tr>' +
                '<td>' + (i + 1) + '</td>' +
                '<td>' + (typeof sorted[i].name !== 'undefined' ? sorted[i].name : '') + '</td>' +
                '<td>' + (typeof sorted[i].rating !== 'undefined' ? sorted[i].rating : '') + (sorted[i].isProvisional ? '<span style="color:#ffd700;font-size:0.9em" title="Provisional"> (P)</span>' : '') + '</td>' +
                '<td>' + (typeof sorted[i].gamesPlayed !== 'undefined' ? sorted[i].gamesPlayed : '') + '</td>' +
                '</tr>';
        }
        html += '</table>';
        html += '<div style="margin-top:8px;color:#aaa;font-size:0.9em">ELO leaderboard (top players)</div>';
        panel.innerHTML = html;
    };

    // Export
    return {
        calculateElo: calculateElo,
        Queue: Queue,
        Leaderboard: Leaderboard
    };
}));
