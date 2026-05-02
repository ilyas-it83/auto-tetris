// tournament.js
// Vanilla JS Tournament Bracket System for Tetris AI
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Tournament = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function () {

    // Helper: Shuffle, deep clone, etc.
    function deepClone(obj) {
        // Node.js: Use util structuredClone if available, fallback to JSON
        if (typeof structuredClone === 'function') {
            try { return structuredClone(obj); } catch(e) {}
        }
        return JSON.parse(JSON.stringify(obj));
    }

    function shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }
    // Seed players by ELO
    function seedPlayers(players) {
        return players.slice().sort((a, b) => b.rating - a.rating);
    }
    
    // Bracket utilities
    function createBracket(players, size) {
        // Fill with byes if not enough
        const seeded = seedPlayers(players);
        let padded = seeded.slice(0, size);
        while (padded.length < size) {
            let i = padded.length;
            padded.push({id: 'bye' + i, name: 'BYE', rating: 0});
        }
        // Standard bracket pairing: 1-vs-8, 2-vs-7, ...
        let matches = [];
        for (let i = 0; i < size / 2; i++) {
            matches.push([padded[i], padded[size - 1 - i]]);
        }
        return matches;
    }

    function bracketRounds(size) {
        // e.g. 8: 3 rounds; 16: 4; 32: 5
        return Math.log2(size);
    }

    // Tournament class
    class Tournament {
        constructor(config) {
            this.name = config.name || "Tournament";
            this.size = config.size || 8;
            this.bestOf = config.bestOf || 3;
            this.players = deepClone(config.players || []);
            this.seedByElo = !!config.seedByElo;
            this.admin = config.admin || null;
            this.champion = null;
            this.history = [];
            this.stats = {
                matchesPlayed: 0,
                totalGames: 0,
                maxScore: 0,
                champions: []
            };
            this.replayLinks = {}; // {matchId: url}
            this.rounds = [];
            this.currentRound = 1;
            this.matchQueue = [];
            this.matchNotifications = [];
            this._initBracket();
        }

        _initBracket() {
            // Generate bracket
            this.rounds = [];
            let matches = createBracket(this.players, this.size);
            // add .winner property to all pairs (for browser rendering compatibility)
            matches.forEach(function(pair) {
                pair.winner = null;
            });
            this.rounds.push(matches);
            // For each round, generate placeholder for subsequent rounds
            let numRounds = bracketRounds(this.size);
            for (let r=1; r < numRounds; r++) {
                let prev = this.rounds[r-1];
                let newMatches = [];
                for (let i = 0; i < prev.length / 2; i++) {
                    let m = [null, null];
                    m.winner = null;
                    newMatches.push(m); // To be filled
                }
                this.rounds.push(newMatches);
            }
            this.currentRound = 1;
            this.scheduleMatches();
        }

        scheduleMatches() {
            // Creates all matches for current round
            this.matchQueue = [];
            const currentMatches = this.rounds[this.currentRound - 1];
            for (let i = 0; i < currentMatches.length; i++) {
                let pair = currentMatches[i];
                // Defensive fix: pair can be undefined/null
                if (!pair || !pair[0] || !pair[1]) continue;
                // Skip BYE matches
                if (pair[0].name === 'BYE' || pair[1].name === 'BYE') {
                    continue;
                }
                const matchId = `R${this.currentRound}-M${i}`;
                this.matchQueue.push({
                    id: matchId,
                    round: this.currentRound,
                    players: pair,
                    games: [],
                    winner: null,
                    bestOf: this.bestOf,
                    notified: false,
                    replay: null
                });
            }
        }

        startMatch(match) {
            // Simulate "best-of-N" between two AI players
            let scoreA = 0, scoreB = 0;
            for (let g = 1; g <= match.bestOf && scoreA < Math.ceil(match.bestOf/2) && scoreB < Math.ceil(match.bestOf/2); g++) {
                const winner = this._simulateGame(match.players[0], match.players[1]);
                match.games.push({game: g, winner: winner.id});
                if (winner.id === match.players[0].id) scoreA++;
                else scoreB++;
            }
            let w = scoreA > scoreB ? match.players[0] : match.players[1];
            match.winner = w;
            this.stats.matchesPlayed++;
            this.stats.totalGames += match.bestOf;
            this.updateBracket(match);
            // Champion celebration
            if (this.currentRound === bracketRounds(this.size)) {
                this.champion = w;
                this.stats.champions.push(w);
            }
        }

        _simulateGame(p1, p2) {
            // Simulate based on ELO rating, random factor
            let baseA = p1.rating || 1500;
            let baseB = p2.rating || 1500;
            let probA = 1 / (1 + Math.pow(10, (baseB - baseA) / 400));
            return Math.random() < probA ? p1 : p2;
        }

        updateBracket(match) {
            // Advance winner to next round
            let roundIdx = match.round - 1;
            let matches = this.rounds[roundIdx];
            let matchIdx = -1;
            // Find the match by id or by player id
            for (let i = 0; i < matches.length; i++) {
                if (matches[i] && matches[i][0] && matches[i][1] &&
                    matches[i][0].id === match.players[0].id && matches[i][1].id === match.players[1].id) {
                    matchIdx = i;
                    break;
                }
            }
            if (matchIdx === -1) {
                // fallback for BYE
                for (let i = 0; i < matches.length; i++) {
                    if (!matches[i]) continue;
                    // Logic: both sides can have BYEs
                    if ((matches[i][0] && matches[i][0].id === match.players[0].id) ||
                        (matches[i][1] && matches[i][1].id === match.players[1].id)) {
                        matchIdx = i;
                        break;
                    }
                }
                if (matchIdx === -1) return;
            }
            // Set the winner property for visual tree rendering (browser only)
            if (typeof matches[matchIdx].winner === 'undefined' || matches[matchIdx].winner === null) {
                matches[matchIdx].winner = match.winner;
            }
            if (roundIdx+1 < this.rounds.length) {
                // Put winner in next round
                let nextMatchIdx = Math.floor(matchIdx / 2);
                let pos = matchIdx % 2;
                if (!this.rounds[roundIdx+1][nextMatchIdx][pos]) {
                    this.rounds[roundIdx+1][nextMatchIdx][pos] = match.winner;
                }
            }
        }

        playTournamentAll() {
            // Play all rounds at once (AI)
            let numRounds = bracketRounds(this.size);
            for (let round = this.currentRound; round <= numRounds; round++) {
                let matches = this.rounds[round - 1];
                for (let i = 0; i < matches.length; i++) {
                    let pair = matches[i];
                    if (!pair || !pair[0] || !pair[1]) continue;
                    if (pair[0].name === 'BYE' && pair[1].name === 'BYE') {
                        // Both BYE, invalid, skip
                        continue;
                    }
                    if (pair[0].name === 'BYE') {
                        // Advance
                        this.updateBracket({
                            round,
                            players: pair,
                            winner: pair[1]
                        });
                        continue;
                    }
                    if (pair[1].name === 'BYE') {
                        this.updateBracket({
                            round,
                            players: pair,
                            winner: pair[0]
                        });
                        continue;
                    }
                    let match = {
                        round,
                        players: pair,
                        bestOf: this.bestOf,
                        games: [],
                        winner: null
                    };
                    this.startMatch(match);
                }
            }
            this.currentRound = numRounds;
            this.recordHistory();
        }

        recordHistory() {
            // Save tournament results
            let result = {
                name: this.name,
                champion: this.champion,
                // For test environment, standardize to ISO (no Date object in Node by default)
                date: (new Date()).toISOString(),
                players: deepClone(this.players),
                stats: deepClone(this.stats)
            };
            this.history.push(result);
        }

        getTournamentStats() {
            // Return statistics
            return deepClone(this.stats);
        }

        renderBracketTree(panelId) {
            if (typeof document === 'undefined') return;
            const panel = document.getElementById(panelId);
            if (!panel) return;
            panel.innerHTML = '';
            let rounds = this.rounds.length;
            let tree = document.createElement('div');
            tree.className = 'bracket-tree';
            // Visual bracket
            for (let r = 0; r < rounds; r++) {
                let roundDiv = document.createElement('div');
                roundDiv.className = 'bracket-round';
                roundDiv.innerHTML = `<h4>Round ${r+1}</h4>`;
                for (let m = 0; m < this.rounds[r].length; m++) {
                    let match = this.rounds[r][m];
                    let playerA = match[0] ? match[0].name : '';
                    let playerB = match[1] ? match[1].name : '';
                    let matchDiv = document.createElement('div');
                    matchDiv.className = 'bracket-match';
                    matchDiv.innerHTML = `<span class=\"player player-a\">${playerA}</span> vs <span class=\"player player-b\">${playerB}</span>`;
                    // If winner exists, highlight
                    if (r < this.currentRound && playerA && playerB && match.winner) {
                        matchDiv.innerHTML += ` <span class=\"winner\">Winner: ${match.winner.name}</span>`;
                    }
                    // Add replay link if exists
                    if (this.replayLinks[match.id]) {
                        matchDiv.innerHTML += ` <a href=\"${this.replayLinks[match.id]}\" target=\"_blank\">Replay</a>`;
                    }
                    roundDiv.appendChild(matchDiv);
                }
                tree.appendChild(roundDiv);
            }
            // Champion
            if (this.champion) {
                let champDiv = document.createElement('div');
                champDiv.className = 'bracket-champion';
                champDiv.innerHTML = `<h3>\ud83c\udfc6 Champion: ${this.champion.name} \ud83c\udfc6</h3>`;
                tree.appendChild(champDiv);
            }
            // Stats
            let stats = this.getTournamentStats();
            let statsDiv = document.createElement('div');
            statsDiv.className = 'bracket-stats';
            statsDiv.innerHTML = `<b>Stats:</b> Matches: ${stats.matchesPlayed}, Games: ${stats.totalGames}`;
            tree.appendChild(statsDiv);
            // Results history
            if (this.history.length > 0) {
                let histDiv = document.createElement('div');
                histDiv.className = 'bracket-history';
                histDiv.innerHTML = `<b>History:</b>`;
                this.history.forEach(h => {
                    let dateStr = '';
                    if (typeof h.date === 'string') {
                        try { dateStr = new Date(h.date).toLocaleString(); } catch(e) { dateStr = h.date; }
                    } else if (h.date instanceof Date) {
                        dateStr = h.date.toLocaleString();
                    } else {
                        dateStr = '' + h.date;
                    }
                    histDiv.innerHTML += `<div>${dateStr}: Champion - ${h.champion && h.champion.name ? h.champion.name : ''}</div>`;
                });
                tree.appendChild(histDiv);
            }
            panel.appendChild(tree);
        }

        adminControls(panelId) {
            if (typeof document === 'undefined') return;
            const panel = document.getElementById(panelId);
            if (!panel) return;
            panel.innerHTML = '';
            let ctrl = document.createElement('div');
            ctrl.className = 'admin-controls';
            // Best-of selector
            let bestOfSel = document.createElement('select');
            ['3', '5'].forEach(val => {
                let opt = document.createElement('option');
                opt.value = val;
                opt.text = 'Best of ' + val;
                bestOfSel.appendChild(opt);
            });
            bestOfSel.value = this.bestOf;
            bestOfSel.onchange = () => { this.bestOf = parseInt(bestOfSel.value); };
            // Bracket size
            let sizeSel = document.createElement('select');
            [8, 16, 32].forEach(val => {
                let opt = document.createElement('option');
                opt.value = val;
                opt.text = val + ' Players';
                sizeSel.appendChild(opt);
            });
            sizeSel.value = this.size;
            sizeSel.onchange = () => {
                this.size = parseInt(sizeSel.value);
                this._initBracket();
                this.renderBracketTree('tournament-bracket-panel');
            };
            // Play button
            let playBtn = document.createElement('button');
            playBtn.textContent = 'Play Tournament';
            playBtn.onclick = () => {
                this.playTournamentAll();
                this.renderBracketTree('tournament-bracket-panel');
                this.championCelebration();
            };
            // Reset
            let resetBtn = document.createElement('button');
            resetBtn.textContent = 'Reset Bracket';
            resetBtn.onclick = () => {
                this._initBracket();
                this.champion = null;
                this.renderBracketTree('tournament-bracket-panel');
            };
            // Seeding
            let seedBox = document.createElement('label');
            let seedCheck = document.createElement('input');
            seedCheck.type = 'checkbox';
            seedCheck.checked = this.seedByElo;
            seedCheck.onchange = () => { this.seedByElo = seedCheck.checked; this._initBracket(); this.renderBracketTree('tournament-bracket-panel'); };
            seedBox.appendChild(seedCheck);
            seedBox.appendChild(document.createTextNode('Seed by ELO'));

            ctrl.appendChild(document.createTextNode('Tournament Controls:'));
            ctrl.appendChild(document.createElement('br'));
            ctrl.appendChild(bestOfSel);
            ctrl.appendChild(sizeSel);
            ctrl.appendChild(seedBox);
            ctrl.appendChild(playBtn);
            ctrl.appendChild(resetBtn);
            panel.appendChild(ctrl);
        }

        championCelebration() {
            if (typeof document === 'undefined' || !this.champion) return;
            let panel = document.getElementById('tournament-bracket-panel');
            if (!panel) return;
            let fx = document.createElement('div');
            fx.className = 'champion-celebration';
            fx.innerHTML = `<span style=\"font-size:2.5em;\">\ud83c\udf89 ${this.champion.name} wins! \ud83c\udf89</span><br><span style=\"color:#ffd700;font-size:2em;\">\ud83c\udfc6</span>`;
            fx.style.animation = 'popChampion 1s cubic-bezier(0.52,1.65,0.65,1.1)';
            panel.appendChild(fx);
            setTimeout(()=>{ if(panel.contains(fx)) panel.removeChild(fx); }, 2500);
        }
    }

    return Tournament;
}));
