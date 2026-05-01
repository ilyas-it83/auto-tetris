// tournament.js
// Pure vanilla JS, single file tournament/bracket system for Tetris

(function(global) {
    // Utilities
    function shuffleArray(arr) {
        // Fisher-Yates shuffle
        let a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            let j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function deepClone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    // Bracket Node Structure
    function BracketNode(round, matchIdx) {
        this.round = round; // 0 = first round
        this.matchIdx = matchIdx; // position in round
        this.players = [null, null]; // [player1, player2], can be null
        this.match = null; // { id, scores, games, winner, replayLinks, status }
        this.child = null; // The "parent" (next round) node this feeds into
    }

    // Tournament Class
    function Tournament(options) {
        // Option defaults
        this.size = options.size || 8;
        this.bestOf = options.bestOf || 3;
        this.players = deepClone(options.players || []); // Array of Player
        this.admin = options.admin || null;
        this.seedBy = options.seedBy || 'elo'; // 'elo' or 'random'
        this.status = 'setup'; // setup, active, finished

        this.rounds = [];
        this.bracket = [];
        this.history = []; // Past completed tournaments
        this.champion = null;
        this.stats = null;

        if (!Tournament.tournamentHistory)
            Tournament.tournamentHistory = [];
    }

    Tournament.SIZES = [8, 16, 32];

    Tournament.prototype.autoSeed = function() {
        let arr = this.players.slice();
        if (this.seedBy === 'elo') {
            arr.sort(function(a, b) { return (b.rating || 0) - (a.rating || 0); });
        } else {
            arr = shuffleArray(arr);
        }
        return arr;
    };

    Tournament.prototype.generateBracket = function() {
        const size = this.size;
        const autoSeeded = this.autoSeed();
        // Prepare as many players as needed, byes are null
        let playerCount = autoSeeded.length;
        let slots = size;
        let paddedPlayers = autoSeeded.slice(0, Math.min(playerCount, slots));
        while (paddedPlayers.length < slots) paddedPlayers.push(null);

        // Generate bracket nodes (as a binary tree structure, each layer is a round)
        let totalRounds = Math.log2(size);
        if ((1<<totalRounds) !== size) throw new Error('Bracket size must be power of 2.');
        let bracket = [];

        // Build first-round matches
        let firstRound = [];
        for (let i = 0; i < size / 2; ++i) {
            let node = new BracketNode(0, i);
            node.players[0] = paddedPlayers[i * 2];
            node.players[1] = paddedPlayers[i * 2 + 1];
            node.match = this.createMatch(node.players[0], node.players[1], 0, i);
            firstRound.push(node);
        }
        bracket.push(firstRound);

        // Each subsequent round has half the matches
        for (let r = 1; r < totalRounds; ++r) {
            let previous = bracket[r - 1];
            let curr = [];
            for (let i = 0; i < previous.length / 2; ++i) {
                let node = new BracketNode(r, i);
                curr.push(node);
                // Attach children: winner of previous two matches advances here
                previous[i*2].child = node;
                previous[i*2+1].child = node;
            }
            bracket.push(curr);
        }
        this.rounds = bracket.length;
        this.bracket = bracket;
        this.status = 'active';
        this.scheduleAllMatches();
    };

    Tournament.prototype.createMatch = function(player1, player2, round, matchIdx) {
        return {
            id: `r${round}m${matchIdx}`,
            players: [player1, player2],
            scores: [0, 0],
            games: [], // Holds per-game result data
            status: (!player1 || !player2) ? 'bye' : 'scheduled', // scheduled, in-progress, done, bye
            winner: null,
            replayLinks: []
        };
    };

    Tournament.prototype.scheduleAllMatches = function() {
        // All bracket nodes already have matches, set their status
        for (let r = 0; r < this.bracket.length; ++r) {
            for (let mi = 0; mi < this.bracket[r].length; ++mi) {
                let node = this.bracket[r][mi];
                if (!node.players[0] || !node.players[1]) {
                    node.match.status = 'bye';
                    node.match.winner = node.players[0] || node.players[1] || null;
                }
            }
        }
    };

    // Admin: Manually set match result; for AI tournaments, can be automated
    Tournament.prototype.recordGameResult = function(round, matchIdx, winnerIdx, replayLink) {
        let node = this.bracket[round][matchIdx];
        let match = node.match;
        if (match.status === 'done' || match.status === 'bye') return;
        let loserIdx = (winnerIdx === 0) ? 1 : 0;
        match.scores[winnerIdx]++;
        match.games.push({
            winner: winnerIdx,
            loser: loserIdx,
            replay: replayLink || null
        });
        if (replayLink) match.replayLinks.push(replayLink);

        let winRequired = Math.ceil(this.bestOf / 2);
        if (match.scores[winnerIdx] >= winRequired) {
            match.status = 'done';
            match.winner = match.players[winnerIdx];
            // Advance winner to child node
            if (node.child) {
                let child = node.child;
                if (!child.players[0]) {
                    child.players[0] = match.winner;
                } else if (!child.players[1]) {
                    child.players[1] = match.winner;
                }
                if (!child.match) {
                    child.match = this.createMatch(child.players[0], child.players[1], child.round, child.matchIdx);
                } else {
                    child.match.players = [child.players[0], child.players[1]];
                }
                if (!child.players[0] || !child.players[1]) {
                    child.match.status = 'bye';
                    child.match.winner = child.players[0] || child.players[1] || null;
                }
            } else {
                // Tournament winner
                this.champion = match.winner;
                this.status = 'finished';
                Tournament.tournamentHistory.push(this.exportResults());
            }
        } else {
            match.status = 'in-progress';
        }
    };

    Tournament.prototype.getStats = function() {
        // Returns win/loss for all players in this tournament
        let stats = {};
        for (let r = 0; r < this.bracket.length; ++r) {
            for (let mi = 0; mi < this.bracket[r].length; ++mi) {
                let m = this.bracket[r][mi].match;
                if (!m) continue;
                for (let i = 0; i < 2; ++i) {
                    let p = m.players[i];
                    if (p) {
                        if (!stats[p.id]) stats[p.id] = { player: p, wins: 0, losses: 0, games: 0 };
                        if (m.status === 'done') {
                            if (m.winner && m.winner.id === p.id) stats[p.id].wins++;
                            else stats[p.id].losses++;
                        }
                        stats[p.id].games += m.games.length;
                    }
                }
            }
        }
        this.stats = stats;
        return stats;
    };
    
    Tournament.prototype.exportResults = function() {
        // Returns summary of previous tournament
        return {
            champion: this.champion ? deepClone(this.champion) : null,
            bestOf: this.bestOf,
            size: this.size,
            date: new Date().toISOString(),
            stats: this.getStats(),
            bracket: deepClone(this.bracket)
        };
    };

    Tournament.prototype.renderBracket = function(containerId) {
        if (typeof document === 'undefined') return;
        let container = document.getElementById(containerId);
        if (!container) {
            container = document.createElement('div');
            container.id = containerId;
            document.body.appendChild(container);
        }
        container.innerHTML = bracketHtmlTree(this);
        // Attach click handlers for admin controls
        if (this.admin && this.status !== 'finished') {
            let btns = container.querySelectorAll('.bracket-set-btn');
            for (let i=0;i<btns.length;i++) {
                btns[i].onclick = (e)=>{
                    let round = parseInt(e.target.dataset.round);
                    let mid = parseInt(e.target.dataset.match);
                    let win = parseInt(e.target.dataset.winner);
                    this.recordGameResult(round, mid, win, null);
                    this.renderBracket(containerId);
                };
            }
        }
    };

    Tournament.prototype.renderStats = function(containerId) {
        if (typeof document === 'undefined') return;
        let container = document.getElementById(containerId);
        if (!container) {
            container = document.createElement('div');
            container.id = containerId;
            document.body.appendChild(container);
        }
        let stats = this.getStats();
        let html = `<h3>Tournament Stats</h3><table class="tr-stats"><tr><th>Player</th><th>Wins</th><th>Losses</th><th>Games</th></tr>`;
        for (let id in stats) {
            let s = stats[id];
            html += `<tr><td>${s.player.name}</td><td>${s.wins}</td><td>${s.losses}</td><td>${s.games}</td></tr>`;
        }
        html += `</table>`;
        container.innerHTML = html;
    };

    Tournament.prototype.renderHistory = function(containerId) {
        if (typeof document === 'undefined') return;
        let container = document.getElementById(containerId);
        if (!container) {
            container = document.createElement('div');
            container.id = containerId;
            document.body.appendChild(container);
        }
        let history = Tournament.tournamentHistory;
        let html = `<h3>Past Tournaments</h3>`;
        if (!history.length) html += `<p>No tournaments yet.</p>`;
        else for (let t=0; t<history.length; ++t) {
            let th = history[t];
            html += `<div class="tr-history-item"><b>${th.date.slice(0,16).replace('T',' ')}</b> | `;
            html += `<span style="color:#ffd700">Champion: ${th.champion ? th.champion.name : '-'}</span> <br>`;
            html += `Best-of-${th.bestOf} | Size: ${th.size} <br>`;
            html += `<a href="#" onclick="alert('Not implemented: view full results')">View Bracket</a>`;
            html += `</div>`;
        }
        container.innerHTML = html;
    };

    // Bracket HTML tree render (side-by-side)
    function bracketHtmlTree(tourn) {
        let html = `<h2>Tournament Bracket</h2><div class='tr-bracket-outer'><div class='tr-bracket'>`;
        let rounds = tourn.bracket;
        for (let r = 0; r < rounds.length; ++r) {
            html += `<div class='tr-round'><div class='tr-round-label'>Round ${r + 1}</div>`;
            for (let mi = 0; mi < rounds[r].length; ++mi) {
                let node = rounds[r][mi];
                let m = node.match;
                let p1 = node.players[0], p2 = node.players[1];
                let n1 = p1 ? p1.name : '---BYE---';
                let n2 = p2 ? p2.name : '---BYE---';
                let winner = (m && m.winner) ? (m.winner.id === (p1 && p1.id) ? 0 : 1) : null;
                let statusClass = (m.status === 'done') ? 'done' : (m.status === 'in-progress' ? 'inprog' : (m.status === 'bye' ? 'bye' : 'sched'));
                html += `<div class='tr-match tr-match-${statusClass}'>`;
                html += `<div class='tr-matchnames'>`;
                html += `<span class='tr-p1' style='${winner==0?"font-weight:bold;color:#33ff62;":''''}'>${n1}</span>`;
                html += ` <span class='tr-vs'>vs</span> `;
                html += `<span class='tr-p2' style='${winner==1?"font-weight:bold;color:#33ff62;":''''}'>${n2}</span>`;
                html += `</div>`;
                // Scores & replay link
                if (m) {
                    html += `<div class='tr-scorebox'>`;
                    html += `${m.scores[0]} - ${m.scores[1]}`;
                    if (m.replayLinks && m.replayLinks.length) {
                        for (let ri = 0; ri < m.replayLinks.length; ++ri) {
                            html += ` <a href="${m.replayLinks[ri]}" target="_blank" class="tr-replay-link">Replay ${ri + 1}</a>`;
                        }
                    }
                    html += `</div>`;
                }
                // Admin controls: set winner
                if (tourn.admin && m.status !== 'done' && m.status !== 'bye' && p1 && p2) {
                    html += `<div class='tr-admin-controls'>`;
                    html += `<button class='bracket-set-btn' data-round='${r}' data-match='${mi}' data-winner='0'>${n1} wins</button>`;
                    html += `<button class='bracket-set-btn' data-round='${r}' data-match='${mi}' data-winner='1'>${n2} wins</button>`;
                    html += `</div>`;
                }
                html += `</div>`;
            }
            html += `</div>`;
        }
        html += `</div></div>`;
        if (tourn.status === 'finished' && tourn.champion) {
            html += `<div class='tr-champion'>
                <h2>🏆 ${tourn.champion.name} is the Champion! 🏆</h2>
            </div>`;
        }
        return html;
    }

    // For global use
    if (typeof global !== 'undefined') global.Tournament = Tournament;
    if (typeof window !== 'undefined') window.Tournament = Tournament;

})(this);
