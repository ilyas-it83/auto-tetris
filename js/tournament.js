// tournament.js
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Tournament = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function() {
    // Tournament State
    function genUUID() {
        return 'xxxxxx'.replace(/[xy]/g, function(c) {
            var r = Math.random() * 16 | 0;
            return (r).toString(16);
        });
    }

    function shuffle(arr) {
        for (let i = arr.length-1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    // Bracket node
    function BracketNode(round, idx, playerA, playerB) {
        this.id = genUUID();
        this.round = round;
        this.idx = idx;
        this.playerA = playerA || null;
        this.playerB = playerB || null;
        this.result = null; // {winner: id, scores: []}
        this.matchId = genUUID();
        this.child = null; // Next round node
        this.replayLinks = [];
    }

    function Tournament(options) {
        this.players = options.players || [];
        this.size = options.size || 8;
        this.bestOf = options.bestOf || 3;
        this.name = options.name || 'Tetris Cup';
        this.admin = options.admin || null;
        this.seedByElo = !!options.seedByElo;
        this.bracket = [];
        this.roundCount = Math.log2(this.size);
        this.matchSchedule = [];
        this.finished = false;
        this.stats = {
            totalMatches: 0,
            gamesPlayed: 0,
            startedAt: Date.now(),
            endedAt: null,
            champion: null
        };
        this.history = [];
        this._initBracket();
    }

    // Seeding and bracket generation
    Tournament.prototype._initBracket = function() {
        let selectedPlayers = this.players.slice(0, this.size);
        // ELO seeding
        if (this.seedByElo) {
            selectedPlayers.sort(function(a, b) { return b.rating - a.rating; });
        } else {
            shuffle(selectedPlayers);
        }
        // Randomize bracket pairings
        this.bracket = [];
        let round = 1;
        let matches = [];
        for (let i = 0; i < selectedPlayers.length; i += 2) {
            let node = new BracketNode(round, i/2, selectedPlayers[i], selectedPlayers[i+1]);
            matches.push(node);
        }
        this.bracket.push(matches);
        // Generate empty rounds
        for (let r = 2; r <= this.roundCount; r++) {
            let prev = this.bracket[this.bracket.length-1].length;
            let next = [];
            for (let j = 0; j < prev/2; j++) {
                next.push(new BracketNode(r, j));
            }
            this.bracket.push(next);
        }
        // Link child nodes for advancement
        for (let r = 0; r < this.bracket.length-1; r++) {
            for (let m = 0; m < this.bracket[r].length; m++) {
                let parent = this.bracket[r][m];
                let child = this.bracket[r+1][Math.floor(m/2)];
                parent.child = child;
            }
        }
        // Schedule first round
        this._scheduleMatches(1);
    };

    Tournament.prototype._scheduleMatches = function(round) {
        let matches = this.bracket[round-1];
        for (let i = 0; i < matches.length; i++) {
            this.matchSchedule.push({
                round: round,
                matchId: matches[i].matchId,
                match: matches[i],
                scheduledAt: Date.now()+i*5000,
                status: 'scheduled'
            });
        }
    };

    Tournament.prototype.startMatch = function(matchId) {
        let sched = this.matchSchedule.find(m => m.matchId === matchId);
        if (sched) {
            sched.status = 'in-progress';
        }
    };

    Tournament.prototype.recordResult = function(matchId, scores, replayLink) {
        let sched = this.matchSchedule.find(m => m.matchId === matchId);
        if (!sched) return;
        let node = sched.match;
        let winner, loser;
        if (scores.filter(s => s === node.playerA.id).length > scores.filter(s => s === node.playerB.id).length) {
            winner = node.playerA;
            loser = node.playerB;
        } else {
            winner = node.playerB;
            loser = node.playerA;
        }
        node.result = {
            winner: winner.id,
            loser: loser.id,
            scores: scores.slice(),
            replayLinks: replayLink ? [replayLink]: []
        };
        node.replayLinks.push(replayLink);
        this.stats.totalMatches++;
        this.stats.gamesPlayed += scores.length;
        sched.status = 'finished';

        // Advance to next round
        if (node.child) {
            // Assign winner to next round
            if (!node.child.playerA) node.child.playerA = winner;
            else node.child.playerB = winner;
            // If both filled, schedule match
            if (node.child.playerA && node.child.playerB && node.child.round > 1 && node.child.round <= this.roundCount) {
                this._scheduleMatches(node.child.round);
            }
        } else {
            // Champion
            this.finished = true;
            this.stats.champion = winner;
            this.stats.endedAt = Date.now();
            this.history.push({
                champion: winner,
                timestamp: Date.now(),
                stats: Object.assign({}, this.stats)
            });
        }
    };

    Tournament.prototype.getBracket = function() {
        return this.bracket;
    };

    Tournament.prototype.getMatches = function(round) {
        return this.bracket[round-1];
    };

    Tournament.prototype.getChampion = function() {
        return this.stats.champion;
    };

    Tournament.prototype.getStats = function() {
        return this.stats;
    };

    Tournament.prototype.getHistory = function() {
        return this.history;
    };

    // Visual Bracket Display
    Tournament.prototype.renderBracketTree = function(containerId) {
        if (typeof document === 'undefined') return;
        let container = document.getElementById(containerId);
        if (!container) {
            container = document.createElement('div');
            container.id = containerId;
            container.className = 'tournament-bracket-panel';
            document.body.appendChild(container);
        }
        // Render as HTML tree
        let html = '<h3>Tournament Bracket</h3>';
        for (let r = 0; r < this.bracket.length; r++) {
            html += '<div class="bracket-round">Round ' + (r+1) + '</div><ul class="bracket-list">';
            for (let m = 0; m < this.bracket[r].length; m++) {
                let match = this.bracket[r][m];
                let status = (match.result ? 'Finished' : (match.playerA && match.playerB ? 'Scheduled' : 'Pending'));
                html += '<li class="bracket-match">';
                html += '<span class="bracket-pair">' + (match.playerA ? match.playerA.name : '<em>TBD</em>') + ' vs ' + (match.playerB ? match.playerB.name : '<em>TBD</em>') + '</span>';
                html += ' <span class="bracket-status">' + status + '</span>';
                if (match.result) {
                    var winnerName = (match.result.winner === (match.playerA ? match.playerA.id : null)) ? (match.playerA ? match.playerA.name : 'Unknown') : (match.playerB ? match.playerB.name : 'Unknown');
                    html += ' <span class="bracket-winner">Winner: ' + winnerName + '</span>';
                    html += ' <span class="bracket-replay"><a target="_blank" href="'+(match.replayLinks[0]?match.replayLinks[0]:'#')+'">Replay</a></span>';
                }
                html += '</li>';
            }
            html += '</ul>';
        }
        if (this.finished && this.getChampion()) {
            html += '<div class="bracket-champion">Champion: <span>' + this.getChampion().name + '</span>';
            html += ' <span class="champion-celebration">🎉</span></div>';
        }
        container.innerHTML = html;
    };

    // Admin Controls: start, reset, force advance, new tournament
    Tournament.prototype.adminControls = function(containerId) {
        if (typeof document === 'undefined') return;
        let container = document.getElementById(containerId);
        if (!container) {
            container = document.createElement('div');
            container.id = containerId;
            container.className = 'tournament-admin-panel';
            document.body.appendChild(container);
        }
        let html = '<h3>Admin Controls</h3>';
        html += '<button id="admin-start-tournament">Start Tournament</button>';
        html += '<button id="admin-reset-tournament">Reset</button>';
        html += '<button id="admin-advance-match">Advance Match</button>';
        container.innerHTML = html;
        // Attach event listeners
        document.getElementById('admin-start-tournament').onclick = function(){ window.tournament._initBracket(); window.tournament.renderBracketTree('tournament-bracket-panel'); };
        document.getElementById('admin-reset-tournament').onclick = function(){ window.tournament = new Tournament(window.tournamentConfig); window.tournament.renderBracketTree('tournament-bracket-panel'); };
        document.getElementById('admin-advance-match').onclick = function(){
            let pending = window.tournament.matchSchedule.find(m=>m.status==='scheduled');
            if (pending && pending.match && pending.match.playerA && pending.match.playerB) {
                let scores = [pending.match.playerA.id, pending.match.playerB.id, pending.match.playerA.id];
                window.tournament.recordResult(pending.match.matchId, scores, '#');
                window.tournament.renderBracketTree('tournament-bracket-panel');
            }
        };
    };

    return Tournament;
}));
