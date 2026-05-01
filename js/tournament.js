// tournament.js
// Single-elimination tournament system for Tetris AI
// Vanilla JS, standalone

class Tournament {
    constructor(options) {
        // options: { players, bracketSize, matchType ('bo3'|'bo5'), adminId }
        this.players = options.players || [];
        this.adminId = options.adminId || null;
        this.bracketSize = [8, 16, 32].includes(options.bracketSize) ? options.bracketSize : 8;
        this.matchType = options.matchType || 'bo3'; // 'bo3' or 'bo5'
        this.matches = [];
        this.rounds = [];
        this.currentRound = 0;
        this.status = 'pending'; // 'pending', 'active', 'finished'
        this.winner = null;
        this.bracketTree = null;
        this.history = [];
        this.stats = {
            rounds: 0,
            games: 0,
            champion: '',
            finalists: []
        };
        this.notificationCallback = null;
        this.replayLinks = {}; // matchId -> replayUrl
        this.seedPlayersByELO();
        this.generateBracket();
    }

    seedPlayersByELO() {
        // Sort descending by player.rating
        this.players.sort((a, b) => (b.rating || 1200) - (a.rating || 1200));
    }

    generateBracket() {
        // Fill with byes if not enough players
        const bracketPlayers = this.players.slice(0, this.bracketSize);
        while (bracketPlayers.length < this.bracketSize) {
            bracketPlayers.push({ name: 'BYE', id: 'bye'+bracketPlayers.length, rating: 0 });
        }
        this.bracketTree = this.createTree(bracketPlayers);
        this.rounds = this.treeToRounds(this.bracketTree);
        this.matches = [].concat(...this.rounds);
        this.stats.rounds = this.rounds.length;
        this.status = 'active';
        this.currentRound = 0;
        this.scheduleMatches();
    }

    createTree(players) {
        // Creates a tree structure for bracket
        function node(p1, p2, depth) {
            return {
                p1,
                p2,
                winner: null,
                children: [],
                depth: depth,
                matchId: null
            };
        }
        let current = players;
        let depth = 0;
        let tree = [];
        while (current.length > 1) {
            let next = [];
            for (let i = 0; i < current.length; i += 2) {
                const n = node(current[i], current[i+1], depth);
                next.push(n);
            }
            tree.push(next);
            current = next;
            depth++;
        }
        // Flatten into tree
        return tree;
    }

    treeToRounds(tree) {
        // Convert tree to array of rounds (list of matches)
        return tree.map(roundNodes => {
            return roundNodes.map((n, idx) => {
                return {
                    p1: n.p1,
                    p2: n.p2,
                    winner: null,
                    games: [],
                    scheduled: false,
                    status: n.p1.name === 'BYE' || n.p2.name === 'BYE' ? 'finished' : 'pending',
                    matchId: 'r'+n.depth+'m'+idx,
                    round: n.depth,
                    replay: null
                };
            });
        });
    }

    scheduleMatches() {
        // For each round, schedule matches and notify
        for (let round of this.rounds) {
            for (let match of round) {
                if (match.status === 'pending') {
                    match.scheduled = true;
                    if (this.notificationCallback) {
                        this.notificationCallback(match);
                    }
                }
            }
        }
    }

    reportMatchResult(matchId, winnerId, replay) {
        // Mark match as finished, advance bracket
        let match = this.matches.find(m => m.matchId === matchId);
        if (!match || match.status !== 'pending') return false;
        match.winner = winnerId;
        match.status = 'finished';
        match.replay = replay || null;
        this.replayLinks[matchId] = replay;
        this.stats.games++;
        this.advanceBracket(match);
        return true;
    }

    advanceBracket(match) {
        // Advance winner to next round
        let currentRoundIdx = match.round;
        let round = this.rounds[currentRoundIdx];
        let matchIdx = round.indexOf(match);

        if (currentRoundIdx + 1 < this.rounds.length) {
            let nextRound = this.rounds[currentRoundIdx + 1];
            let nextMatch = nextRound[Math.floor(matchIdx / 2)];
            // Find which slot winner goes in
            if (matchIdx % 2 === 0) {
                nextMatch.p1 = this.players.find(p => p.id === match.winner) || { name: match.winner, id: match.winner };
            } else {
                nextMatch.p2 = this.players.find(p => p.id === match.winner) || { name: match.winner, id: match.winner };
            }
        } else {
            // Last round: Tournament over
            this.status = 'finished';
            this.winner = match.winner;
            this.stats.champion = match.winner;
            this.history.push(this.getTournamentResults());
        }
    }

    getTournamentResults() {
        // Return tournament result summary
        const champion = this.players.find(p => p.id === this.winner) || { name: this.winner };
        const finalRound = this.rounds[this.rounds.length - 1][0];
        return {
            champion: champion.name,
            championId: champion.id,
            rounds: this.rounds.length,
            games: this.stats.games,
            finalists: [finalRound.p1, finalRound.p2],
            bracket: JSON.parse(JSON.stringify(this.rounds)),
            replayLinks: this.replayLinks
        };
    }

