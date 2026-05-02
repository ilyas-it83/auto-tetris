// tournament.js
class Tournament {
    constructor(config) {
        // Default config & assignments
        this.name = config.name || 'Tournament';
        this.players = (config.players && config.players.slice()) || [];
        this.size = config.size || 8;
        this.bestOf = config.bestOf || 3;
        this.admin = config.admin || null;
        this.seedByElo = ("seedByElo" in config) ? config.seedByElo : true;
        this.matches = [];
        this.bracket = [];
        this.rounds = [];
        this.status = 'not-started';
        this.history = [];
        this.statistics = {};

        this._initBracket();
    }

    _initBracket() {
        // Seed and generate bracket for single elimination
        let n = this.size;
        let seeds;
        if (this.seedByElo) {
            // Sort players high ELO first
            seeds = this.players.slice().sort((a, b) => b.rating - a.rating);
        } else {
            // random
            seeds = [...this.players].sort(() => Math.random() - 0.5);
        }
        // Cap and fill with BYEs if needed
        while (seeds.length < n) {
            seeds.push({id: 'bye-' + seeds.length, name: 'BYE', rating: 0, bye: true});
        }
        // Truncate if too long
        seeds = seeds.slice(0, n);
        this.seeds = seeds;

        // Bracket format: array of rounds ([[]]), each round = array of matches {p1, p2, score1, score2, matchId, ...}
        this.rounds = [];
        let roundNum = 1;
        let curRound = [];
        let matchId = 1;
        // Initial round pairings
        for (let i = 0; i < n / 2; i++) {
            let p1 = seeds[i];
            let p2 = seeds[n - 1 - i];
            curRound.push({
                matchId: 'R' + roundNum + 'M' + (i+1),
                round: roundNum,
                p1: p1,
                p2: p2,
                score1: 0,
                score2: 0,
                completed: false,
                games: [],
                bestOf: this.bestOf,
                scheduledAt: null,
                notificationSent: false,
                winner: null,
                replayLinks: [],
            });
        }
        this.rounds.push(curRound);
        // Future rounds placeholder
        let rem = n/2;
        while (rem > 1) {
            curRound = [];
            for (let i = 0; i < rem/2; i++) {
                curRound.push({
                    matchId: 'R' + (roundNum+1) + 'M' + (i+1),
                    round: roundNum + 1,
                    p1: null,
                    p2: null,
                    score1: 0,
                    score2: 0,
                    completed: false,
                    games: [],
                    bestOf: this.bestOf,
                    scheduledAt: null,
                    notificationSent: false,
                    winner: null,
                    replayLinks: [],
                });
            }
            this.rounds.push(curRound);
            rem = rem/2;
            roundNum++;
        }
        this.status = 'open';
        this._updateStatistics();
    }

    scheduleMatches() {
        for (const round of this.rounds) {
            for (const match of round) {
                if (!match.scheduledAt) {
                    match.scheduledAt = new Date(Date.now() + Math.random() * 1000000);
                    match.notificationSent = false;
                }
            }
        }
    }

    sendMatchNotifications(panelId) {
        for (const round of this.rounds) {
            for (const match of round) {
                if (!match.notificationSent && match.p1 && match.p2 && !match.completed) {
                    if (typeof document !== 'undefined' && panelId) {
                        let panel = document.getElementById(panelId);
                        if (panel) panel.innerHTML += `<div class='tournament-update'>Match scheduled: <b>${match.p1.name}</b> vs <b>${match.p2.name}</b> at ${match.scheduledAt ? match.scheduledAt.toLocaleString() : 'TBD'}</div>`;
                    }
                    match.notificationSent = true;
                }
            }
        }
    }

    // Admin Panel
    adminControls(panelId) {
        if (typeof document === 'undefined' || !panelId) return;
        let panel = document.getElementById(panelId);
        if (!panel) return;
        panel.innerHTML = '';
        panel.innerHTML += `
            <h3>Tournament Admin</h3>
            <div><b>${this.name}</b> (${this.size} players, Best of ${this.bestOf})</div>
            <button id="reset-tournament-btn">Reset Bracket</button>
            <button id="advance-random-btn">Advance Randomly</button>
            <button id="save-history-btn">Save Results to History</button>
        `;
        document.getElementById('reset-tournament-btn').onclick = () => {
            this.reset();
            this.renderBracketTree('tournament-bracket-panel');
            this.adminControls(panelId);
        };
        document.getElementById('advance-random-btn').onclick = () => {
            this.advanceAllRandom();
        };
        document.getElementById('save-history-btn').onclick = () => {
            this.saveToHistory();
            alert('Results saved to history!');
        };
    }

