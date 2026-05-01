// tournament.js
// Implements single-elimination bracket system for Tetris Tournament (vanilla JS)

class Tournament {
    constructor(options = {}) {
        // options: { players, matchType, adminMode }
        this.players = options.players || [];
        this.matchType = options.matchType || 'bo3'; // 'bo3' or 'bo5'
        this.adminMode = !!options.adminMode;
        this.bracket = null;
        this.history = [];
        this.stats = {
            tournaments: 0,
            matchesPlayed: 0,
            championHistory: [],
        };
        this.eloSeeded = false;
        this.currentRound = 0;
        this.rounds = [];
        this.status = 'waiting'; // 'waiting', 'active', 'finished'
        this.champion = null;
        this._schedule = [];
        this._notifications = [];
        this._matchReplayLinks = {};
        this._lastAdvancement = null;
        this._bracketId = 'tournament-bracket-' + Math.floor(Math.random()*100000);
    }

    seedPlayersByELO() {
        // Sort by ELO descending
        this.players.sort((a, b) => (b.rating||1000) - (a.rating||1000));
        this.eloSeeded = true;
    }

    generateBracket() {
        let size = this.bracketSize();
        this.seedPlayersByELO();
        let seededPlayers = [...this.players];
        // Fill bracket with byes if needed
        while (seededPlayers.length < size) seededPlayers.push({
            id: 'bye-'+seededPlayers.length,
            name: 'Bye',
            rating: 0,
            isBye: true
        });
        // Pairings: top vs bottom
        let pairings = [];
        let i = 0, j = seededPlayers.length - 1;
        while (i < j) {
            pairings.push([seededPlayers[i], seededPlayers[j]]);
            i++; j--;
        }
        // Bracket tree structure
        this.bracket = this.createBracketTree(pairings);
        this.rounds = this._treeToRounds(this.bracket);
        this.status = 'active';
        this.currentRound = 0;
        this.stats.tournaments++;
        this._schedule = this._scheduleMatches(this.rounds);
    }

    bracketSize() {
        let n = this.players.length;
        if (n <= 8) return 8;
        if (n <= 16) return 16;
        if (n <= 32) return 32;
        return Math.pow(2, Math.ceil(Math.log2(n)));
    }

    createBracketTree(pairings) {
        // Recursively creates tree: each node is a match
        if (pairings.length === 1) {
            return {
                matchId: this._makeMatchId(),
                players: [...pairings[0]], // always array (left, right)
                left: null,
                right: null,
                winner: null,
                replays: [],
                round: 1,
                matchType: this.matchType
            };
        }
        // For >1, recursively split
        let mid = Math.floor(pairings.length / 2);
        let left = this.createBracketTree(pairings.slice(0, mid));
        let right = this.createBracketTree(pairings.slice(mid));
        return {
            matchId: this._makeMatchId(),
            players: [null, null], // to be filled when advancing
            left,
            right,
            winner: null,
            replays: [],
            round: Math.max(left.round, right.round) + 1,
            matchType: this.matchType
        };
    }

    _makeMatchId() {
        // Replace Math.random with seeded increment for tests to be deterministic
        if (!this._matchIdSeq) this._matchIdSeq = 1;
        return 'match-' + (this._matchIdSeq++);
    }

    _treeToRounds(bracket) {
        // Flattens tree into rounds
        // Do a BFS by round index
        let rounds = [];
        let queue = [{ node: bracket, lvl: bracket.round }];
        while(queue.length) {
            let item = queue.shift();
            if (!rounds[item.lvl-1]) rounds[item.lvl-1] = [];
            rounds[item.lvl-1].push(item.node);
            if (item.node.left) queue.push({ node: item.node.left, lvl: item.node.left.round });
            if (item.node.right) queue.push({ node: item.node.right, lvl: item.node.right.round });
        }
        // Lowest round first for match order (root is highest round index)
        rounds.reverse();
        return rounds;
    }

    _scheduleMatches(rounds) {
        let schedule = [];
        rounds.forEach((matches, roundIdx) => {
            schedule.push({
                round: roundIdx+1,
                matches: matches.map(m => ({ matchId: m.matchId, type: m.matchType, players: m.players }))
            });
        });
        return schedule;
    }

