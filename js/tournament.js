/* tournament.js - Tournament Bracket System for Auto-Playing Tetris
 * Pure Vanilla JS, bracket generation, match scheduling, visualization, and admin controls.
 * Compatible with core Tetris/AI/Renderer/Main codebase.
 */

class Tournament {
    constructor(options = {}) {
        this.players = []; // [{id,name,elo}]
        this.rounds = [];
        this.matchFormat = options.matchFormat || 3; // best-of-N
        this.maxPlayers = options.maxPlayers || 8; // 8/16/32
        this.state = 'waiting'; // waiting, ongoing, finished
        this.adminMode = false;
        this.seeded = false;
        this.history = [];
        this.stats = {
            tournamentsHosted: 0,
            matchesPlayed: 0,
            champions: [] // [{name,id}]
        };
    }

    setPlayers(players) {
        this.players = players.slice(0, this.maxPlayers).map(p => ({...p}));
        this.state = 'waiting';
        this.rounds = [];
        this.seeded = false;
    }

    seedPlayersByELO() {
        this.players.sort((a, b) => b.elo - a.elo);
        this.seeded = true;
    }

    startTournament(matchFormat, maxPlayers) {
        if (matchFormat) this.matchFormat = matchFormat;
        if (maxPlayers) this.maxPlayers = maxPlayers;
        if (!this.seeded) this.seedPlayersByELO();
        this.state = 'ongoing';
        this.rounds = this.generateBracket(this.players);
        this.stats.tournamentsHosted++;
        this.history.push({
            date: new Date(),
            players: this.players.map(p => ({id: p.id, name: p.name, elo: p.elo})),
            rounds: JSON.parse(JSON.stringify(this.rounds)),
            winner: null,
            format: this.matchFormat,
            size: this.maxPlayers
        });
    }

    generateBracket(players) {
        // Generates bracket as array of rounds: each round is array of matches
        let numPlayers = players.length;
        let bracketSize = 1;
        while (bracketSize < numPlayers) bracketSize *= 2;
        let padded = players.slice();
        while (padded.length < bracketSize) {
            padded.push({id: 'bye', name: 'BYE', elo: 0});
        }
        const rounds = [];
        let currentPlayers = padded;
        while (currentPlayers.length > 1) {
            let matches = [];
            for (let i = 0; i < currentPlayers.length; i += 2) {
                matches.push({
                    p1: currentPlayers[i],
                    p2: currentPlayers[i + 1],
                    games: [], // For best-of-N
                    winner: null,
                    matchId: 'R' + rounds.length + '-' + i,
                    replayLinks: [],
                    status: 'scheduled', // scheduled, in-progress, finished
                    bo: this.matchFormat,
                    scheduledTime: new Date(Date.now() + matches.length * 30000), // Simple schedule
                    notificationsSent: false
                });
            }
            rounds.push(matches);
            currentPlayers = matches.map(m => ({id: null, name: null, elo: null, fromMatch: m.matchId}));
        }
        return rounds;
    }

    advanceMatch(roundIdx, matchIdx, winner) {
        const match = this.rounds[roundIdx][matchIdx];
        match.winner = winner;
        match.status = 'finished';
        this.stats.matchesPlayed++;
        // Auto-advance winner to next round
        if (roundIdx < this.rounds.length - 1) {
            // Find spot in next round
            let nextRound = this.rounds[roundIdx + 1];
            let nextMatchIdx = Math.floor(matchIdx / 2);
            let slotIdx = matchIdx % 2;
            let nextMatch = nextRound[nextMatchIdx];
            if (slotIdx === 0) {
                nextMatch.p1 = winner;
            } else {
                nextMatch.p2 = winner;
            }
        } else {
            this.state = 'finished';
            this.stats.champions.push({name: winner.name, id: winner.id});
            this.history[this.history.length-1].winner = winner;
        }
    }

    getCurrentRound() {
        for (let r = 0; r < this.rounds.length; r++) {
            let unfinished = this.rounds[r].some(m => m.status !== 'finished');
            if (unfinished) return r;
        }
        return this.rounds.length - 1;
    }

    addGameResult(roundIdx, matchIdx, winner, replayLink) {
        const match = this.rounds[roundIdx][matchIdx];
        match.games.push(winner);
        if (replayLink) match.replayLinks.push(replayLink);
        // Check best-of-N
        let winCount = {};
        for (let g of match.games) {
            winCount[g.id] = (winCount[g.id] || 0) + 1;
        }
        let bo = match.bo;
        for (let pid in winCount) {
            if (winCount[pid] >= Math.ceil(bo/2)) {
                this.advanceMatch(roundIdx, matchIdx, match.p1.id === pid ? match.p1 : match.p2);
                break;
            }
        }
    }

    notifyPlayers() {
        // For each scheduled match, send notification once
        let currentRound = this.getCurrentRound();
        let matches = this.rounds[currentRound];
        for (let m of matches) {
            if (!m.notificationsSent && m.status === 'scheduled') {
                // For demo: popup
                alert('Match scheduled: ' + m.p1.name + ' vs ' + m.p2.name + ' at ' + m.scheduledTime.toLocaleTimeString());
                m.notificationsSent = true;
            }
        }
    }