    // Visualize the bracket as a tree
    renderBracketTree(containerId) {
        if (typeof document === 'undefined' || !containerId) return;
        let panel = document.getElementById(containerId);
        if (!panel) return;

        // Simple SVG ladder/tree drawing
        panel.innerHTML = '';
        let rounds = this.rounds.length;
        let matchesPerRound = this.rounds.map(r => r.length);
        let cellW = 140;
        let cellH = 52;
        let h = Math.max(320, cellH * matchesPerRound[0]);
        let w = cellW * rounds + 60;
        let svg = `<svg width="${w}" height="${h}" style="max-width:100%;font-family:Arial;font-size:14px">
`;
        let matchCenters = [];
        for (let r = 0; r < rounds; r++) {
            let round = this.rounds[r];
            let n = round.length;
            let x = 30 + r * cellW;
            matchCenters[r] = [];
            for (let m = 0; m < n; m++) {
                let y = Math.floor((h / n) * (m + 0.5));
                let match = round[m];
                matchCenters[r][m] = {x, y};
                // Draw bracket lines to next round
                if (r < rounds - 1) {
                    let nextIdx = Math.floor(m / 2);
                    let nx = 30 + (r+1)*cellW;
                    let ny = Math.floor((h / (n/2)) * (nextIdx + 0.5));
                    // Connecting line
                    svg += `<line x1="${x + 110}" y1="${y}" x2="${nx}" y2="${ny}" stroke="#999" stroke-width="2" />\n`;
                }
                // Background rectangle
                svg += `<rect x="${x}" y="${y-22}" width="110" height="44" rx="11" fill="#fff" fill-opacity="0.09" stroke="#666" stroke-width="2"/>\n`;
                // Player names and scores
                let p1 = match.p1 ? match.p1.name : '-';
                let p2 = match.p2 ? match.p2.name : '-';
                let s1 = match.score1, s2 = match.score2;
                let highlight = match.completed ? ' font-weight:bold; fill:#ffd700' : '';
                let winnerMark = match.completed && match.winner ? ` <tspan fill="#39f">(W)</tspan>` : '';
                let replayBtns = '';
                if (match.replayLinks && match.replayLinks.length > 0) {
                    for (let i = 0; i < match.replayLinks.length; i++) {
                        replayBtns += ` <a href='${match.replayLinks[i]}' target='_blank' title='Replay ${i+1}' style='font-size:11px;fill:#4fd;'>R${i+1}</a>`;
                    }
                }
                svg += `<text x="${x+12}" y="${y-7}" fill="#6af" style="font-size:13.5px;">${p1}${(match.completed && match.winner===1) ? ' 🏆' : ''}</text>\n`;
                svg += `<text x="${x+95}" y="${y-7}" fill="#ffd700" text-anchor="end" style="font-size:13.5px;">${s1}</text>\n`;
                svg += `<text x="${x+12}" y="${y+13}" fill="#ff7867" style="font-size:13.5px;">${p2}${(match.completed && match.winner===2) ? ' 🏆' : ''}</text>\n`;
                svg += `<text x="${x+95}" y="${y+13}" fill="#ffd700" text-anchor="end" style="font-size:13.5px;">${s2}</text>\n`;
                if ((match.completed && match.winner) || match.p1 && match.p2 && match.completed) {
                    svg += `<text x="${x + 70}" y="${y + 26}" fill="#0fa" font-size="11">Finished${winnerMark}${replayBtns}</text>\n`;
                } else if (match.p1 && match.p2) {
                    svg += `<text x="${x + 70}" y="${y + 26}" fill="#cde" font-size="11">Scheduled</text>\n`;
                }
            }
        }
        svg += '</svg>';
        panel.innerHTML = svg;
        // Champion celebration FX for winner
        if (this.status === 'completed') {
            let champ = this.getChampion();
            if (champ) {
                panel.innerHTML += `<div class='champion-banner'>🏅 <b>${champ.name}</b> is the Champion! <span style='font-size:2em'>🎉</span></div>`;
            }
        }
    }

    // Tournament advancement logic
    advanceMatch(roundIdx, matchIdx, winner, replayLinks) {
        let round = this.rounds[roundIdx];
        let match = round[matchIdx];
        if (!match || match.completed) return;
        match.completed = true;
        match.winner = winner;
        if (winner === 1) {
            match.score1 = Math.ceil(match.bestOf / 2);
            match.score2 = match.bestOf - match.score1;
        } else {
            match.score1 = match.bestOf - Math.ceil(match.bestOf / 2);
            match.score2 = Math.ceil(match.bestOf / 2);
        }
        if (Array.isArray(replayLinks)) match.replayLinks = replayLinks;
        let winnerPlayer = (winner === 1) ? match.p1 : match.p2;
        // Place into next round
        if (this.rounds.length > roundIdx + 1) {
            let nextIdx = Math.floor(matchIdx / 2);
            let next = this.rounds[roundIdx + 1][nextIdx];
            if (matchIdx % 2 === 0) next.p1 = winnerPlayer;
            else next.p2 = winnerPlayer;
        } else {
            // Final is done.
            this.status = 'completed';
        }
        this._updateStatistics();
        this.renderBracketTree('tournament-bracket-panel');
        if (this.status === 'completed') this.celebrateChampion();
    }

