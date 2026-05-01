// tournament.js
(function(global){

// Player Seeded Tournament Bracket System
function Tournament(options) {
    this.id = 'tourn_' + Date.now() + '_' + Math.floor(Math.random()*100000);
    this.players = options.players || [];
    this.type = 'single-elimination';
    this.size = options.size || 8; // 8, 16, 32
    this.matchFormat = options.matchFormat || 3; // Best of 3 or 5
    this.seeding = options.seeding || 'elo'; // 'random' or 'elo'
    this.rounds = [];
    this.status = 'pending'; // 'pending', 'active', 'finished'
    this.champion = null;
    this.admin = options.admin || null;
    this.notifications = [];
    this.history = [];
    this.stats = {
        totalMatches: 0,
        totalGames: 0,
        champion: null,
        runnerUp: null,
        winStreak: {},
        matches: []
    };
    this.generateBracket();
}
Tournament.prototype.generateBracket = function() {
    // Seed players by ELO (descending)
    var players = this.players.slice();
    if (this.seeding === 'elo') {
        players.sort(function(a, b) { return b.rating - a.rating; });
    } else {
        // Random seeding
        for (var i=players.length-1; i>0; i--) {
            var j = Math.floor(Math.random()*(i+1));
            var tmp = players[i];
            players[i] = players[j];
            players[j] = tmp;
        }
    }
    // Expansion to bracket size
    while(players.length < this.size) {
        players.push({id:'bye_'+players.length, name:'BYE', rating:0, isBye:true});
    }
    // Calculate rounds
    var numRounds = Math.ceil(Math.log2(this.size));
    this.rounds = [];
    // First round: matchups
    var matches = [];
    for (var i=0; i<this.size; i+=2) {
        matches.push({
            id: this.id+'_r0_'+(i/2),
            round: 0,
            players: [players[i], players[i+1]],
            result: null,
            games: [],
            status: 'scheduled',
            scheduledAt: null,
            replayLinks: [],
            winner: null,
            format: this.matchFormat
        });
    }
    this.rounds.push(matches);
    // Later rounds: empty placeholders
    for (var r=1; r<numRounds; r++) {
        var prevMatches = this.rounds[r-1].length;
        var currMatches = Math.floor(prevMatches/2);
        var roundMatches = [];
        for(var m=0; m<currMatches; m++) {
            roundMatches.push({
                id: this.id+'_r'+r+'_'+m,
                round: r,
                players: [null, null],
                result: null,
                games: [],
                status: 'scheduled',
                scheduledAt: null,
                replayLinks: [],
                winner: null,
                format: this.matchFormat
            });
        }
        this.rounds.push(roundMatches);
    }
    this.status = 'active';
    this.stats.totalMatches = matches.length * numRounds;
};
Tournament.prototype.scheduleMatch = function(roundIdx, matchIdx, datetime) {
    var match = this.rounds[roundIdx][matchIdx];
    match.scheduledAt = datetime || Date.now();
    match.status = 'scheduled';
    this.notifications.push({type:'match-scheduled',match:match});
};
Tournament.prototype.recordGameResult = function(roundIdx, matchIdx, gameResult) {
    var match = this.rounds[roundIdx][matchIdx];
    match.games.push(gameResult);
    this.stats.totalGames++;
    // Track replay link
    if(gameResult.replayUrl) {
        match.replayLinks.push(gameResult.replayUrl);
    }
    // Calculate winner (best of X)
    var winCounts = {};
    for(var g=0;g<match.games.length;g++) {
        var w = match.games[g].winner;
        if(!winCounts[w])winCounts[w]=0;
        winCounts[w]++;
    }
    var required = Math.ceil(match.format / 2);
    for(var p in winCounts) {
        if(winCounts[p] >= required) {
            // Winner found
            match.winner = p;
            match.status = 'finished';
            match.result = {type:'win', winner:p, score:winCounts};
            this.stats.matches.push(match);
            this.advanceBracket(roundIdx, matchIdx, p);
            break;
        }
    }
};
Tournament.prototype.advanceBracket = function(roundIdx, matchIdx, winnerId) {
    var currRound = this.rounds[roundIdx];
    var nextRoundIdx = roundIdx+1;
    if(nextRoundIdx >= this.rounds.length) {
        // Tournament finished
        this.status = 'finished';
        this.champion = winnerId;
        this.stats.champion = winnerId;
        // Determine runner-up
        var finalMatch = currRound[0];
        if(finalMatch && finalMatch.players) {
            var loser = null;
            if(finalMatch.players[0] && finalMatch.players[0].id && finalMatch.players[0].id !== winnerId) {
                loser = finalMatch.players[0].id;
            } else if(finalMatch.players[1] && finalMatch.players[1].id && finalMatch.players[1].id !== winnerId) {
                loser = finalMatch.players[1].id;
            }
            this.stats.runnerUp = loser;
        }
        this.notifications.push({type:'champion',player:winnerId});
        this.history.push({tournamentId:this.id, champion:winnerId, date:Date.now(), matches:this.stats.matches});
        return;
    }
    // Place winner in next round
    var nextMatchIdx = Math.floor(matchIdx/2);
    var nextMatch = this.rounds[nextRoundIdx][nextMatchIdx];
    if (!nextMatch) return;
    // Select the correct slot: 0 if even, 1 if odd
    var slot = matchIdx % 2;
    // Fill with player object (not just ID) if possible
    var winnerObj = null;
    // Search for winner player object
    for(var i=0;i<this.players.length;i++){
        if(this.players[i].id === winnerId){ winnerObj = this.players[i]; break; }
    }
    // If player not found, use ID
    if(!winnerObj) winnerObj = winnerId;
    nextMatch.players[slot]=winnerObj;
    // Notify
    this.notifications.push({type:'match-advanced',match:nextMatch,winner:winnerId});
};
Tournament.prototype.visualizeBracket = function(containerId) {
    // Tree visualization as HTML (for single-elimination only)
    var container = null;
    if(typeof document!=='undefined' && document && document.getElementById) {
        container = document.getElementById(containerId);
        if(!container) {
            container = document.createElement('div');
            container.id = containerId;
            container.className = 'tournament-bracket-panel';
            document.body.appendChild(container);
        }
    }
    var html = '<h3>Tournament Bracket</h3>';
    html += '<div class="bracket-tree">';
    for(var r=0; r<this.rounds.length; r++) {
        html += '<div class="bracket-round">';
        html += '<div class="round-title">Round '+(r+1)+(r===this.rounds.length-1?' (Final)':'')+'</div>';
        for(var m=0; m<this.rounds[r].length; m++) {
            var match = this.rounds[r][m];
            var p1 = match.players[0];
            var p2 = match.players[1];
            var winner = match.winner;
            html += '<div class="bracket-match">';
            html += '<div class="bracket-player">'+(p1 ? (p1.name||p1) : '?')+'</div>';
            html += '<div class="bracket-vs">vs</div>';
            html += '<div class="bracket-player">'+(p2 ? (p2.name||p2) : '?')+'</div>';
            if(match.result) {
                html += '<div class="bracket-result">Winner: '+winner+'</div>';
            }
            if(match.replayLinks && match.replayLinks.length) {
                for(var k=0;k<match.replayLinks.length;k++) {
                    html += '<div class="bracket-replay"><a href="'+match.replayLinks[k]+'" target="_blank">Replay '+(k+1)+'</a></div>';
                }
            }
            html += '</div>';
        }
        html += '</div>';
    }
    if(this.champion) {
        html += '<div class="champion-celebration">Champion: '+this.champion+' 🎉</div>';
    }
    html += '</div>';
    // Statistics panel
    html += '<div class="tournament-stats">';
    html += '<h4>Tournament Stats</h4>';
    html += '<div>Total Matches: '+this.stats.totalMatches+'</div>';
    html += '<div>Total Games: '+this.stats.totalGames+'</div>';
    if(this.stats.champion) html += '<div>Champion: '+this.stats.champion+'</div>';
    if(this.stats.runnerUp) html += '<div>Runner-up: '+this.stats.runnerUp+'</div>';
    html += '</div>';
    if(container && typeof container.innerHTML !== 'undefined') {
        container.innerHTML = html;
    }
};
Tournament.prototype.adminPanel = function(containerId) {
    var container = null;
    if(typeof document!=='undefined' && document && document.getElementById) {
        container = document.getElementById(containerId);
        if(!container) {
            container = document.createElement('div');
            container.id = containerId;
            container.className = 'tournament-admin-panel';
            document.body.appendChild(container);
        }
    }
    var html = '<h3>Admin Controls</h3>';
    html += '<button id="tourn-start-btn">Start Tournament</button> ';
    html += '<button id="tourn-reset-btn">Reset Tournament</button>';
    html += '<div id="tourn-action-msg"></div>';
    if(container && typeof container.innerHTML !== 'undefined') {
        container.innerHTML = html;
    }
    if(typeof document!=='undefined' && document && document.getElementById) {
        var startBtn = document.getElementById('tourn-start-btn');
        var resetBtn = document.getElementById('tourn-reset-btn');
        var msgBox = document.getElementById('tourn-action-msg');
        if(startBtn) {
            startBtn.onclick = ()=>{
                this.status='active';
                if(msgBox) msgBox.innerText='Tournament started!';
            };
        }
        if(resetBtn) {
            resetBtn.onclick = ()=>{
                this.status='pending';
                this.generateBracket();
                if(msgBox) msgBox.innerText='Tournament reset.';
                this.visualizeBracket('tournament-bracket-panel');
            };
        }
    }
};
Tournament.prototype.getResultsHistory = function() {
    return this.history.slice();
};

// Bracket utilities
Tournament.createWithELOSeeding = function(players, size, matchFormat) {
    return new Tournament({players:players, size:size, matchFormat:matchFormat, seeding:'elo'});
};
Tournament.renderBracketTo = function(tourn, containerId) {
    tourn.visualizeBracket(containerId);
};
Tournament.renderAdminPanelTo = function(tourn, containerId) {
    tourn.adminPanel(containerId);
};
Tournament.getResultsHistory = function(tourn) {
    return tourn.getResultsHistory();
};

// Attach to global
if(typeof global !== 'undefined') global.Tournament = Tournament;
else if(typeof window !== 'undefined') window.Tournament = Tournament;
else if(typeof globalThis !== 'undefined') globalThis.Tournament = Tournament;

})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : globalThis));