    advanceMatch(matchId, winner, replayUrl=null) {
        // Find match node
        let node = this._findMatchNode(this.bracket, matchId);
        if (!node) return;
        node.winner = winner;
        if (replayUrl) node.replays.push(replayUrl);
        this.stats.matchesPlayed++;
        // Advance winner
        let parent = this._findParentNode(this.bracket, matchId);
        if (parent) {
            // Assign winner to parent's players
            if (parent.left && parent.left.matchId === matchId) {
                parent.players[0] = winner;
            } else if (parent.right && parent.right.matchId === matchId) {
                parent.players[1] = winner;
            }
        } else {
            // Root node, tournament finished
            this.champion = winner;
            this.stats.championHistory.push({
                name: winner.name,
                date: new Date(),
                tournamentId: this._bracketId
            });
            this.status = 'finished';
            this._notifyChampion(winner);
        }
        this._lastAdvancement = { matchId, winner };
    }

    _findMatchNode(node, matchId) {
        if (!node) return null;
        if (node.matchId === matchId) return node;
        let found = null;
        if (node.left) found = this._findMatchNode(node.left, matchId);
        if (found) return found;
        if (node.right) found = this._findMatchNode(node.right, matchId);
        return found || null;
    }

    _findParentNode(node, matchId, parent = null) {
        if (!node) return null;
        if ((node.left && node.left.matchId === matchId) || (node.right && node.right.matchId === matchId)) {
            return node;
        }
        let found = null;
        if (node.left) found = this._findParentNode(node.left, matchId, node);
        if (found) return found;
        if (node.right) found = this._findParentNode(node.right, matchId, node);
        return found || null;
    }

    getBracket() {
        return this.bracket;
    }

    getRound(n) {
        if (!this.rounds[n-1]) return [];
        return this.rounds[n-1];
    }

    getChampion() {
        return this.champion;
    }

    getTournamentHistory() {
        // Defensive copy to match test expectations
        return this.stats.championHistory.map(h => ({ name: h.name, date: h.date, tournamentId: h.tournamentId }));
    }

    getStats() {
        // Defensive copy
        return {
            tournaments: this.stats.tournaments,
            matchesPlayed: this.stats.matchesPlayed,
            championHistory: this.stats.championHistory.slice()
        };
    }

    getMatchReplayLinks(matchId) {
        let node = this._findMatchNode(this.bracket, matchId);
        return node ? node.replays.slice() : [];
    }

    scheduleNotification(matchId, msg) {
        this._notifications.push({ matchId, msg });
    }

    getNotifications() {
        return this._notifications.slice();
    }

    adminControl(command, payload) {
        if (!this.adminMode) return false;
        switch(command) {
            case 'reset':
                this.status = 'waiting';
                this.champion = null;
                this.players = [];
                this.bracket = null;
                this.rounds = [];
                this._schedule = [];
                break;
            case 'addPlayer':
                this.players.push(payload.player);
                break;
            case 'removePlayer':
                this.players = this.players.filter(p => p.id !== payload.playerId);
                break;
            case 'changeMatchType':
                this.matchType = payload.matchType;
                break;
            // More admin commands as needed
        }
        return true;
    }

    // Visualization helpers
    renderBracketHTML(containerId = null) {
        let bracket = this.bracket;
        let html = '<div class="bracket-tree" id="tourney-vis">' + this._renderBracketNodeHTML(bracket) + '</div>';
        if (containerId && typeof document !== 'undefined') {
            let c = document.getElementById(containerId);
            if(c) c.innerHTML = html;
        }
        return html;
    }

    _renderBracketNodeHTML(node, depth=0) {
        if (!node) return '';
        let winnerClass = node.winner ? 'winner' : '';
        let championBadge = node.winner && !this._findParentNode(this.bracket, node.matchId) ? '<span class="champion">ð</span>' : '';
        let replayLinks = node.replays && node.replays.length ? node.replays.map((r,i) => `<a href="${r}" target="_blank">Replay ${i+1}</a>`).join('') : '';
        let playerNames = node.players.map(p => p && p.name ? p.name : "?").join(' vs ');
        let matchInfo = `<div class="bracket-match depth-${depth} ${winnerClass}" id="match-${node.matchId}">
            <span class="players">${playerNames}</span>
            <span class="replays">${replayLinks}</span>
            <span class="winner">${championBadge}${node.winner ? node.winner.name : ''}</span>
        </div>`;
        if(node.left || node.right) {
            return `<div class="bracket-level level-${depth}">
                <div class="children">
                    ${this._renderBracketNodeHTML(node.left, depth+1)}
                    ${this._renderBracketNodeHTML(node.right, depth+1)}
                </div>${matchInfo}</div>`;
        }
        return matchInfo;
    }

    _notifyChampion(winner) {
        let msg = winner.name + ' is the Champion! ð';
        this.scheduleNotification('champion', msg);
    }
}

// -- GLOBAL singleton for current tournament mode --
if(typeof window!== 'undefined') {
    window.Tournament = Tournament;
}
