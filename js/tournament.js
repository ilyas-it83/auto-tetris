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
    // Util
    function shuffle(array, rng) {
        let arr = array.slice();
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function nextPow2(x) {
        return Math.pow(2, Math.ceil(Math.log2(x)));
    }

    function bracketSizeValid(size) {
        return size === 8 || size === 16 || size === 32;
    }

    function randomSeed() {
        return Math.floor(Math.random() * 100000000);
    }
    
    // Simple seeded PRNG Mulberry32
    function mulberry32(a) {
        return function() {
            var t = a += 0x6D2B79F5;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        }
    }

    /**
     * Match structure:
     *  - id: number
     *  - round: number
     *  - index: number (in-round)
     *  - playerA: playerId or null
     *  - playerB: playerId or null
     *  - winner: playerId or null
     *  - finished: bool
     *  - games: [{winner: playerId, seed, replayLink}]
     *  - bestOf: 3 or 5
     *  - replayLinks: []
     *  - scheduledTime: Date|null
     */

    // Player structure: {id, name, rating, ...}

    function Tournament(options) {
        this.id = options && options.id ? options.id : 'T_' + Date.now();
        this.seed = (options && options.seed) || randomSeed();
        this.players = (options && options.players) ? options.players.slice() : [];
        this.size = options && bracketSizeValid(options.size) ? options.size : 8;
        this.matches = [];
        this.status = 'not_started'; // not_started, running, finished
        this.rounds = [];
        this.matchFormat = options && options.matchFormat === 5 ? 5 : 3; // Best of 3 or 5
        this.byes = [];
        this.selectedMatch = null;
        this.history = options && options.history ? options.history : [];
        this.rng = mulberry32(this.seed);
        this.eloSeeded = true;
        this.adminOnly = false;
        this.champion = null;
    }

    Tournament.prototype.start = function() {
        if (!bracketSizeValid(this.size)) throw new Error('Invalid tournament size: ' + this.size);
        if (this.players.length < 2) throw new Error('Need at least 2 players for tournament.');
        // Seed by ELO
        let sortedPlayers = this.players.slice().sort(function(a,b) {
            return (b.rating||1500) - (a.rating||1500);
        });
        // Only take top N (N=8/16/32)
        sortedPlayers = sortedPlayers.slice(0, this.size);
        // If less than size, fill with byes
        let numByes = this.size - sortedPlayers.length;
        let playerList = sortedPlayers.slice();
        for (let i = 0; i < numByes; i++) {
            let byePlayer = {
                id: 'bye_'+i,
                name: 'Bye',
                rating: 0,
                isBye: true
            };
            playerList.push(byePlayer);
            this.byes.push(byePlayer);
        }
        // ELO seeded: standard algorithm for single elimination
        let seeds = this._getSeedArrangement(this.size);
        let bracketPlayers = [];
        for (let i = 0; i < seeds.length; i++) {
            bracketPlayers.push(playerList[seeds[i] - 1]);
        }
        // Build bracket matches
        this.matches = [];
        this.rounds = [];
        let roundSize = this.size;
        let roundNum = 1;
        let matchId = 1;
        let curPlayers = bracketPlayers;
        // First round
        let firstRound = [];
        for (let i = 0; i < roundSize; i += 2) {
            let m = {
                id: matchId++,
                round: roundNum,
                index: i / 2,
                playerA: curPlayers[i],
                playerB: curPlayers[i + 1],
                winner: null,
                finished: false,
                bestOf: this.matchFormat,
                games: [],
                scheduledTime: null
            };
            firstRound.push(m);
            this.matches.push(m);
        }
        this.rounds.push(firstRound);
        // Build next rounds recursively
        let prevRound = firstRound;
        while (prevRound.length > 1) {
            let nextRound = [];
            for (let j = 0; j < prevRound.length; j += 2) {
                let m = {
                    id: matchId++,
                    round: roundNum + 1,
                    index: j / 2,
                    playerA: null, // will be winner of prevRound[j]
                    playerB: null, // will be winner of prevRound[j+1]
                    parents: [prevRound[j].id, prevRound[j + 1].id],
                    finished: false,
                    winner: null,
                    bestOf: this.matchFormat,
                    games: [],
                    scheduledTime: null
                };
                nextRound.push(m);
                this.matches.push(m);
            }
            this.rounds.push(nextRound);
            prevRound = nextRound;
            roundNum++;
        }
        this.status = 'running';
        this.champion = null;
    };

    // Given N = 8/16/32, returns ELO bracket seeding (Swiss-system style)
    Tournament.prototype._getSeedArrangement = function(N) {
        // Returns array of seed indicies in pairing order
        // See: https://en.wikipedia.org/wiki/Single-elimination_tournament#Seeding
        // Used for fair ELO-based placement
        let order = [1, N];
        function build(arr) {
            if (arr.length * 2 > N) return arr;
            let next = [];
            for (let i = 0; i < arr.length; i++) {
                next.push(arr[i], N + 1 - arr[i]);
            }
            return build(next);
        }
        return build(order);
    };

    Tournament.prototype.getCurrentRound = function() {
        for (let i = 0; i < this.rounds.length; i++) {
            if (this.rounds[i].some(m => !m.finished)) {
                return i + 1;
            }
        }
        return this.rounds.length;
    };

    Tournament.prototype.getMatchById = function(id) {
        for (let i = 0; i < this.matches.length; i++) {
            if (this.matches[i].id === id) return this.matches[i];
        }
        return null;
    };

    Tournament.prototype.scheduleMatch = function(matchId, date) {
        let m = this.getMatchById(matchId);
        if (!m) return false;
        m.scheduledTime = date;
        // Notification stub: In a human multiplayer, would notify players
        return true;
    };

    Tournament.prototype.reportGameResult = function(matchId, winnerId, replayLink) {
        let m = this.getMatchById(matchId);
        if (!m || m.finished) return false;
        m.games.push({ winner: winnerId, replayLink: replayLink || null, seed: randomSeed() });
        let limit = Math.ceil(m.bestOf / 2);
        let winsA = 0, winsB = 0, pA = m.playerA, pB = m.playerB;
        for (let i = 0; i < m.games.length; i++) {
            if (m.games[i].winner === (pA && pA.id)) winsA++;
            if (m.games[i].winner === (pB && pB.id)) winsB++;
        }
        if (winsA >= limit) {
            m.winner = pA && pA.id;
            m.finished = true;
            this._advanceBracket(m, m.winner);
            this._pushResultHistory(matchId, m.winner, m.games);
            if (this._maybeSetChampion(m, m.winner)) this.status = 'finished';
            return true;
        } else if (winsB >= limit) {
            m.winner = pB && pB.id;
            m.finished = true;
            this._advanceBracket(m, m.winner);
            this._pushResultHistory(matchId, m.winner, m.games);
            if (this._maybeSetChampion(m, m.winner)) this.status = 'finished';
            return true;
        }
        // Not finished
        return false;
    };

    Tournament.prototype._advanceBracket = function(match, winnerId) {
        // Find next round match that takes this as a parent, fill slot
        let curRoundIdx = match.round - 1;
        if (curRoundIdx + 1 >= this.rounds.length) return;
        let nextRound = this.rounds[curRoundIdx + 1];
        for (let i = 0; i < nextRound.length; i++) {
            let m = nextRound[i];
            if (m.parents && m.parents.indexOf(match.id) !== -1) {
                let isA = (m.parents[0] === match.id);
                if (isA) m.playerA = this._findPlayerById(winnerId);
                else m.playerB = this._findPlayerById(winnerId);
            }
        }
    };

    Tournament.prototype._findPlayerById = function(playerId) {
        for (let i = 0; i < this.players.length; i++) {
            if (this.players[i].id === playerId) return this.players[i];
        }
        // Possibly a Bye
        for (let b = 0; b < this.byes.length; b++) {
            if (this.byes[b].id === playerId) return this.byes[b];
        }
        return null;
    };

    Tournament.prototype._pushResultHistory = function(matchId, winnerId, games) {
        this.history.push({
            match: matchId,
            winner: winnerId,
            games: JSON.parse(JSON.stringify(games)),
            time: new Date().toISOString()
        });
    };

    Tournament.prototype._maybeSetChampion = function(match, winnerId) {
        let inFinal = (match.round === this.rounds.length && match.finished);
        if (inFinal) {
            this.champion = this._findPlayerById(winnerId);
            return true;
        }
        return false;
    };

    Tournament.prototype.getChampionCelebration = function() {
        var c = this.champion;
        if (!c) return '';
        return '<div class="champion-pop">\uD83C\uDFC6 ' + (c.name || 'Champion') + ' wins the tournament!</div>';
    };

    Tournament.prototype.getResultsHistoryHTML = function() {
        if (!this.history || this.history.length === 0) return '<i>No results yet</i>';
        let str = '<table class="t-history"><tr><th>Match</th><th>Winner</th><th>Replay</th><th>Games</th><th>Time</th></tr>';
        for (let i = 0; i < this.history.length; i++) {
            let h = this.history[i];
            let winner = this._findPlayerById(h.winner);
            let replays = h.games.map(
                function(g, idx) {
                    return g.replayLink ? '<a href="' + g.replayLink + '" target="_blank">#' + (idx+1) + '</a>' : ('#'+(idx+1));
                }
            ).join(', ');
            str += '<tr>' +
                '<td>' + h.match + '</td>' +
                '<td>' + (winner ? winner.name : h.winner) + '</td>' +
                '<td>' + replays + '</td>' +
                '<td>' + h.games.length + '</td>' +
                '<td>' + (h.time ? h.time.replace('T', ' ').slice(0, 19) : '') + '</td>' +
            '</tr>';
        }
        str += '</table>';
        return str;
    };

    Tournament.prototype.getStatisticsHTML = function() {
        let stat = {
            totalMatches: this.matches.length,
            totalGames: 0,
            longestSet: {len: 0, match: null},
            averageGames: 0,
            champion: this.champion && this.champion.name
        };
        let finished = 0;
        for (let i = 0; i < this.matches.length; i++) {
            let m = this.matches[i];
            if (m.finished) {
                finished++;
                stat.totalGames += m.games.length;
                if (m.games.length > stat.longestSet.len) stat.longestSet = {len: m.games.length, match: m.id};
            }
        }
        stat.averageGames = finished > 0 ? (stat.totalGames / finished).toFixed(2) : 0;
        return '<ul class="t-stat">\
            <li>Total Matches: ' + stat.totalMatches + '</li>\
            <li>Total Games: ' + stat.totalGames + '</li>\
            <li>Average Games per Match: ' + stat.averageGames + '</li>\
            <li>Longest Set: #' + (stat.longestSet.match||'-') + ' (' + stat.longestSet.len + ' games)</li>\
            <li>Champion: ' + (stat.champion || '-') + '</li>\
        </ul>';
    };

    Tournament.prototype.renderBracket = function() {
        if (typeof document === 'undefined') return; // Not in browser
        let bracketDiv = document.getElementById('tournament-bracket');
        if (!bracketDiv) {
            bracketDiv = document.createElement('div');
            bracketDiv.id = 'tournament-bracket';
            bracketDiv.className = 'tournament-bracket';
            document.body.appendChild(bracketDiv);
        }
        bracketDiv.innerHTML = '';
        let tree = this._buildBracketTree();
        bracketDiv.appendChild(tree);
        // Champion effect
        let champDiv = document.createElement('div');
        champDiv.id = 'tournament-champion';
        champDiv.innerHTML = this.getChampionCelebration();
        bracketDiv.appendChild(champDiv);
        // Results history
        let histDiv = document.createElement('div');
        histDiv.id = 'tournament-results';
        histDiv.innerHTML = '<h3>Results History</h3>' + this.getResultsHistoryHTML();
        bracketDiv.appendChild(histDiv);
        // Stats
        let statsDiv = document.createElement('div');
        statsDiv.id = 'tournament-stats';
        statsDiv.innerHTML = '<h3>Statistics</h3>' + this.getStatisticsHTML();
        bracketDiv.appendChild(statsDiv);
    };

    Tournament.prototype._buildBracketTree = function() {
        // Returns DOM element with bracket tournament as nested UL > LI > UL ...
        let wrap = document.createElement('div');
        wrap.className = 't-bracket-wrap';
        let N = this.size;
        let rounds = this.rounds;
        let rootUL = document.createElement('ul');
        rootUL.className = 'bracket-ul r-1';
        for (let i = 0; i < rounds[0].length; i++) {
            let match = rounds[0][i];
            let li = this._renderMatchRecursive(match, 0, rounds);
            rootUL.appendChild(li);
        }
        wrap.appendChild(rootUL);
        return wrap;
    };

    Tournament.prototype._renderMatchRecursive = function(match, roundIdx, rounds) {
        let li = document.createElement('li');
        li.className = 'bracket-match r-' + (roundIdx + 1); // e.g. r-1
        let playerTitle = function(player) {
            if (!player) return '<i>(?)</i>';
            let display = player.name || player.id || '?';
            let rating = player.rating ? ' <span class="br-seed">(' + player.rating + ')</span>' : '';
            return display + rating;
        };
        let pA = match.playerA, pB = match.playerB;
        let winner = match.winner;
        let bo = match.bestOf || 3;
        let glinks = match.games.map(function(g, idx) {
            return g.replayLink ? '<a class="match-replay" href="' + g.replayLink + '" target="_blank">#' + (idx + 1) + '</a>' : ('#' + (idx + 1));
        }).join(', ');
        li.innerHTML =
            '<div class="match-box' + (winner ? ' finished' : '') + '">' +
                '<span class="playerA' + (winner === (pA && pA.id) ? ' match-winner' : '') + '">' + playerTitle(pA) + '</span>' +
                '<span class="vs">vs</span>' +
                '<span class="playerB' + (winner === (pB && pB.id) ? ' match-winner' : '') + '">' + playerTitle(pB) + '</span>' +
                (match.finished ? '<span class="set-score">Score: ' +
                    match.games.filter(function(g){return g.winner=== (pA&&pA.id);}).length + '-' + match.games.filter(function(g){return g.winner=== (pB&&pB.id);}).length + '</span>' :
                    '<span class="set-format">BO' + bo + '</span>') +
                '<span class="replays">' + glinks + '</span>' +
            '</div>';
        // Recursively add child matches for next rounds: Only if exists
        if (roundIdx + 1 < rounds.length) {
            let nextRound = rounds[roundIdx + 1];
            // Find match in nextRound where this is parent
            for (let i = 0; i < nextRound.length; i++) {
                let child = nextRound[i];
                if (child.parents && child.parents.indexOf(match.id) !== -1) {
                    let sub = document.createElement('ul');
                    sub.className = 'bracket-ul r-' + (roundIdx + 2);
                    sub.appendChild(this._renderMatchRecursive(child, roundIdx + 1, rounds));
                    li.appendChild(sub);
                }
            }
        }
        return li;
    };

    Tournament.prototype.adminControlsHTML = function() {
        // Render admin panel for manual bracket management
        let self = this;
        let html = '<div class="tournament-admin">\
            <h3>Tournament Controls</h3>\
            <label>Best of: <select id="admin-bestof"><option value="3"' + (this.matchFormat==3?' selected':'') + '>3</option><option value="5"' + (this.matchFormat==5?' selected':'') + '>5</option></select></label>';
        html += '<button id="admin-start-tourn">Start Tournament</button>';
        return html;
    };

    Tournament.prototype.attachAdminHandlers = function() {
        let self = this;
        let startBtn = document.getElementById('admin-start-tourn');
        let boSel = document.getElementById('admin-bestof');
        if (startBtn) {
            startBtn.onclick = function() {
                let bo = parseInt(boSel && boSel.value || '3', 10);
                self.matchFormat = bo;
                self.start();
                setTimeout(function() { self.renderBracket(); }, 10);
            };
        }
    };

    return Tournament;
}));