    advanceAllRandom() {
        for (let r = 0; r < this.rounds.length; r++) {
            let round = this.rounds[r];
            for (let m = 0; m < round.length; m++) {
                let match = round[m];
                if (match.p1 && match.p2 && !match.completed) {
                    if (match.p1.bye) {
                        this.advanceMatch(r, m, 2);
                    } else if (match.p2.bye) {
                        this.advanceMatch(r, m, 1);
                    } else {
                        let winner = Math.random() < 0.5 ? 1 : 2;
                        this.advanceMatch(r, m, winner);
                    }
                }
            }
        }
    }

    celebrateChampion() {
        // FX for winner - confetti or banner
        if (typeof document === 'undefined') return;
        let panel = document.getElementById('tournament-bracket-panel');
        if (!panel) return;
        let champ = this.getChampion();
        if (!champ) return;
        // Shine the champion name, add emoji
        let banner = document.createElement('div');
        banner.className = 'champion-banner';
        banner.innerHTML = `🏅 <b>${champ.name}</b> is the Champion! <span style='font-size:2em'>🎉</span>`;
        panel.appendChild(banner);
        // Simple JS confetti: pulses champion name color
        banner.animate([
            {color: '#fff', background:'#0077ff'},
            {color: '#e9ea7a', background:'#f7005a'},
            {color: '#2affb7', background:'#580aec'},
            {color: '#fff', background:'#0077ff'}
        ], {
            duration: 2100,
            iterations: 5
        });
    }

    getChampion() {
        if (this.status !== 'completed' || !this.rounds.length) return null;
        let final = this.rounds[this.rounds.length-1][0];
        return final.p1 && final.winner === 1 ? final.p1 : final.p2;
    }

    matchReplayLink(roundIdx, matchIdx, replayUrl) {
        let match = this.rounds[roundIdx][matchIdx];
        if (match) {
            match.replayLinks = match.replayLinks || [];
            match.replayLinks.push(replayUrl);
            this.renderBracketTree('tournament-bracket-panel');
        }
    }

    // Tournament Statistics
    _updateStatistics() {
        // Currently: Number of matches played, champion, total rounds, etc.
        let played = 0;
        let totalMatches = 0;
        for (let r = 0; r < this.rounds.length; r++) {
            for (let m = 0; m < this.rounds[r].length; m++) {
                totalMatches++;
                if (this.rounds[r][m].completed) played++;
            }
        }
        let champ = this.getChampion();
        this.statistics = {
            totalMatches,
            played,
            rounds: this.rounds.length,
            champion: champ ? champ.name : null
        };
    }

    // History
    saveToHistory() {
        let result = {
            date: new Date().toISOString(),
            name: this.name,
            champion: this.getChampion() ? this.getChampion().name : null,
            stats: this.statistics,
            bracket: JSON.parse(JSON.stringify(this.rounds)),
        };
        this.history.push(result);
        // Save to localStorage as well
        if (typeof window !== 'undefined' && window.localStorage) {
            let arr = [];
            try {
                arr = JSON.parse(window.localStorage.getItem('tetrisTournamentHistory')||'[]') || [];
            } catch(e){}
            arr.push(result);
            window.localStorage.setItem('tetrisTournamentHistory', JSON.stringify(arr));
        }
    }

    loadHistory() {
        if (typeof window !== 'undefined' && window.localStorage) {
            try {
                this.history = JSON.parse(window.localStorage.getItem('tetrisTournamentHistory'))||[];
            } catch(e) { this.history=[]; }
        }
    }

    renderHistory(panelId) {
        if (typeof document === 'undefined' || !panelId) return;
        let panel = document.getElementById(panelId);
        if (!panel) return;
        this.loadHistory();
        if (!this.history.length) {
            panel.innerHTML = '<div style="color:#bcf">No tournament results history yet.</div>';
            return;
        }
        let html = `<h3>Past Tournaments</h3><table class='tourn-history'><tr><th>Date</th><th>Name</th><th>Champion</th><th>Stats</th></tr>`;
        for (let i = this.history.length-1; i >= 0; i--) {
            let h = this.history[i];
            html += `<tr><td>${new Date(h.date).toLocaleDateString()}</td><td>${h.name}</td><td>${h.champion ? h.champion : '-'}</td><td>${h.stats.played}/${h.stats.totalMatches} games</td></tr>`;
        }
        html += '</table>';
        panel.innerHTML = html;
    }

    // Utility to reset the tournament
    reset() {
        this._initBracket();
        this.renderBracketTree('tournament-bracket-panel');
    }
}

// Backwards compat window export
if (typeof window !== 'undefined') {
    window.Tournament = Tournament;
}
