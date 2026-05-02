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

    // ELO Calculation
    function calculateElo(playerElo, opponentElo, actual, gamesPlayed) {
        // Provisional: K=32 for first 10 games, then K=16
        var K = gamesPlayed < 10 ? 32 : 16;
        var expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
        var newElo = Math.round(playerElo + K * (actual - expected));
        return newElo;
    }

    // Player object
    function Player(id, name) {
        this.id = id;
        this.name = name;
        this.rating = 1500;
        this.isProvisional = true;
        this.gamesPlayed = 0;
        this.ratingHistory = [{rating: 1500}];
        this.matchHistory = [];
    }
    Player.prototype.updateRating = function(opponentElo, result) {
        // result: 1 win, 0 loss, 0.5 draw
        var prev = this.rating;
        this.rating = calculateElo(this.rating, opponentElo, result, this.gamesPlayed);
        this.gamesPlayed++;
        this.isProvisional = this.gamesPlayed < 10;
        this.ratingHistory.push({rating: this.rating});
    };
    Player.prototype.addMatch = function(match) {
        this.matchHistory.push(match);
    };
    // Profile display provided in main.js

    // Matchmaking Queue
    function MatchQueue() {
        this.queue = [];
        this.waitingTimers = {};
        this.maxWait = 60000; // 60 sec
        this.rangeStep = 100;
        this.baseRange = 200;
    }
    MatchQueue.prototype.joinQueue = function(player, callback) {
        var self = this;
        var range = this.baseRange;
        var startTime = Date.now();
        var matched = false;
        function tryMatch() {
            for (var i = 0; i < self.queue.length; i++) {
                var other = self.queue[i];
                if (other.id === player.id) continue;
                var diff = Math.abs(other.rating - player.rating);
                if (diff <= range) {
                    // Found!
                    self.queue.splice(i, 1);
                    matched = true;
                    callback(other);
                    clearTimeout(self.waitingTimers[player.id]);
                    delete self.waitingTimers[player.id];
                    return;
                }
            }
            // No match
            if (Date.now() - startTime > self.maxWait) {
                // Expand range
                range += self.rangeStep;
                startTime = Date.now();
            }
            if (!matched) {
                self.waitingTimers[player.id] = setTimeout(tryMatch, 500);
            }
        }
        self.queue.push(player);
        tryMatch();
    };
    MatchQueue.prototype.leaveQueue = function(player) {
        this.queue = this.queue.filter(p => p.id !== player.id);
        if (this.waitingTimers[player.id]) {
            clearTimeout(this.waitingTimers[player.id]);
            delete this.waitingTimers[player.id];
        }
    };

    // Leaderboard
    function Leaderboard(players) {
        this.players = players || [];
    }
    Leaderboard.prototype.setPlayers = function(players) {
        this.players = players;
    };
    Leaderboard.prototype.getSorted = function() {
        return this.players.slice().sort(function(a,b){return b.rating - a.rating;});
    };
    Leaderboard.prototype.render = function() {
        if (typeof document === 'undefined') return;
        var board = document.getElementById('leaderboard-panel');
        if (!board) {
            board = document.createElement('div');
            board.id = 'leaderboard-panel';
            board.className = 'leaderboard-panel';
            document.body.appendChild(board);
        }
        var sorted = this.getSorted();
        var html = '<h3>Leaderboard</h3><table style="width:100%;margin:auto"><tr><th>Rank</th><th>Name</th><th>ELO</th>';
        html += '</tr>';
        sorted.forEach(function(p, i) {
            html += '<tr>'+
                '<td>'+(i+1)+'</td>'+
                '<td>'+p.name+'</td>'+
                '<td>'+p.rating+(p.isProvisional?' <span style="color:#ffd700;font-size:0.9em" title="Provisional">(P)</span>':'')+'</td>'+
                '</tr>';
        });
        html += '</table>';
        board.innerHTML = html;
    };

    // Export
    return {
        calculateElo: calculateElo,
        Player: Player,
        MatchQueue: MatchQueue,
        Leaderboard: Leaderboard
    };
}));
