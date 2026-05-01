// tournament.js
// Implements Tetris Tournament Bracket System (Single Elimination)
(function(global) {

// ELO seeding utility
function sortByElo(players) {
    // Assume each player: { id, name, rating }
    return players.slice().sort((a, b) => b.rating - a.rating);
}

// Best-of settings
const BEST_OF_OPTIONS = [3, 5];

// Bracket Node: represents a single match in the bracket tree
class BracketMatch {
    constructor(id, round, playerA, playerB, bestOf = 3) {
        this.id = id; // Unique ID
        this.round = round; // 1 = first round
        this.playerA = playerA; // Player object or null (bye)
        this.playerB = playerB; // Player object or null (bye)
        this.scores = [0, 0]; // index 0 = A, 1 = B
        this.winner = null; // Player object
        this.loser = null; // Player object
        this.matchReplays = []; // Array of { gameId, winnerId, replayLink }
        this.scheduledTime = null; // Not implemented: For UI extension
        this.isComplete = false;
        this.bestOf = bestOf;
        this.child = null;
        this.parent = null;
    }
    getRemainingGames() {
        return Math.ceil(this.bestOf / 2) - Math.max(this.scores[0], this.scores[1]);
    }
    addResult(aWin, replayLink) {
        // aWin: true if Player A won, false if Player B
        if (aWin) {
            this.scores[0]++;
        } else {
            this.scores[1]++;
        }
        this.matchReplays.push({
            winnerId: aWin ? (this.playerA ? this.playerA.id : null) : (this.playerB ? this.playerB.id : null),
            replayLink: replayLink || null
        });
        // Determine winner (first to >bestOf/2)
        if (this.scores[0] > Math.floor(this.bestOf / 2)) {
            this.winner = this.playerA;
            this.loser = this.playerB;
            this.isComplete = true;
        } else if (this.scores[1] > Math.floor(this.bestOf / 2)) {
            this.winner = this.playerB;
            this.loser = this.playerA;
            this.isComplete = true;
        }
    }
    playerInMatch(id) {
        return (this.playerA && this.playerA.id === id) || (this.playerB && this.playerB.id === id);
    }
}

// Tournament State
class Tournament {
    constructor(players, opts = {}) {
        // players: [{ id, name, rating }]
        this.id = 't' + (+new Date()) + Math.floor(Math.random() * 1000000);
        this.players = sortByElo(players);
        this.options = {
            bestOf: BEST_OF_OPTIONS.includes(+opts.bestOf) ? +opts.bestOf : 3
        };
        this.rounds = [];
        this.matches = [];
        this.bracketTree = [];

        // Fix localStorage support for non-browser environments
        var _localStorage = null;
        if (typeof localStorage !== 'undefined') {
            _localStorage = localStorage;
        } else if (typeof global !== 'undefined' && global.localStorage) {
            _localStorage = global.localStorage;
        } else {
            // Shim for browserless environments using plain JS object
            let _memoryStore = {};
            _localStorage = {
                getItem: function(k){ return _memoryStore.hasOwnProperty(k) ? _memoryStore[k] : null; },
                setItem: function(k,v){ _memoryStore[k] = String(v); },
                removeItem: function(k){ delete _memoryStore[k]; },
                clear: function(){ _memoryStore = {}; }
            };
        }
        this._localStorage = _localStorage;
        this.history = Tournament.loadHistory(_localStorage);
        this.started = false;
        this.completed = false;
        this.champion = null;
        this.stats = null;
        this.adminPass = opts.adminPass || null; // simple string for management
        this.events = [];
        this._init();
    }

    _init() {
        // Calculate bracket size (must be 8, 16, 32!)
        let N = this.players.length;
        if (![8, 16, 32].includes(N)) {
            throw new Error('Unsupported bracket size. Use 8, 16, or 32 players.');
        }
        // Construct matches round-by-round
        let bestOf = this.options.bestOf;
        let currPlayers = this.players.slice();

        let matchId = 1;
        let round = 1;
        let currRound = [];
        // First round: pair by seeding (1 vs N, 2 vs N-1, ...)
        let pairs = [];
        for (let i = 0; i < currPlayers.length / 2; i++) {
            pairs.push([currPlayers[i], currPlayers[currPlayers.length - 1 - i]]);
        }
        for (let [a, b] of pairs) {
            let m = new BracketMatch(matchId++, round, a, b, bestOf);
            currRound.push(m);
            this.matches.push(m);
        }
        this.rounds.push(currRound);
        // Next rounds: build tree (next round has currPlayers.length/2 matches)
        let prevRound = currRound;
        while (prevRound.length > 1) {
            let nextRound = [];
            for (let i = 0; i < prevRound.length / 2; i++) {
                let m = new BracketMatch(matchId++, round + 1, null, null, bestOf);
                // Set parent linkage
                prevRound[2 * i].child = m;
                prevRound[2 * i + 1].child = m;
                m.parent = [prevRound[2 * i], prevRound[2 * i + 1]]; // used for upstream navigation
                nextRound.push(m);
                this.matches.push(m);
            }
            this.rounds.push(nextRound);
            prevRound = nextRound;
            round++;
        }
        this.bracketTree = this.rounds[0]; // Finals are at last round
    }

    // Schedule next match after each win
    advanceBracket() {
        // Walk through all matches: if a match winner and its child match is missing a player, slot it.
        for (let roundNum = 0; roundNum < this.rounds.length - 1; roundNum++) {
            const curr = this.rounds[roundNum];
            const next = this.rounds[roundNum + 1];
            for (let i = 0; i < curr.length; i++) {
                const m = curr[i];
                if (!m.isComplete || !m.child) continue;
                let parentMatch = m.child;
                // Find which slot (A or B) is empty
                if (!parentMatch.playerA) {
                    parentMatch.playerA = m.winner;
                } else if (!parentMatch.playerB) {
                    parentMatch.playerB = m.winner;
                }
            }
        }
        // Update champion if final match completed
        let finalRound = this.rounds[this.rounds.length - 1];
        if (finalRound && finalRound.length === 1 && finalRound[0].isComplete) {
            this.champion = finalRound[0].winner;
            this.completed = true;
            this.saveResult();
        }
    }

    currentMatches() {
        // Return list of matches currently being played (not yet complete, both players assigned)
        let actives = [];
        for (let matches of this.rounds) {
            for (let m of matches) {
                if (!m.isComplete && m.playerA && m.playerB) actives.push(m);
            }
        }
        return actives;
    }

    nextMatchForPlayer(playerId) {
        // Find player in incomplete match
        for (let matches of this.rounds) {
            for (let m of matches) {
                if (!m.isComplete && m.playerInMatch(playerId)) {
                    return m;
                }
            }
        }
        return null;
    }

    getPlayerBracketPath(playerId) {
        // Returns the path through the bracket for a given player
        let path = [];
        for (let matches of this.rounds) {
            for (let m of matches) {
                if (m.playerInMatch(playerId)) {
                    path.push(m);
                }
            }
        }
        return path;
    }

    matchById(matchId) {
        return this.matches.find(m => m.id === matchId);
    }

    // Admin Controls ----
    static adminAuth(pass, input) {
        return (pass && input && pass === input);
    }

    // Statistics (update after tournament ends)
    computeStats() {
        let gamesPlayed = 0;
        let totalScores = 0;
        let matchLengths = [];
        let champion = this.champion;
        let victories = {};
        for (let m of this.matches) {
            if (m.isComplete) {
                gamesPlayed += m.scores[0] + m.scores[1];
                totalScores += m.scores[0] + m.scores[1];
                matchLengths.push(m.scores[0] + m.scores[1]);
                if (m.winner) {
                    if (!victories[m.winner.name]) victories[m.winner.name] = 0;
                    victories[m.winner.name]++;
                }
            }
        }
        return {
            totalMatches: this.matches.length,
            totalGames: gamesPlayed,
            avgGamesPerMatch: (matchLengths.length ? (matchLengths.reduce((a, b) => a + b) / matchLengths.length).toFixed(2) : 0),
            championName: champion ? champion.name : '',
            victories: victories
        };
    }

    // Store previous tournament results
    saveResult() {
        let res = {
            id: this.id,
            champion: this.champion,
            date: (typeof Date !== 'undefined' && Date.prototype && Date.prototype.toLocaleString) ? new Date().toLocaleString() : (new Date().toString ? new Date().toString() : ''),
            stats: this.computeStats(),
            matches: this.matches.map(m => ({
                id: m.id,
                playerA: m.playerA && m.playerA.name,
                playerB: m.playerB && m.playerB.name,
                scores: m.scores.slice(),
                winner: m.winner && m.winner.name
            }))
        };
        Tournament.saveHistory(res, this._localStorage);
        this.history = Tournament.loadHistory(this._localStorage);
    }

    // These methods now accept localStorage parameter for test environment compatibility
    static saveHistory(entry, localStore) {
        let key = 'tournamentHistory';
        let arr = [];
        var _local = localStore;
        if (!_local) { // determine context
            if (typeof localStorage !== 'undefined') _local = localStorage;
        }
        if (_local && _local.getItem(key)) {
            arr = JSON.parse(_local.getItem(key));
        }
        arr.unshift(entry);
        if (arr.length > 10) arr = arr.slice(0, 10);
        if (_local) _local.setItem(key, JSON.stringify(arr));
    }
    static loadHistory(localStore) {
        let key = 'tournamentHistory';
        var _local = localStore;
        if (!_local) {
            if (typeof localStorage !== 'undefined') _local = localStorage;
        }
        if (_local && _local.getItem(key)) {
            return JSON.parse(_local.getItem(key));
        } else {
            return [];
        }
    }
}

// Bracket Visualization (DOM based)
function renderBracket(tree, options = {}) {
    // tree = array of first round matches
    // options: { containerId }
    let container = (typeof document !== 'undefined' ? document.getElementById(options.containerId || 'tournament-bracket') : null);
    if (!container && typeof document !== 'undefined') {
        container = document.createElement('div');
        container.id = 'tournament-bracket';
        document.body.appendChild(container);
    }
    if (!container) return;
    container.innerHTML = '';
    container.className = 'tournament-bracket-wrapper';
    // Prepare round cols
    let rounds = [];
    let maxRounds = 0;
    let ptr = tree;
    while (Array.isArray(ptr) && ptr.length > 0) {
        maxRounds++;
        ptr = ptr[0].child ? [ptr[0].child] : [];
    }
    for (let round = 0; round < maxRounds; round++) {
        rounds.push([]);
    }
    // Serialize matches per round for rendering
    let queue = [...tree];
    let roundIdx = 0;
    let roundOf = 0;
    let maxInRound = tree.length;
    while (roundIdx < maxRounds) {
        let thisRound = rounds[roundIdx];
        for (let i = 0; i < maxInRound; i++) {
            let match = queue.shift();
            if (!match) continue;
            thisRound.push(match);
            if (match.child) {
                queue.push(match.child);
            }
        }
        roundIdx++;
        maxInRound = Math.ceil(maxInRound / 2);
    }
    // Render columns
    for (let col = 0; col < rounds.length; col++) {
        let roundCol = null;
        if (typeof document !== 'undefined') {
            roundCol = document.createElement('div');
        } else {
            continue;
        }
        roundCol.className = 'bracket-round bracket-round-' + (col + 1);
        let label = document.createElement('div');
        label.className = 'bracket-round-label';
        label.innerText = 'Round ' + (col + 1);
        if (col === rounds.length - 1) label.innerText = 'Final';
        roundCol.appendChild(label);
        for (let mi = 0; mi < rounds[col].length; mi++) {
            let match = rounds[col][mi];
            let mDiv = document.createElement('div');
            mDiv.className = 'bracket-match' + (match.isComplete ? ' complete' : '');
            mDiv.setAttribute('data-match-id', match.id);
            let pa = match.playerA ? match.playerA.name : '[bye]';
            let pb = match.playerB ? match.playerB.name : '[bye]';
            let scoreStr = '';
            if (match.isComplete) {
                scoreStr = `<span class="bracket-score">${match.scores[0]} - ${match.scores[1]}</span>`;
            } else {
                scoreStr = `<span class="bracket-score">vs</span>`;
            }
            let plural = (match.bestOf > 1 ? ` <span class="bo-label">Bo${match.bestOf}</span>` : '');
            let replayHTML = '';
            if (match.matchReplays && match.matchReplays.length) {
                for (let r = 0; r < match.matchReplays.length; r++) {
                    replayHTML += `<a href="${match.matchReplays[r].replayLink || '#'}" target="_blank">Replay ${r + 1}</a> `;
                }
            }
            mDiv.innerHTML =
                `<div class="bracket-player bracket-player-a${match.winner === match.playerA ? ' winner' : ''}">${pa}</div>
                 <div class="bracket-vs">${scoreStr}${plural}</div>
                 <div class="bracket-player bracket-player-b${match.winner === match.playerB ? ' winner' : ''}">${pb}</div>
                 ${replayHTML ? `<div class="bracket-replays">${replayHTML}</div>` : ''}`;
            roundCol.appendChild(mDiv);
        }
        container.appendChild(roundCol);
    }
    // Champion Celebration
    let finalMatch = rounds[rounds.length - 1][0];
    if (finalMatch && finalMatch.isComplete) {
        let champBanner = document.createElement('div');
        champBanner.className = 'champion-banner';
        champBanner.innerHTML = `🏆 <b>Champion: ${finalMatch.winner ? finalMatch.winner.name : ''}</b> 🏆`;
        container.appendChild(champBanner);
        let fireworks = document.createElement('div');
        fireworks.className = 'fireworks';
        container.appendChild(fireworks);
    }
    // Tournament Stats (if available)
    if (options.stats) {
        let statDiv = document.createElement('div');
        statDiv.className = 'tournament-stats';
        statDiv.innerHTML = `<b>Stats:</b> <br>
            Total Matches: ${options.stats.totalMatches}<br>
            Total Games Played: ${options.stats.totalGames}<br>
            Avg Games per Match: ${options.stats.avgGamesPerMatch}<br>`;
        container.appendChild(statDiv);
    }
}

// Tournament Management panel
function renderTournamentAdmin(tournament, opts) {
    // opts: { containerId, onAdvance, onMatchScore }
    let container = (typeof document !== 'undefined' ? document.getElementById(opts.containerId || 'tournament-admin') : null);
    if (!container && typeof document !== 'undefined') {
        container = document.createElement('div');
        container.id = 'tournament-admin';
        document.body.appendChild(container);
    }
    if (!container) return;
    container.innerHTML = '';
    // Controls: advance match, reset bracket, etc
    // For each current match: manual score buttons
    let currMatches = tournament.currentMatches();
    for (let m of currMatches) {
        let row = document.createElement('div');
        row.className = 'admin-match-row';
        let pA = m.playerA ? m.playerA.name : '[bye]';
        let pB = m.playerB ? m.playerB.name : '[bye]';
        row.innerHTML = `<b>Round ${m.round}:</b> ${pA} vs ${pB} (Bo${m.bestOf}) ` +
            `<button data-match="${m.id}" data-win="A">+1 ${pA}</button>` +
            `<button data-match="${m.id}" data-win="B">+1 ${pB}</button>` +
            `<span>&nbsp;Score: ${m.scores[0]} - ${m.scores[1]}</span>`;
        container.appendChild(row);
    }
    // Attach event listeners
    container.onclick = function(evt) {
        let t = evt.target;
        if (t.tagName === 'BUTTON' && t.hasAttribute('data-match')) {
            let id = parseInt(t.getAttribute('data-match'));
            let win = t.getAttribute('data-win');
            let match = tournament.matchById(id);
            if (!match || match.isComplete) return;
            // Simulate match win (AI result or manual, no replay link for now)
            match.addResult(win === 'A', null);
            tournament.advanceBracket();
            if (typeof opts.onAdvance === 'function') opts.onAdvance();
        }
    };
}

// Minimal CSS for bracket visuals
function injectBracketCSS() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('tournament-bracket-css')) return;
    let style = document.createElement('style');
    style.id = 'tournament-bracket-css';
    style.innerHTML = `
.tournament-bracket-wrapper {
  display: flex;
  gap: 30px;
  margin: 30px 0 20px 0;
  justify-content: center;
  align-items: flex-start;
}
.bracket-round {
  display: flex;
  flex-direction: column;
  gap: 26px;
  min-width: 130px;
  align-items: center;
}
.bracket-round-label {
  font-weight: bold;
  margin-bottom: 12px;
  color: #ffd700;
  text-shadow: 1px 1px 6px #222;
}
.bracket-match {
  background: rgba(50,50,60,0.26);
  border-radius: 7px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.18);
  min-height: 62px;
  min-width: 111px;
  padding: 7px 8px 8px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 2px solid #6f86d6;
  position: relative;
  z-index: 2;
}
.bracket-match.complete {
  border: 2.5px solid #00ffa0;
  background: rgba(32, 32, 54, 0.27);
}
.bracket-player {
  font-weight: bold;
  font-size: 1.13em;
  color: #fff;
  padding: 2px 3px 1px 3px;
}
.bracket-player.winner {
  color: #ffd700;
  text-shadow: 0 1px 7px #443;
}
.bracket-score {
  font-size: 1.15em;
  margin: 4px 2px;
  color: #00ffa0;
  font-weight: bold;
}
.bo-label {font-size: 0.7em;color:#aaa;padding-left:2px;}
.bracket-vs {
  margin: 1px 0;
}
.champion-banner {
  background: linear-gradient(135deg, #ffd700 0%, #fad961 100%);
  color: #222;
  padding: 16px 44px;
  border-radius: 13px;
  font-size: 2em;
  font-weight: bold;
  box-shadow: 0 6px 32px 0px #444a;
  margin: 30px auto 12px auto;
}
.fireworks {
  min-height:64px;
  margin:0 auto 10px auto;
  background: url('data:image/svg+xml;utf8,<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="fireworks"><circle cx="32" cy="32" r="30" stroke="gold" stroke-width="2"/><circle cx="32" cy="32" r="24" stroke="deepskyblue" stroke-width="2"/><circle cx="32" cy="32" r="18" stroke="magenta" stroke-width="2"/><circle cx="32" cy="32" r="12" stroke="lime" stroke-width="2"/></g></svg>') center/contain no-repeat;
}
.tournament-stats {
  font-size: 1em;
  margin: 7px auto 0 auto;
  background: rgba(0,0,0,0.17);
  border-radius: 7px;
  padding: 7px 18px;
}
.admin-match-row {
  margin: 5px 0;
  font-size: 1em;
  background: rgba(20,20,44,0.25);
  border-radius: 6px;
  padding: 7px 12px;
  display: flex;
  align-items: center;
  gap: 9px;
}
`; 
    document.head.appendChild(style);
}

// Expose top-level API
const TournamentAPI = {
    BracketMatch,
    Tournament,
    renderBracket,
    renderTournamentAdmin,
    injectBracketCSS,
    sortByElo,
    BEST_OF_OPTIONS
};

if (typeof module !== 'undefined' && typeof module.exports !== 'undefined') {
    module.exports = TournamentAPI;
} else {
    global.Tournament = TournamentAPI;
}

})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
