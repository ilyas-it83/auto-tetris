// tournament.js
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Tournament = factory();
    }
}(typeof self !== 'undefined' ? self : this, function() {
    "use strict";
    // Helper: UUID for match and tournament IDs
    function uuid() {
        return 'xxxx-xxxx-4xxx-yxxx'.replace(/[xy]/g, function(c) {
            var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    // Seeding by descending ELO
    function seedPlayersByElo(players) {
        return players
            .slice()
            .sort(function(a, b) { return b.rating - a.rating; });
    }

    function createBracket(players) {
        // Pad with BYEs to fill 8, 16, 32
        var sizes = [8, 16, 32];
        var n = players.length;
        var size = sizes.find(function(s) { return n <= s; }) || 32;
        var padded = players.slice();
        while (padded.length < size) padded.push({ bye: true, name: 'BYE' });
        // Classic bracket seeding pairing: 1 vs last, 2 vs second last, ...
        var matches = [];
        for (var i = 0; i < size / 2; i++) {
            matches.push({
                id: uuid(),
                round: 1,
                index: i + 1,
                p1: padded[i],
                p2: padded[size - 1 - i],
                games: [],
                winner: null,
                status: padded[i].bye || padded[size - 1 - i].bye ? "bye-waiting" : "scheduled",
                options: { winRequired: 2 }
            });
        }
        return matches;
    }

    function Tournament(options) {
        // config
        this.players = options.players || [];
        this.matchLength = options.matchLength || 3;
        this.seedingMethod = options.seedingMethod || 'elo';
        this.admin = options.admin || null;
        this.id = uuid();
        this.name = options.name || 'Tetris Tournament';
        this.time = Date.now();
        this.rounds = [];
        this.completed = false;
        this.winner = null;
        this.history = [];
        this.settings = {
            bracketSize: options.bracketSize || 8,
            matchLength: this.matchLength,
        };
        this.stats = {
            matchesPlayed: 0,
            matchesTotal: 0,
            totalPlayers: this.players.length,
            started: false,
            completed: false
        };
        // Generate bracket
        this.initBracket();
    }

    Tournament.prototype.initBracket = function() {
        var seeded = seedPlayersByElo(this.players);
        var firstRound = createBracket(seeded);
        // Apply match length to each match
        firstRound.forEach(function(m) {
            m.options.winRequired = (this.matchLength === 5) ? 3 : 2;
        }, this);
        this.rounds = [firstRound];
        this.stats.started = true;
        this.stats.matchesTotal = firstRound.length;
        this.saveToStorage();
    };

    Tournament.prototype.getCurrentRound = function() {
        return this.rounds[this.rounds.length - 1];
    };
    Tournament.prototype.getRound = function(r) {
        return this.rounds[r - 1];
    };
    Tournament.prototype.isCompleted = function() {
        return !!this.completed;
    };
    // Find match by ID
    Tournament.prototype.findMatch = function(id) {
        for (var r = 0; r < this.rounds.length; r++) {
            for (var m = 0; m < this.rounds[r].length; m++) {
                if (this.rounds[r][m].id === id) return this.rounds[r][m];
            }
        }
        return null;
    };
    Tournament.prototype.advanceMatch = function(matchId, winnerId, matchResults) {
        var match = this.findMatch(matchId);
        if (!match || match.winner || match.status === 'completed') return false;
        match.winner = winnerId;
        match.games = matchResults || [];
        match.status = 'completed';
        this.stats.matchesPlayed += 1;
        // Advance winner to next round
        var currentRoundIndex = match.round - 1;
        var isLastRound = (currentRoundIndex === this.rounds.length - 1 && this.rounds[currentRoundIndex].length === 1);
        if (isLastRound) {
            this.completed = true;
            this.winner = winnerId;
            this.stats.completed = true;
        } else {
            // Prepare next round
            if (this.rounds.length === currentRoundIndex + 1) {
                // Create empty next round
                var matches = [];
                var prev = this.rounds[currentRoundIndex];
                for (var i = 0; i < prev.length; i += 2) {
                    matches.push({
                        id: uuid(),
                        round: match.round + 1,
                        index: (i / 2) + 1,
                        p1: null,
                        p2: null,
                        games: [],
                        winner: null,
                        status: 'waiting',
                        options: { winRequired: (this.matchLength === 5) ? 3 : 2 }
                    });
                }
                this.rounds.push(matches);
            }
            // Assign winners to next round
            var prev = this.rounds[currentRoundIndex];
            var next = this.rounds[currentRoundIndex + 1];
            for (var i = 0; i < next.length; i++) {
                next[i].p1 = prev[i * 2].winner ? getPlayerById(this.players, prev[i * 2].winner) : prev[i * 2].p1;
                next[i].p2 = prev[i * 2 + 1].winner ? getPlayerById(this.players, prev[i * 2 + 1].winner) : prev[i * 2 + 1].p1;
                if (next[i].p1 && next[i].p2 && (!next[i].p1.bye && !next[i].p2.bye)) {
                    next[i].status = 'scheduled';
                } else if ((next[i].p1 && next[i].p1.bye) || (next[i].p2 && next[i].p2.bye)) {
                    next[i].status = 'bye-waiting';
                }
            }
        }
        this.saveToStorage();
        return true;
    };
    // Simulate auto-play for BYEs
    Tournament.prototype.autoAdvanceByes = function() {
        var changed = false;
        var round = this.getCurrentRound();
        for (var i = 0; i < round.length; i++) {
            if (round[i].status === 'bye-waiting') {
                var p1 = round[i].p1;
                var p2 = round[i].p2;
                var winner = p1 && p1.bye ? p2.id : p1.id;
                if (!round[i].winner) {
                    this.advanceMatch(round[i].id, winner, []);
                    changed = true;
                }
            }
        }
        this.saveToStorage();
        return changed;
    };
    // Notification: Returns list of matches for given playerId
    Tournament.prototype.getScheduledMatchesForPlayer = function(playerId) {
        var out = [];
        for (var r = 0; r < this.rounds.length; r++) {
            for (var i = 0; i < this.rounds[r].length; i++) {
                var m = this.rounds[r][i];
                if ((m.p1 && m.p1.id === playerId || m.p2 && m.p2.id === playerId) && !m.winner) {
                    out.push(m);
                }
            }
        }
        return out;
    };
    // History: keeps result objects, not bracket tree (for fast stats)
    Tournament.prototype.addResultToHistory = function(resultObj) {
        this.history.push(resultObj);
        this.saveToStorage();
    };
    // Storage for session persistence
    Tournament.prototype.saveToStorage = function() {
        if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem('tournament_' + this.id, JSON.stringify(this.serialize()));
        }
    };
    Tournament.prototype.serialize = function() {
        return {
            id: this.id,
            name: this.name,
            time: this.time,
            players: this.players,
            rounds: this.rounds,
            completed: this.completed,
            winner: this.winner,
            stats: this.stats,
            history: this.history,
            settings: this.settings,
            admin: this.admin
        };
    };
    Tournament.prototype.getChampion = function() {
        return getPlayerById(this.players, this.winner);
    };
    // Tournament statistics
    Tournament.prototype.getStats = function() {
        var played = this.stats.matchesPlayed;
        var total = this.stats.matchesTotal;
        var totalPlayers = this.stats.totalPlayers;
        var maxRounds = this.rounds.length;
        return {
            matchesPlayed: played,
            matchesTotal: total,
            players: totalPlayers,
            rounds: maxRounds,
            completed: this.completed
        };
    };
    // --- VISUALIZATION --- //
    Tournament.prototype.renderBracket = function(containerId) {
        // Find or create bracket container
        var c = document.getElementById(containerId);
        if (!c) {
            c = document.createElement('div');
            c.id = containerId;
            c.className = 'tournament-bracket-panel';
            document.body.appendChild(c);
        }
        var html = '<h3>' + this.name + ' - Bracket</h3>';
        html += '<div class="bracket-tree">';
        for (var r = 0; r < this.rounds.length; r++) {
            html += '<div class="round round-' + (r + 1) + '"><div class="round-title">Round ' + (r + 1) + '</div>';
            for (var m = 0; m < this.rounds[r].length; m++) {
                var match = this.rounds[r][m];
                var mId = match.id;
                var mResult = (match.winner && (match.p1 && match.winner === match.p1.id ? match.p1.name : match.p2 && match.winner === match.p2.id ? match.p2.name : '')) || '';
                var playing = (!match.p1 || !match.p2) ? '' : ((match.status === 'scheduled') ? '<span class="match-label scheduled">Scheduled</span>' : (match.status === 'completed' ? '<span class="match-label completed">Completed</span>' : '<span class="match-label waiting">Waiting</span>'));
                html += '<div class="match">';
                html += '<div class="player">' + (match.p1 ? match.p1.name : '') + '</div>';
                html += '<div class="vs">vs</div>';
                html += '<div class="player">' + (match.p2 ? match.p2.name : '') + '</div>';
                if (mResult) html += '<div class="winner">Winner: ' + mResult + '</div>';
                if (match.games && match.games.length > 0) {
                  html += '<div class="games">';
                  for (var g = 0; g < match.games.length; g++) {
                      var gObj = match.games[g];
                      html += '<div class="game-score">Game ' + (g + 1) + ': ' + (getPlayerById(this.players, gObj.winnerId) ? getPlayerById(this.players, gObj.winnerId).name : '') +
                        (gObj.replay ? ' <a class="replay-link" href="' + gObj.replay + '" target="_blank">(replay)</a>' : '') +
                        '</div>';
                  }
                  html += '</div>';
                }
                html += playing;
                html += '</div>';
            }
            html += '</div>';
        }
        html += '</div>';
        if (this.completed && this.getChampion()) {
            html += '<div class="tournament-champion">🏆 Champion: <span class="champion-name">' + this.getChampion().name + '</span></div>';
        }
        html += '<div class="tournament-stats">Stats: ' + this.stats.matchesPlayed + '/' + this.stats.matchesTotal + ' matches, ' + this.stats.totalPlayers + ' players</div>';
        c.innerHTML = html;
    };
    Tournament.prototype.renderAdminControls = function(containerId) {
        var c = document.getElementById(containerId);
        if (!c) {
            c = document.createElement('div');
            c.id = containerId;
            c.className = 'tournament-admin-panel';
            document.body.appendChild(c);
        }
        var html = '<h3>Tournament Admin Controls</h3>';
        html += '<div class="admin-field"><label for="bracket-size">Bracket size:</label> <select id="bracket-size"><option value="8">8</option><option value="16">16</option><option value="32">32</option></select></div>';
        html += '<div class="admin-field"><label for="match-length">Match format:</label> <select id="match-length"><option value="3">Best of 3</option><option value="5">Best of 5</option></select></div>';
        html += '<div class="admin-field"><button id="admin-new-tournament">Start New Tournament</button></div>';
        c.innerHTML = html;
        // Attach listeners
        var self = this;
        setTimeout(function() {
            var btn = document.getElementById('admin-new-tournament');
            if (btn) {
                btn.onclick = function() {
                    var size = parseInt(document.getElementById('bracket-size').value, 10);
                    var len = parseInt(document.getElementById('match-length').value, 10);
                    var requested = self.players.slice(0, size); // Top N
                    var options = {
                        players: requested,
                        matchLength: len,
                        bracketSize: size
                    };
                    var t = new Tournament(options);
                    if (typeof window !== 'undefined') window.activeTournament = t;
                    t.renderBracket('tournament-bracket-panel');
                };
            }
        }, 30);
    };
    Tournament.prototype.renderTournamentHistory = function(containerId) {
        var c = document.getElementById(containerId);
        if (!c) {
            c = document.createElement('div');
            c.id = containerId;
            c.className = 'tournament-history-panel';
            document.body.appendChild(c);
        }
        var html = '<h3>Tournament Results History</h3>';
        if (!this.history || this.history.length === 0) {
            html += '<div>No tournaments played yet.</div>';
        } else {
            html += '<ul class="history-list">';
            for (var i = 0; i < this.history.length; i++) {
                var h = this.history[i];
                html += '<li>' + h.name + ': <b>' + h.winnerName + '</b> - ' + new Date(h.time).toLocaleString() + '</li>';
            }
            html += '</ul>';
        }
        c.innerHTML = html;
    };
    // Helper: Get player by id
    function getPlayerById(players, id) {
        for (var i = 0; i < players.length; i++) if (players[i].id === id) return players[i];
        return null;
    }

    return Tournament;
}));