    getBracketTree() {
        // Full bracket as nested tree structure
        function buildTree(rounds, rIdx = 0, mIdx = 0) {
            if (rIdx >= rounds.length) return null;
            let match = rounds[rIdx][mIdx];
            let left = buildTree(rounds, rIdx + 1, mIdx * 2);
            let right = buildTree(rounds, rIdx + 1, mIdx * 2 + 1);
            return {
                match,
                left,
                right
            };
        }
        return buildTree(this.rounds);
    }
}

// Simple admin controls UI
function setupTournamentAdminPanel(tournament, containerId = 'tournament-admin-panel') {
    let panel = document.createElement('div');
    panel.className = 'admin-panel';
    panel.id = containerId;
    panel.innerHTML = `
        <h3>Tournament Admin</h3>
        <label>Players: <input id="admin-players-count" type="number" min="8" max="32" value="${tournament.maxPlayers}"/></label><br/>
        <label>Best-of: <select id="admin-bo"><option>3</option><option>5</option></select></label><br/>
        <button id="admin-seed">Seed by ELO</button>
        <button id="admin-start">Start Tournament</button>
        <button id="admin-reset">Reset</button>
        <div id="admin-status"></div>
    `;
    document.body.appendChild(panel);
    document.getElementById('admin-seed').onclick = () => {
        tournament.seedPlayersByELO();
        document.getElementById('admin-status').textContent = 'Players seeded.';
    };
    document.getElementById('admin-start').onclick = () => {
        let count = parseInt(document.getElementById('admin-players-count').value);
        let bo = parseInt(document.getElementById('admin-bo').value);
        tournament.startTournament(bo, count);
        document.getElementById('admin-status').textContent = 'Tournament started.';
        renderTournamentBracket(tournament);
    };
    document.getElementById('admin-reset').onclick = () => {
        tournament.setPlayers(tournament.players);
        tournament.state = 'waiting';
        document.getElementById('admin-status').textContent = 'Tournament reset.';
        renderTournamentBracket(tournament);
    };
}

// Bracket visualization
function renderTournamentBracket(tournament, containerId = 'tournament-bracket-panel') {
    let panel = document.getElementById(containerId);
    if (!panel) {
        panel = document.createElement('div');
        panel.className = 'bracket-panel';
        panel.id = containerId;
        document.body.appendChild(panel);
    }
    panel.innerHTML = '<h3>Tournament Bracket</h3>';
    let rounds = tournament.rounds;
    if (!rounds || !rounds.length) {
        panel.innerHTML += '<p>No bracket generated.</p>';
        return;
    }
    let bracketDiv = document.createElement('div');
    bracketDiv.className = 'bracket-tree';
    for (let r = 0; r < rounds.length; r++) {
        let roundDiv = document.createElement('div');
        roundDiv.className = 'bracket-round';
        roundDiv.innerHTML = `<div class='round-title'>Round ${r + 1}</div>`;
        for (let m = 0; m < rounds[r].length; m++) {
            let match = rounds[r][m];
            let status = match.status === 'finished' ? '🏆' : '';
            let winner = match.winner ? 'Winner: ' + match.winner.name : '';
            let replay = match.replayLinks.length ? '<a target="_blank" href="' + match.replayLinks[match.replayLinks.length - 1] + '">Replay</a>' : '';
            roundDiv.innerHTML += `<div class='bracket-match ${status ? 'champion' : ''}'>
                <span>${match.p1.name} vs ${match.p2.name}</span> <span>[BO${match.bo}]</span> ${winner} ${replay}
            </div>`;
            // Champion celebration
            if (r === rounds.length - 1 && match.winner) {
                roundDiv.innerHTML += `<div class='champion-celebration'>🎉 Champion: ${match.winner.name} 🎉</div>`;
            }
        }
        bracketDiv.appendChild(roundDiv);
    }
    // Stats
    let statsDiv = document.createElement('div');
    statsDiv.className = 'tournament-stats';
    statsDiv.innerHTML = `<h4>Stats</h4>Matches: ${tournament.stats.matchesPlayed}<br/>Tournaments Hosted: ${tournament.stats.tournamentsHosted}<br/>Champions: ${tournament.stats.champions.map(c => c.name).join(', ')}`;
    panel.appendChild(bracketDiv);
    panel.appendChild(statsDiv);
    // Tournament history
    let historyDiv = document.createElement('div');
    historyDiv.className = 'tournament-history';
    historyDiv.innerHTML = '<h4>History</h4>';
    for (let h of tournament.history) {
        historyDiv.innerHTML += `<div>On ${h.date.toLocaleString()}: Winner - ${h.winner ? h.winner.name : 'TBD'} (${h.size}p, BO${h.format})</div>`;
    }
    panel.appendChild(historyDiv);
}

// Example: Hook into existing main.js
window.addEventListener('DOMContentLoaded', function () {
    if (!window.tournament) {
        window.tournament = new Tournament({matchFormat: 3, maxPlayers: 8});
        // For demo: copy allPlayers from main.js
        if (window.allPlayers) window.tournament.setPlayers(window.allPlayers);
        setupTournamentAdminPanel(window.tournament);
        renderTournamentBracket(window.tournament);
    }
});