// tournament.js
(function(root, factory) {
    // Universal module definition: browser, Node, AMD
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Tournament = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function() {

    // Utility: Shuffle array (Fisher–Yates)
    function shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
            let j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    // Utility: Calculate ELO seed order
    function sortByElo(players) {
        return players.slice().sort(function(a, b) {
            return b.rating - a.rating;
        });
    }

    // Tournament class
    function Tournament(options) {
        options = options || {};
        this.players = options.players ? options.players.slice() : [];
        this.size = options.size || (this.players.length < 8 ? 8 : this.players.length);
        this.type = options.type || 'single'; // only single-elimination supported
        this.bestOf = options.bestOf || 3;
        this.matches = [];
        this.round = 1;
        this.status = 'pending'; // 'pending', 'active', 'completed'
        this.bracket = [];
        this.resultsHistory = [];
        this.champion = null;
        this.stats = {};
        this.adminMode = false; // for controls
        this.matchNotifications = [];
        this.init();
    }

    Tournament.prototype.init = function() {
        // Seed order for bracket
        this.players = sortByElo(this.players);
        // Pad with byes if needed
        let nextPower = [8,16,32].find(function(n) { return n >= this.players.length; }.bind(this));
        this.size = nextPower;
        while (this.players.length < this.size) {
            // Add dummy 'BYE' entries
            this.players.push({id: 'bye'+this.players.length, name: 'BYE', rating: 0, gamesPlayed: 0});
        }
        this.generateBracket();
        this.stats = { matchesPlayed: 0, totalPlayers: this.size };
    }

    Tournament.prototype.generateBracket = function() {
        // Bracket is a tree: array of rounds, each round = array of matches
        this.bracket = [];
        let initial = [];
        let players = this.players.slice();
        // Seeding: highest vs lowest, etc
        let order = [];
        let split = Math.floor(players.length / 2);
        for (let i = 0; i < split; i++) {
            order.push([players[i], players[players.length - 1 - i]]);
        }
        initial = order;
        this.bracket.push(initial);
        // Generate future rounds (empty matches)
        let currentRound = initial.length;
        while (currentRound > 1) {
            let nextRound = [];
            for(let i = 0; i < currentRound / 2; i++) {
                nextRound.push([null, null]); // placeholder
            }
            this.bracket.push(nextRound);
            currentRound = nextRound.length;
        }
    }

    Tournament.prototype.start = function() {
        this.status = 'active';
        this.round = 1;
        this.scheduleMatches();
    }

    Tournament.prototype.scheduleMatches = function() {
        // Schedule matches in bracket[round-1], notify (simulate notification)
        let roundMatches = this.bracket[this.round-1];
        this.matchNotifications = [];
        for (let i = 0; i < roundMatches.length; i++) {
            let match = roundMatches[i];
            if (match[0] && match[0].name === 'BYE' && match[1] && match[1].name !== 'BYE') {
                this.recordWin(match[1], match[0], i);
                this.matchNotifications.push({round:this.round, match:i, winner:match[1], bye:true});
            } else if (match[0] && match[0].name !== 'BYE' && match[1] && match[1].name === 'BYE') {
                this.recordWin(match[0], match[1], i);
                this.matchNotifications.push({round:this.round, match:i, winner:match[0], bye:true});
            } else if (match[0] && match[0].name === 'BYE' && match[1] && match[1].name === 'BYE') {
                // Both BYE, skip
                this.matchNotifications.push({round:this.round, match:i, winner:null, bye:true});
            } else {
                this.matchNotifications.push({round:this.round, match:i, players:match, scheduled:true});
            }
        }
    }

    Tournament.prototype.recordWin = function(winner, loser, matchIdx) {
        // Don't overwrite bracket if already set (avoid double-advance)
        if (!this.bracket[this.round] || !this.bracket[this.round][Math.floor(matchIdx/2)]) return;
        if (this.bracket[this.round][Math.floor(matchIdx/2)][matchIdx%2] != null) return;
        this.bracket[this.round][Math.floor(matchIdx/2)][matchIdx%2] = winner;
    }

    Tournament.prototype.playMatch = function(matchIdx, result) {
        // result = {winsA: int, winsB: int}
        let roundMatches = this.bracket[this.round-1];
        let match = roundMatches[matchIdx];
        let winsA = result.winsA, winsB = result.winsB;
        let winner, loser;
        if (winsA > winsB) {
            winner = match[0]; loser = match[1];
        } else {
            winner = match[1]; loser = match[0];
        }
        this.recordWin(winner, loser, matchIdx);
        // Add result to history
        this.resultsHistory.push({
            round: this.round,
            matchIdx: matchIdx,
            winner: winner,
            loser: loser,
            score: winsA > winsB ? winsA+':'+winsB : winsB+':'+winsA,
            bestOf: this.bestOf,
            replayLink: this.generateReplayLink(matchIdx) // stub for replay
        });
        this.stats.matchesPlayed++;
        // Advance bracket if all matches have been played
        // All matches in this round must have the next round slots filled
        var allFilled = true;
        var curr = this.bracket[this.round];
        if (curr) {
            for (var i = 0; i < curr.length; i++) {
                if (curr[i][0] == null || curr[i][1] == null) {
                    allFilled = false;
                    break;
                }
            }
        }
        if (curr && allFilled) {
            this.round++;
            if (this.round > this.bracket.length) {
                this.status = 'completed';
                this.champion = winner;
            } else {
                this.scheduleMatches();
            }
        }
    }

    Tournament.prototype.generateReplayLink = function(matchIdx) {
        // Stub: link to replay
        return 'javascript:void(0);'; // Originally for match replay
    }

    Tournament.prototype.visualizeBracket = function(elementId) {
        if (typeof document === 'undefined') return;
        let el = document.getElementById(elementId);
        if (!el) {
            el = document.createElement('div');
            el.id = elementId;
            el.className = 'tournament-bracket-panel';
            document.body.appendChild(el);
        }
        el.innerHTML = '';
        let rounds = this.bracket;
        let html = '<h3>Tournament Bracket</h3><div class="bracket-tree">';
        for (let r = 0; r < rounds.length; r++) {
            html += '<div class="bracket-round"><div class="bracket-round-title">Round ' + (r+1) + '</div>';
            for (let m = 0; m < rounds[r].length; m++) {
                let match = rounds[r][m];
                let a = match[0], b = match[1];
                let winner = (r<rounds.length-1 && rounds[r+1][Math.floor(m/2)][m%2]) ? rounds[r+1][Math.floor(m/2)][m%2] : null;
                let win = winner && (winner.id === (a && a.id)) ? 'winner' : (winner && (winner.id === (b && b.id))) ? 'winner' : '';
                html += '<div class="match">';
                html += '<span class="player'+(win === 'winner' && winner.id === (a && a.id) ? ' winner' : '')+'">'+(a?a.name:'')+'</span>';
                html += ' <b>vs</b> ';
                html += '<span class="player'+(win === 'winner' && winner.id === (b && b.id) ? ' winner' : '')+'">'+(b?b.name:'')+'</span>';
                if (winner) html += '<span class="winner-mark">✔</span>';
                if (this.status === 'completed' && winner && r===rounds.length-1 && m===0) html += '<span class="champion">🏆</span>';
                html += '</div>';
            }
            html += '</div>';
        }
        html += '</div>';
        if (this.status === 'completed' && this.champion) {
            html += '<div class="champion-celebration">Champion: <b>' + this.champion.name + '</b> 🏆</div>';
        }
        el.innerHTML = html;
    }

    Tournament.prototype.renderAdminControls = function(elementId) {
        if (typeof document === 'undefined') return;
        let el = document.getElementById(elementId);
        if (!el) {
            el = document.createElement('div');
            el.id = elementId;
            el.className = 'tournament-admin-panel';
            document.body.appendChild(el);
        }
        let html = '<h3>Tournament Admin Controls</h3>';
        html += '<button id="start-tournament-btn">Start Tournament</button>';
        html += '<button id="reset-tournament-btn">Reset Tournament</button>';
        html += ' <select id="bestof-select"><option value="3">Best-of-3</option><option value="5">Best-of-5</option></select>';
        el.innerHTML = html;
        let self = this;
        document.getElementById('start-tournament-btn').onclick = function() {
            self.bestOf = parseInt(document.getElementById('bestof-select').value,10);
            self.start();
            self.visualizeBracket('tournament-bracket-panel');
            self.renderAdminControls(elementId); // to update
        };
        document.getElementById('reset-tournament-btn').onclick = function() {
            self.status = 'pending';
            self.round = 1;
            self.champion = null;
            self.resultsHistory = [];
            self.init();
            self.visualizeBracket('tournament-bracket-panel');
            self.renderAdminControls(elementId);
        };
    }

    Tournament.prototype.displayStats = function(elementId) {
        if (typeof document === 'undefined') return;
        let el = document.getElementById(elementId);
        if (!el) {
            el = document.createElement('div');
            el.id = elementId;
            el.className = 'tournament-stats-panel';
            document.body.appendChild(el);
        }
        let html = '<h3>Tournament Stats</h3>';
        html += 'Players: '+this.stats.totalPlayers+'<br>';
        html += 'Matches Played: '+this.stats.matchesPlayed+'<br>';
        if (this.champion) html += 'Champion: <b>'+this.champion.name+'</b> 🏆<br>';
        el.innerHTML = html;
    }

    Tournament.prototype.displayHistory = function(elementId) {
        if (typeof document === 'undefined') return;
        let el = document.getElementById(elementId);
        if (!el) {
            el = document.createElement('div');
            el.id = elementId;
            el.className = 'tournament-history-panel';
            document.body.appendChild(el);
        }
        let html = '<h3>Match Results</h3>';
        for (let i = 0; i < this.resultsHistory.length; i++) {
            let r = this.resultsHistory[i];
            html += '<div class="result">Round '+r.round+': '+r.winner.name+' def. '+r.loser.name+' ('+r.score+')';
            html += ' <a href="'+r.replayLink+'" target="_blank">Replay</a></div>';
        }
        el.innerHTML = html;
    }

    return Tournament;
}));
