// tournament.js
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TournamentSystem = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {

// Tournament Bracket Types
const BRACKET_SIZES = [8, 16, 32];

function Tournament(options) {
    // options: { size, players, matchType, adminId }
    this.size = options.size || 8;
    this.players = options.players || [];
    this.matchType = options.matchType || 'bo3'; // 'bo3' or 'bo5'
    this.adminId = options.adminId || null;
    this.matches = [];
    this.rounds = [];
    this.bracket = [];
    this.history = [];
    this.state = 'idle'; // idle, ongoing, finished
    this.champion = null;
    this.stats = { played: 0, won: {}, lost: {}, replays: {} };
    this.matchResults = {};
    this.seedPlayers();
    this.generateBracket();
}
Tournament.prototype.seedPlayers = function() {
    // Sort players by ELO (highest first)
    this.players = this.players.slice();
    this.players.sort(function(a, b) {
        return b.rating - a.rating;
    });
};
// Utility to generate standard tournament seed order
Tournament.prototype.getSeedOrder = function(size) {
    // For N players, returns array of indices in bracket order
    // For 8: [0,7,3,4,2,5,1,6]
    // For 16, etc: recursive construction
    // Standard: top vs bottom, 2nd vs 2nd-to-last, ...
    function recursive(n) {
        if (n === 2) return [0,1];
        let prev = recursive(n/2);
        let res = [];
        for (let i=0;i<prev.length;i++) res.push(prev[i]);
        for (let i=0;i<prev.length;i++) res.push(n-1-prev[i]);
        return res;
    }
    return recursive(size);
};
Tournament.prototype.generateBracket = function() {
    // Single elimination, seeded
    const roundCount = Math.log2(this.size);
    this.bracket = [];
    // First round seeds
    let seeds = this.players.slice(0, this.size);
    if (seeds.length < this.size) {
        // Fill with byes
        while (seeds.length < this.size) {
            seeds.push({id: 'bye'+seeds.length, name: 'Bye', rating: 0, isBye: true});
        }
    }
    // Generate seeds in bracket order
    let seedOrder = this.getSeedOrder(this.size);
    let bracketSeeds = seedOrder.map(function(idx) { return seeds[idx]; });
    // Pair
    let pairs = [];
    for (let i = 0; i < this.size; i += 2) {
        pairs.push([bracketSeeds[i], bracketSeeds[i+1]]);
    }
    this.rounds = [];
    this.rounds.push(pairs);
    // Subsequent rounds: empty matches with placeholder slots
    for (let r = 1; r < roundCount; r++) {
        let prev = this.size / Math.pow(2, r);
        let nextRound = [];
        for (let i = 0; i < prev / 2; i++) {
            nextRound.push([null, null]);
        }
        this.rounds.push(nextRound);
    }
    // Results tracking
    this.matchResults = {};
};
Tournament.prototype.scheduleMatch = function(roundIdx, matchIdx) {
    // Notify both players for UI, virtual scheduling
    let match = this.rounds[roundIdx][matchIdx];
    // Notification stub
    if (typeof document !== 'undefined') {
        let noti = document.getElementById('tournament-notification-box');
        if (noti) {
            noti.innerHTML = 'Match scheduled: ' + match[0].name + ' vs ' + match[1].name + ' (Round ' + (roundIdx+1) + ')';
            noti.style.display = 'block';
            setTimeout(function() { noti.style.display = 'none'; }, 3200);
        }
    }
};
Tournament.prototype.playMatch = function(roundIdx, matchIdx, replayLink) {
    // Simulate auto-play
    let match = this.rounds[roundIdx][matchIdx];
    // Only proceed if valid players
    let pA = match[0], pB = match[1];
    if (!pA || !pB) return;
    if (pA.isBye) {
        this.advancePlayer(roundIdx, matchIdx, pB);
        this.stats.played++;
        this.matchResults['r'+roundIdx+'m'+matchIdx] = { winner: pB, loser: pA, replay: null, result: 'bye' };
        this.history.push({round: roundIdx, match: matchIdx, winner: pB, loser: pA, replay:null, result:'bye'});
        this.updateStats(pB, pA);
        return;
    }
    if (pB.isBye) {
        this.advancePlayer(roundIdx, matchIdx, pA);
        this.stats.played++;
        this.matchResults['r'+roundIdx+'m'+matchIdx] = { winner: pA, loser: pB, replay: null, result: 'bye' };
        this.history.push({round: roundIdx, match: matchIdx, winner: pA, loser: pB, replay:null, result:'bye'});
        this.updateStats(pA, pB);
        return;
    }
    // Simulate match result by rating + random
    var boN = this.matchType === 'bo5' ? 5 : 3;
    var scoreA = 0, scoreB = 0;
    for (var i=0;i<boN;i++) {
        var roll = Math.random() + (pA.rating/(pA.rating+pB.rating));
        if (roll > 0.5) scoreA++;
        else scoreB++;
        if (scoreA > Math.floor(boN/2) || scoreB > Math.floor(boN/2)) break;
    }
    var winner = scoreA > scoreB ? pA : pB;
    var loser = scoreA > scoreB ? pB : pA;
    this.advancePlayer(roundIdx, matchIdx, winner);
    this.stats.played++;
    var res = { winner: winner, loser: loser, replay: replayLink||null, score: scoreA > scoreB ? (scoreA + '-' + scoreB) : (scoreB + '-' + scoreA) };
    this.matchResults['r'+roundIdx+'m'+matchIdx] = res;
    this.history.push({round: roundIdx, match: matchIdx, winner: winner, loser: loser, replay:replayLink||null, score: res.score, result:'play'});
    this.updateStats(winner, loser, replayLink);
};
Tournament.prototype.advancePlayer = function(roundIdx, matchIdx, winner) {
    // Place winner into next round slot
    var roundCount = this.rounds.length;
    if (roundIdx + 1 < roundCount) {
        var nextMatchIdx = Math.floor(matchIdx / 2);
        var nextMatchSlot = matchIdx % 2;
        this.rounds[roundIdx+1][nextMatchIdx][nextMatchSlot] = winner;
    } else {
        // Winner is champion
        this.champion = winner;
        this.state = 'finished';
    }
};
Tournament.prototype.updateStats = function(winner, loser, replayLink) {
    this.stats.won[winner.id] = (this.stats.won[winner.id] || 0) + 1;
    this.stats.lost[loser.id] = (this.stats.lost[loser.id] || 0) + 1;
    if (replayLink) this.stats.replays[winner.id] = replayLink;
};
Tournament.prototype.autoAdvance = function() {
    // Play all unfinished matches in order
    for (var r = 0; r < this.rounds.length; r++) {
        for (var m = 0; m < this.rounds[r].length; m++) {
            var match = this.rounds[r][m];
            // Only play if not finished
            if (!this.matchResults['r'+r+'m'+m] && match[0] && match[1]) {
                this.scheduleMatch(r, m);
                this.playMatch(r, m);
            }
        }
    }
    // Champion celebration
    if (this.state === 'finished' && typeof document !== 'undefined') {
        var champBox = document.getElementById('tournament-champion-box');
        if (champBox) {
            champBox.innerHTML = 'Champion: <span class="champion-name">'+this.champion.name+'</span> <span class="champion-trophy">🏆</span>';
            champBox.style.display = 'block';
            champBox.classList.add('celebrate');
        }
    }
};
Tournament.prototype.renderBracket = function(parentElemId) {
    // Render bracket tree
    if (typeof document === 'undefined') return;
    var parentElem = document.getElementById(parentElemId);
    if (!parentElem) {
        parentElem = document.createElement('div');
        parentElem.id = parentElemId;
        parentElem.className = 'tournament-bracket-panel';
        document.body.appendChild(parentElem);
    }
    var html = '<h3>Tournament Bracket ('+this.size+' players)</h3>';
    html += '<div class="bracket-tree">';
    for (var r = 0; r < this.rounds.length; r++) {
        html += '<div class="bracket-round"><div class="round-title">Round '+(r+1)+'</div>';
        for (var m = 0; m < this.rounds[r].length; m++) {
            var match = this.rounds[r][m];
            var playerA = match[0] ? (match[0].name) : 'TBD';
            var playerB = match[1] ? (match[1].name) : 'TBD';
            var winner = this.matchResults['r'+r+'m'+m] ? this.matchResults['r'+r+'m'+m].winner.name : '';
            var replayLink = this.matchResults['r'+r+'m'+m] && this.matchResults['r'+r+'m'+m].replay ?
                '<a href="'+this.matchResults['r'+r+'m'+m].replay+'" target="_blank">Replay</a>' : '';
            html += '<div class="bracket-match">'+playerA+' vs '+playerB +
                (winner ? '<span class="winner-box"> Winner: '+winner+' </span>' : '') +
                (replayLink ? '<span class="replay-box"> | '+replayLink+'</span>' : '') + '</div>';
        }
        html += '</div>';
    }
    html += '</div>';
    // Tournament stats
    html += '<div class="tournament-stats">'+
        '<b>Matches Played:</b> '+this.stats.played+ '<br>'+
        '<b>Champion:</b> '+ (this.champion ? this.champion.name : 'TBD')+
        '</div>';
    // Champion celebration
    html += '<div id="tournament-champion-box" class="champion-box" style="display:none"></div>';
    // Admin controls
    if (this.isAdmin()) {
        html += '<div class="admin-controls">'+
            '<button id="admin-start-btn">Start Tournament</button>'+ 
            '<button id="admin-reset-btn">Reset Tournament</button>'+ 
            '</div>';
    }
    parentElem.innerHTML = html;
    // Admin control event bind
    if (this.isAdmin()) {
        var startBtn = document.getElementById('admin-start-btn');
        if (startBtn) startBtn.addEventListener('click', function() {
            startBtn.disabled = true;
            this.state = 'ongoing';
            this.autoAdvance();
            this.renderBracket(parentElemId);
        }.bind(this));
        var resetBtn = document.getElementById('admin-reset-btn');
        if (resetBtn) resetBtn.addEventListener('click', function() {
            resetBtn.disabled = true;
            this.state = 'idle';
            this.champion = null;
            this.matchResults = {};
            this.stats = { played: 0, won: {}, lost: {}, replays: {} };
            this.generateBracket();
            this.renderBracket(parentElemId);
        }.bind(this));
    }
};
Tournament.prototype.isAdmin = function() {
    // Simulate admin mode if player is creator
    // Note: avoid using 'player' unless defined globally, fallback for Node.js
    var globalPlayer = (typeof player !== 'undefined' ? player : null);
    if (globalPlayer && this.adminId && globalPlayer.id === this.adminId) return true;
    return false;
};
Tournament.prototype.getResultsHistory = function() {
    return this.history.slice();
};
Tournament.prototype.getChampion = function() {
    return this.champion;
};
return {
    Tournament: Tournament,
    BRACKET_SIZES: BRACKET_SIZES
};
}));