    getBracket() {
        // Returns bracket structure, with winners
        return this.rounds;
    }

    setNotificationCallback(fn) {
        this.notificationCallback = fn;
    }

    getStats() {
        const results = this.history.length ? this.history[this.history.length - 1] : null;
        return {
            ...this.stats,
            champion: results ? results.champion : '',
            finalists: results ? results.finalists.map(p => p.name) : []
        };
    }

    isAdmin(userId) {
        return this.adminId && this.adminId === userId;
    }

    resetTournament() {
        this.status = 'pending';
        this.winner = null;
        this.matches = [];
        this.rounds = [];
        this.currentRound = 0;
        this.bracketTree = null;
        this.replayLinks = {};
        this.stats.games = 0;
        this.stats.champion = '';
        this.stats.finalists = [];
        this.generateBracket();
    }
}

// Tournament bracket UI for visualization and admin controls
class TournamentUI {
    constructor(tournament, containerId) {
        this.tournament = tournament;
        this.container = document.getElementById(containerId);
        this.draw();
    }

    draw() {
        if (!this.container) return;
        this.container.innerHTML = '';
        // Visualize bracket
        const bracket = this.tournament.getBracket();
        const table = document.createElement('table');
        table.className = 'tournament-bracket';
        table.style.width = '100%';
        table.style.borderCollapse = 'collapse';
        let maxRound = bracket.length;
        let rows = bracket[0].length;
        let header = table.insertRow();
        for (let r = 0; r < maxRound; r++) {
            let th = document.createElement('th');
            th.innerText = 'Round ' + (r+1);
            header.appendChild(th);
        }
        for (let i = 0; i < rows; i++) {
            let tr = table.insertRow();
            for (let r = 0; r < maxRound; r++) {
                let match = bracket[r][Math.floor(i / Math.pow(2, r))];
                let td = document.createElement('td');
                td.style.verticalAlign = 'top';
                if (match) {
                    td.innerHTML = this.matchCell(match);
                    td.className = 'bracket-cell';
                }
                tr.appendChild(td);
            }
        }
        this.container.appendChild(table);
        // Champion celebration
        if (this.tournament.status === 'finished') {
            const champ = this.tournament.players.find(p => p.id === this.tournament.winner);
            const div = document.createElement('div');
            div.className = 'champion-celebration';
            div.innerHTML = `<h2>🥇 Champion: ${champ ? champ.name : this.tournament.winner}</h2>`;
            this.container.appendChild(div);
        }
        // Tournament stats and history
        this.drawStats();
        // Admin controls
        this.drawControls();
    }

    matchCell(match) {
        let winner = match.winner ? `<span class="match-winner">Winner: ${this.playerName(match.winner)}</span>` : '';
        let replay = match.replay ? `<a href="${match.replay}" target="_blank">Replay ⏯</a>` : '';
        let status = `<span style="font-size:0.85em">${match.status === 'finished' ? 'Done' : 'Pending'}</span>`;
        let html = `<div class="match-cell">
            <div><b>${this.playerName(match.p1 && match.p1.id ? match.p1.id : match.p1)}</b> vs <b>${this.playerName(match.p2 && match.p2.id ? match.p2.id : match.p2)}</b></div>
            ${winner}
            ${replay}
            ${status}
        </div>`;
        return html;
    }

    playerName(idOrObj) {
        if (typeof idOrObj === 'object' && idOrObj.name) return idOrObj.name;
        let p = this.tournament.players.find(p => p.id === idOrObj);
        if (p) return p.name;
        return typeof idOrObj === 'string' ? idOrObj : '';
    }

    drawStats() {
        const stats = this.tournament.getStats();
        const statDiv = document.createElement('div');
        statDiv.className = 'tournament-stats';
        statDiv.innerHTML = `
            <h4>Statistics</h4>
            <div><b>Rounds:</b> ${stats.rounds}</div>
            <div><b>Games:</b> ${stats.games}</div>
            <div><b>Champion:</b> ${stats.champion}</div>
            <div><b>Finalists:</b> ${stats.finalists.join(' vs ')}</div>
        `;
        this.container.appendChild(statDiv);
    }

    drawControls() {
        // Only show for admin
        if (this.tournament.isAdmin && this.tournament.isAdmin(window.player.id)) {
            const controlsDiv = document.createElement('div');
            controlsDiv.className = 'tournament-controls';
            // Reset
            const resetBtn = document.createElement('button');
            resetBtn.innerText = 'Reset Tournament';
            resetBtn.onclick = () => {
                this.tournament.resetTournament();
                this.draw();
            };
            controlsDiv.appendChild(resetBtn);
            this.container.appendChild(controlsDiv);
        }
    }
}

window.Tournament = Tournament;
window.TournamentUI = TournamentUI;
