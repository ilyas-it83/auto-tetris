// tournament.js
(function(global) {
// --- Tournament Data Structures ---
function Tournament(config) {
    this.id = 't_' + Date.now() + Math.floor(Math.random() * 100000);
    this.name = config && config.name ? config.name : 'Tetris Tournament';
    this.players = (config && config.players) ? config.players.slice() : [];
    this.adminId = (config && config.adminId) || null;
    this.status = 'pending'; // pending | running | finished
    this.type = (config && config.type) || 'single-elimination';
    this.size = (config && config.size) || 8; // 8, 16, 32
    this.bestOf = (config && config.bestOf === 5) ? 5 : 3; // 3 or 5
    this.rounds = [];
    this.seededPlayers = [];
    this.results = [];
    this.bracket = [];
    this.currentRound = 0;
    this.champion = null;
    this.stats = {
        totalMatches: 0,
        totalRounds: 0,
        playerStats: {}, // id: {wins, losses, games}
    };
    this.matchReplays = {};
    this.history = [];
    this.createTime = new Date().toISOString();
    this.finishTime = null;
}

Tournament.prototype.init = function() {
    this.players = this.players.slice(0, this.size);
    this.seededPlayers = this.seedPlayersByELO();
    this.bracket = this.generateBracket(this.seededPlayers);
    this.rounds = this.scheduleRounds(this.bracket);
    this.status = 'pending';
    this.currentRound = 0;
    this.results = [];
    this.stats = {
        totalMatches: this.rounds.reduce(function(sum, rnd) { return sum + rnd.length; }, 0),
        totalRounds: this.rounds.length,
        playerStats: {}
    };
    for (var i = 0; i < this.players.length; i++) {
        var p = this.players[i];
        this.stats.playerStats[p.id] = { wins: 0, losses: 0, games: 0 };
    }
    this.champion = null;
    this.history = [];
    this.matchReplays = {};
};

Tournament.prototype.seedPlayersByELO = function() {
    var sorted = this.players.slice().sort(function(a, b) {
        return b.rating - a.rating;
    });
    // For 8, 16, 32 only
    var size = this.size;
    var byes = size - sorted.length;
    while (sorted.length < size) {
        sorted.push({
            id: 'bye_' + sorted.length,
            name: 'BYE',
            rating: 0,
            isBye: true
        });
    }
    return sorted;
};

Tournament.prototype.generateBracket = function(seededPlayers) {
    // Standard bracket pairing (1 vs N, 2 vs N-1 ...)
    var size = seededPlayers.length;
    var matches = [];
    var pairs = [];
    for (var i = 0; i < size / 2; i++) {
        pairs.push([seededPlayers[i], seededPlayers[size - i - 1]]);
    }
    matches.push(pairs);
    // Further rounds are generated as players advance
    return matches;
};

Tournament.prototype.scheduleRounds = function(initialPairs) {
    // Each round is an array of matches = [{ id, p1, p2, games:[], winner:null, ... }]
    var rounds = [];
    var firstRound = [];
    for (var i = 0; i < initialPairs[0].length; i++) {
        var p1 = initialPairs[0][i][0];
        var p2 = initialPairs[0][i][1];
        firstRound.push({
            id: 'm_r0_' + i,
            round: 0,
            p1: p1,
            p2: p2,
            games: [],
            winner: null,
            scheduled: false,
            finished: false
        });
    }
    rounds.push(firstRound);
    // Later rounds will be generated dynamically as the tournament progresses
    return rounds;
};

Tournament.prototype.start = function() {
    this.status = 'running';
    this.scheduleMatchesForRound(0);
};

Tournament.prototype.scheduleMatchesForRound = function(roundIdx) {
    if (!this.rounds[roundIdx]) return;
    for (var i = 0; i < this.rounds[roundIdx].length; i++) {
        var match = this.rounds[roundIdx][i];
        match.scheduled = true;
        if (typeof TournamentNotify !== 'undefined' && TournamentNotify.notifyMatch) {
            TournamentNotify.notifyMatch(match, roundIdx + 1);
        }
    }
};

Tournament.prototype.recordMatchResult = function(matchId, winnerId, replayLink) {
    // Find the match and set winner
    for (var r = 0; r < this.rounds.length; r++) {
        for (var m = 0; m < this.rounds[r].length; m++) {
            var match = this.rounds[r][m];
            if (match.id === matchId) {
                match.winner = winnerId;
                match.finished = true;
                if (replayLink) this.matchReplays[match.id] = replayLink;
                var ps = this.stats.playerStats;
                if (ps[winnerId]) ps[winnerId].wins++;
                var loserId = (match.p1.id === winnerId) ? match.p2.id : match.p1.id;
                if (ps[loserId]) ps[loserId].losses++;
                if (ps[match.p1.id]) ps[match.p1.id].games++;
                if (ps[match.p2.id]) ps[match.p2.id].games++;
                this.history.push({
                    matchId: match.id,
                    p1: match.p1,
                    p2: match.p2,
                    winner: winnerId,
                    replay: replayLink || null
                });
            }
        }
    }
    this.advanceBracket();
};

Tournament.prototype.advanceBracket = function() {
    var curr = this.currentRound;
    // Guard against no current round
    if (!this.rounds[curr] || !this.rounds[curr].length) return;
    // If all matches in current round finished -> create next round
    var allDone = true;
    for (var i = 0; i < this.rounds[curr].length; i++) {
        if (!this.rounds[curr][i].finished) {
            allDone = false;
            break;
        }
    }
    if (!allDone) return;
    // Gather next round participants
    var nextRound = [];
    for (var i = 0; i < this.rounds[curr].length; i += 2) {
        var winner1 = this.rounds[curr][i].winner;
        var winner2 = (i + 1 < this.rounds[curr].length) ? this.rounds[curr][i + 1].winner : null;
        var p1 = this.getPlayerById(winner1);
        var p2 = winner2 ? this.getPlayerById(winner2) : { id: 'bye_auto', name: 'BYE', rating: 0, isBye: true };
        if (p1 && p2) {
            nextRound.push({
                id: 'm_r' + (curr + 1) + '_' + (i / 2),
                round: curr + 1,
                p1: p1,
                p2: p2,
                games: [],
                winner: null,
                scheduled: false,
                finished: false
            });
        }
    }
    if (nextRound.length > 0 && nextRound.length > 1) {
        this.rounds.push(nextRound);
        this.currentRound++;
        this.scheduleMatchesForRound(this.currentRound);
    } else if (nextRound.length === 1) {
        // Final round
        this.rounds.push(nextRound);
        this.currentRound++;
        this.scheduleMatchesForRound(this.currentRound);
    } else {
        // Tournament finished
        var champMatch = this.rounds[curr][0];
        var champId = champMatch.winner;
        this.champion = champId;
        this.status = 'finished';
        this.finishTime = new Date().toISOString();
        if (typeof TournamentNotify !== 'undefined' && TournamentNotify.celebrateChampion) {
            TournamentNotify.celebrateChampion(this.getPlayerById(champId));
        }
    }
};

Tournament.prototype.getPlayerById = function(id) {
    // Support BYE as fallback
    var found = this.players.find(function(p) { return p.id === id; });
    if (!found && id && typeof id === 'string' && id.indexOf('bye') === 0) {
        return { id: id, name: 'BYE', rating: 0, isBye: true };
    }
    return found;
};

Tournament.prototype.getBracketTree = function() {
    // Returns a structure usable by bracket renderer
    // [{round: 0, matches: [...]}, ...]
    var tree = [];
    for (var r = 0; r < this.rounds.length; r++) {
        tree.push({
            round: r,
            matches: this.rounds[r].map(function(match) {
                return {
                    id: match.id,
                    p1: match.p1,
                    p2: match.p2,
                    winner: match.winner,
                    scheduled: match.scheduled,
                    finished: match.finished,
                    replay: (typeof global !== 'undefined' && global.tournament && global.tournament.matchReplays && global.tournament.matchReplays[match.id]) ? global.tournament.matchReplays[match.id] : null
                };
            })
        });
    }
    return tree;
};

// --- Visual Notification ---
var TournamentNotify = {
    notifyMatch: function(match, roundNum) {
        if (typeof document !== 'undefined') {
            var notif = document.getElementById('tournament-notif');
            if (!notif) {
                notif = document.createElement('div');
                notif.id = 'tournament-notif';
                notif.className = 'tournament-notif';
                document.body.appendChild(notif);
            }
            notif.style.display = 'block';
            var p1 = match.p1.name;
            var p2 = match.p2.name;
            var msg = '<strong>Tournament Round ' + roundNum + ':</strong> ' + p1 + ' vs ' + p2;
            notif.innerHTML = '<div style="background:#171;width:100%;padding:10px;border-radius:8px;font-size:1.25em;text-align:center">' + msg + '</div>';
            setTimeout(function() { notif.style.display = 'none'; }, 3500);
        }
    },
    celebrateChampion: function(championPlayer) {
        if (typeof document !== 'undefined') {
            var champ = document.getElementById('champion-effect');
            if (!champ) {
                champ = document.createElement('div');
                champ.id = 'champion-effect';
                champ.className = 'champion-effect';
                champ.style.position = 'fixed';
                champ.style.left = '50%';
                champ.style.top = '25%';
                champ.style.transform = 'translate(-50%, -50%)';
                champ.style.zIndex = 9999;
                champ.style.fontSize = '3em';
                champ.style.padding = '24px 40px';
                champ.style.borderRadius = '18px';
                champ.style.background = 'linear-gradient(45deg,#ffd700,#ff8c00)';
                champ.style.color = '#110';
                champ.style.textShadow = '2px 2px 16px #fff, 0 0 16px #000';
                champ.style.border = '4px solid #fff';
                document.body.appendChild(champ);
            }
            champ.innerHTML = '\ud83c\udfc6<br>Champion: <span style="font-weight:bold;">' + championPlayer.name + '</span>!';
            champ.style.display = 'block';
            setTimeout(function() { champ.style.display = 'none'; }, 6000);
        }
    }
};

// --- Bracket Renderer ---
function renderTournamentBracket(tournament) {
    if (typeof document === 'undefined') return;
    var bracketPanel = document.getElementById('tournament-bracket-panel');
    if (!bracketPanel) {
        bracketPanel = document.createElement('div');
        bracketPanel.id = 'tournament-bracket-panel';
        bracketPanel.className = 'tournament-bracket-panel';
        document.body.appendChild(bracketPanel);
    }
    // Clear
    bracketPanel.innerHTML = '';
    var bracketTree = tournament.getBracketTree();
    var html = '<h3>\ud83c\udfc6 Tournament Bracket</h3><div class="bracket-tree">';
    for (var r = 0; r < bracketTree.length; r++) {
        var round = bracketTree[r];
        html += '<div class="bracket-round"><div class="bracket-round-title">Round ' + (r + 1) + '</div>';
        for (var m = 0; m < round.matches.length; m++) {
            var match = round.matches[m];
            var replayHtml = '';
            if (match.replay) {
                replayHtml = '<a class="replay-link" href="' + match.replay + '" target="_blank">Replay</a>';
            }
            html += '<div class="bracket-match ' + (match.finished ? 'finished' : '') + '">\n                <span class="player">' + (match.p1.name || 'BYE') + '</span> vs <span class="player">' + (match.p2.name || 'BYE') + '</span>\n                ' + (match.finished && match.winner ? '<span class="winner">&#x1F451; ' + tournament.getPlayerById(match.winner).name + '</span>' : '') + '\n                ' + replayHtml + '\n            </div>';
        }
        html += '</div>';
    }
    html += '</div>';
    // Stats
    html += '<div class="tournament-stats"><h4>Statistics</h4><ul>';
    html += '<li>Total Matches: ' + tournament.stats.totalMatches + '</li>';
    html += '<li>Total Rounds: ' + tournament.stats.totalRounds + '</li>';
    if (tournament.status === 'finished' && tournament.champion) {
        html += '<li>Champion: <strong>' + tournament.getPlayerById(tournament.champion).name + '</strong></li>';
    }
    html += '</ul></div>';
    // Results history
    if (tournament.history.length > 0) {
        html += '<div class="tournament-history"><h4>Results History</h4><ol>';
        for (var i = 0; i < tournament.history.length; i++) {
            var h = tournament.history[i];
            html += '<li>' + h.p1.name + ' vs ' + h.p2.name + ' &rarr; ' +
                (h.winner ? '<strong>' + tournament.getPlayerById(h.winner).name + '</strong>' : 'N/A') +
                (h.replay ? ' <a class="replay-link" href="' + h.replay + '" target="_blank">Replay</a>' : '')+
                '</li>';
        }
        html += '</ol></div>';
    }
    bracketPanel.innerHTML = html;
};

// --- Admin Controls ---
function renderTournamentAdmin(tournament, containerId) {
    if (typeof document === 'undefined') return;
    var adminDiv = document.getElementById('tournament-admin-panel');
    if (!adminDiv) {
        adminDiv = document.createElement('div');
        adminDiv.id = 'tournament-admin-panel';
        adminDiv.className = 'tournament-admin-panel';
        document.body.appendChild(adminDiv);
    }
    var html = '<h3>Admin Controls</h3>';
    if (tournament.status === 'pending') {
        html += "<button id='start-tournament-btn'>Start Tournament</button>\n";
    }
    if (tournament.status === 'running') {
        html += "<button id='force-next-round-btn'>Force Next Round</button>\n";
    }
    if (tournament.status !== 'pending') {
        html += "<button id='show-bracket-btn'>Show Bracket</button>\n";
    }
    html += '<br><small>ID: ' + tournament.id + ', Mode: ' + (tournament.bestOf === 5 ? 'Bo5' : 'Bo3') + '</small>';
    adminDiv.innerHTML = html;
    // Bind events
    setTimeout(function() {
        var startBtn = document.getElementById('start-tournament-btn');
        if (startBtn) {
            startBtn.onclick = function() {
                tournament.start();
                renderTournamentBracket(tournament);
                renderTournamentAdmin(tournament);
            };
        }
        var showBracketBtn = document.getElementById('show-bracket-btn');
        if (showBracketBtn) {
            showBracketBtn.onclick = function() {
                renderTournamentBracket(tournament);
            };
        }
        var forceBtn = document.getElementById('force-next-round-btn');
        if (forceBtn) {
            forceBtn.onclick = function() {
                tournament.advanceBracket();
                renderTournamentBracket(tournament);
            };
        }
    }, 0);
}

if (typeof window !== 'undefined') {
    window.Tournament = Tournament;
    window.renderTournamentBracket = renderTournamentBracket;
    window.renderTournamentAdmin = renderTournamentAdmin;
} else if (typeof module !== 'undefined' && module.exports) {
    module.exports = Tournament;
}
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
