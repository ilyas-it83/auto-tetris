// tournament.js
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
        // For Node.js: also expose on global for browser-like access in tests
        if (typeof global !== 'undefined') {
            global.Tournament = module.exports;
        }
    } else {
        root.Tournament = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function() {

    // Tournament player class
    function TournamentPlayer(id, name, elo) {
        this.id = id;
        this.name = name;
        this.elo = elo || 1500;
        this.matchHistory = [];
        this.stats = {wins: 0, losses: 0, games: 0};
    }

    // Tournament match class
    function TournamentMatch(round, playerA, playerB, bestOf, idx) {
        this.round = round;
        this.playerA = playerA;
        this.playerB = playerB;
        this.bestOf = bestOf || 3;
        this.games = [];
        this.winner = null;
        this.gameResults = [];
        this.status = 'scheduled'; // 'scheduled', 'playing', 'done'
        this.idx = idx;
        this.replayLinks = [];
    }

    TournamentMatch.prototype.addResult = function(winnerId, replayLink) {
        this.gameResults.push(winnerId);
        if (replayLink) this.replayLinks.push(replayLink);
        let maxWins = Math.ceil(this.bestOf / 2);
        let winsA = this.gameResults.filter(id => id === this.playerA.id).length;
        let winsB = this.gameResults.filter(id => id === this.playerB.id).length;
        if (winsA >= maxWins) {
            this.winner = this.playerA;
            this.status = 'done';
        } else if (winsB >= maxWins) {
            this.winner = this.playerB;
            this.status = 'done';
        } else {
            this.status = 'playing';
        }
    };

    // Tournament bracket (single-elimination)
    function TournamentBracket(players, bestOf, adminId) {
        this.players = players.slice();
        this.seededPlayers = [];
        this.matches = [];
        this.rounds = [];
        this.resultsHistory = [];
        this.bestOf = bestOf || 3;
        this.started = false;
        this.adminId = adminId;
        this.champion = null;
        this.stats = {};
    }

    TournamentBracket.prototype.seedByELO = function() {
        this.seededPlayers = this.players.slice().sort(function(a, b) {
            return b.elo - a.elo;
        });
    };

    TournamentBracket.prototype.generateBracket = function() {
        if (!this.seededPlayers.length) this.seedByELO();
        let numPlayers = this.seededPlayers.length;
        let pow2 = 1;
        while (pow2 < numPlayers) pow2 *= 2;
        let paddedPlayers = this.seededPlayers.slice();
        while (paddedPlayers.length < pow2) {
            paddedPlayers.push(new TournamentPlayer('bye-' + paddedPlayers.length, 'Bye', 0));
        }
        this.rounds = [];
        let roundPlayers = paddedPlayers.slice();
        let roundNum = 1;
        while (roundPlayers.length > 1) {
            let matches = [];
            for (let i = 0; i < roundPlayers.length; i += 2) {
                let m = new TournamentMatch(roundNum, roundPlayers[i], roundPlayers[i+1], this.bestOf, i/2);
                matches.push(m);
            }
            this.rounds.push(matches);
            // Get winners for next round, fill with null for now
            roundPlayers = new Array(matches.length);
            // Will be filled after byes/winners advance
            roundNum++;
        }
        this.matches = [].concat.apply([], this.rounds);
        this.started = true;
        // After creating bracket, assign byes to auto-advance
        this._advanceByes();
    };

    // Internal: auto-advance 'Bye' matches on bracket generation
    TournamentBracket.prototype._advanceByes = function() {
        // For each round except last
        for (let r = 0; r < this.rounds.length; r++) {
            for (let m = 0; m < this.rounds[r].length; m++) {
                let match = this.rounds[r][m];
                if (match.playerA && match.playerA.name === 'Bye' && match.playerB && match.playerB.name === 'Bye') {
                    // This match is a double-bye, do nothing
                    continue;
                }
                if (match.playerA && match.playerA.name === 'Bye') {
                    match.winner = match.playerB;
                    match.status = 'done';
                } else if (match.playerB && match.playerB.name === 'Bye') {
                    match.winner = match.playerA;
                    match.status = 'done';
                }
            }
        }
        // Link the winners to next round if possible
        this.advanceBracket();
    };

    TournamentBracket.prototype.advanceBracket = function() {
        // Advance winners to next round
        // Each round except the last
        for (let r = 0; r < this.rounds.length - 1; r++) {
            for (let m = 0; m < this.rounds[r].length; m++) {
                let match = this.rounds[r][m];
                if (match.status === 'done' && match.winner) {
                    let nextIdx = Math.floor(m / 2);
                    let nextMatch = this.rounds[r + 1][nextIdx];
                    if (!nextMatch) continue;
                    if (m % 2 === 0) {
                        nextMatch.playerA = match.winner;
                    } else {
                        nextMatch.playerB = match.winner;
                    }
                }
            }
        }
        // Find champion
        let finals = this.rounds[this.rounds.length - 1];
        if (finals && finals.length && finals[0].status === 'done') {
            this.champion = finals[0].winner;
            this.saveStats();
        }
    };

    TournamentBracket.prototype.scheduleNextMatch = function() {
        // Find next unscheduled match
        for (let r = 0; r < this.rounds.length; r++) {
            for (let m = 0; m < this.rounds[r].length; m++) {
                let match = this.rounds[r][m];
                if (match.status === 'scheduled') {
                    return match;
                }
            }
        }
        return null;
    };

    TournamentBracket.prototype.saveStats = function() {
        // Track stats, champion, etc
        this.stats = {
            champion: this.champion,
            playedAt: new Date(),
            roundCount: this.rounds.length,
            totalGames: this.matches.length,
        };
        this.resultsHistory.push({
            champion: this.champion,
            playedAt: this.stats.playedAt,
            rounds: this.rounds.length,
        });
    };

    TournamentBracket.prototype.adminControls = function(action, data) {
        if (!this.adminId || data.userId !== this.adminId) return false;
        if (action === 'setBestOf') this.bestOf = data.value;
        if (action === 'reset') {
            this.rounds = [];
            this.matches = [];
            this.champion = null;
            this.started = false;
        }
        return true;
    };

    TournamentBracket.prototype.getBracketTree = function() {
        // Output tree structure for visualization
        let tree = [];
        for (let r = 0; r < this.rounds.length; r++) {
            let round = [];
            for (let m = 0; m < this.rounds[r].length; m++) {
                let match = this.rounds[r][m];
                round.push({
                    playerA: match.playerA ? match.playerA.name : '-',
                    playerB: match.playerB ? match.playerB.name : '-',
                    status: match.status,
                    winner: match.winner ? match.winner.name : '',
                    replayLinks: match.replayLinks.slice(),
                    round: match.round,
                    idx: match.idx
                });
            }
            tree.push(round);
        }
        return tree;
    };

    // Bracket visualization
    TournamentBracket.prototype.renderBracket = function(containerId) {
        if (typeof document === 'undefined') return;
        let container = document.getElementById(containerId);
        if (!container) {
            container = document.createElement('div');
            container.id = containerId;
            container.className = 'tournament-panel';
            document.body.appendChild(container);
        }
        let tree = this.getBracketTree();
        let html = '<h3>Tournament Bracket</h3>';
        html += '<div class="bracket-tree">';
        for (let r = 0; r < tree.length; r++) {
            html += '<div class="round round-' + (r+1) + '"><div class="round-title">Round ' + (r+1) + '</div>';
            for (let m = 0; m < tree[r].length; m++) {
                let match = tree[r][m];
                let statusClass = match.status === 'done' ? 'match-done' : (match.status === 'playing' ? 'match-playing' : 'match-scheduled');
                html += '<div class="match ' + statusClass + '">';
                html += '<span class="player player-a">' + match.playerA + '</span>';
                html += ' <span class="versus">vs</span> ';
                html += '<span class="player player-b">' + match.playerB + '</span>';
                if (match.winner) {
                    html += '<span class="winner"> Winner: ' + match.winner + '</span>';
                }
                if (match.replayLinks.length) {
                    html += '<div class="replays">';
                    for (let i=0;i<match.replayLinks.length;i++) {
                        html += '<a href="' + match.replayLinks[i] + '" target="_blank">Replay ' + (i+1) + '</a> ';
                    }
                    html += '</div>';
                }
                html += '</div>';
            }
            html += '</div>';
        }
        html += '</div>';
        if (this.champion) {
            html += '<div class="champion-celebration">Champion: <span>' + this.champion.name + '</span> \ud83c\udfc6</div>';
        }
        container.innerHTML = html;
    };

    TournamentBracket.prototype.renderStats = function(containerId) {
        if (typeof document === 'undefined') return;
        let container = document.getElementById(containerId);
        if (!container) {
            container = document.createElement('div');
            container.id = containerId;
            container.className = 'tournament-stats';
            document.body.appendChild(container);
        }
        let html = '<h4>Tournament Stats</h4>';
        html += '<div>Rounds: ' + this.stats.roundCount + '</div>';
        html += '<div>Total Matches: ' + this.stats.totalGames + '</div>';
        if (this.champion) html += '<div>Champion: ' + this.champion.name + '</div>';
        container.innerHTML = html;
    };

    TournamentBracket.prototype.renderResultsHistory = function(containerId) {
        if (typeof document === 'undefined') return;
        let container = document.getElementById(containerId);
        if (!container) {
            container = document.createElement('div');
            container.id = containerId;
            container.className = 'tournament-history';
            document.body.appendChild(container);
        }
        let html = '<h4>Past Tournaments</h4>';
        for (let i = 0; i < this.resultsHistory.length; i++) {
            let h = this.resultsHistory[i];
            html += '<div class="history-item">Champion: <span>' + (h.champion ? h.champion.name : 'None') + '</span> - Date: ' + (h.playedAt && typeof h.playedAt.toLocaleString === 'function' ? h.playedAt.toLocaleString() : h.playedAt) + '</div>';
        }
        container.innerHTML = html;
    };

    // Notifications (simple browser alerts)
    TournamentBracket.prototype.notify = function(message) {
        if (typeof window !== 'undefined' && window.Notification && Notification.permission === 'granted') {
            new Notification(message);
        } else if (typeof document !== 'undefined') {
            alert(message);
        }
    };

    // API for main.js and UI controls
    return {
        TournamentPlayer: TournamentPlayer,
        TournamentMatch: TournamentMatch,
        TournamentBracket: TournamentBracket
    };

}));
