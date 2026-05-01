/**
 * tournament.js
 * Pure vanilla JS Tournament Bracket Logic for Tetris AI Tournament
 */

class Tournament {
    constructor(opts) {
        this.maxPlayers = opts && opts.maxPlayers ? opts.maxPlayers : 8; // 8, 16, 32 supported
        this.bestOf = opts && opts.bestOf ? opts.bestOf : 3; // Match length (3 or 5)
        this.players = []; // [{ id, name, rating, seed }]
        this.bracket = [];
        this.matches = [];
        this.rounds = [];
        this.status = 'not_started'; // 'not_started', 'in_progress', 'finished'
        this.champion = null;
        this.stats = {
            startTime: null,
            endTime: null,
            totalMatches: 0,
        };
        this.history = this._fetchHistory();
    }

    /**
     * Adds players to the tournament. Takes an array of player objects,
     * assigns seeds, sorts by ELO, and seeds for bracket distribution.
     */
    addPlayers(players) {
        // players: array of objects like { id, name, rating }
        this.players = players.map(function(p, i) {
            return Object.assign({}, p, { seed: i + 1 });
        });
        this.players = this._sortByELO(this.players);
        this.players = this._seedPlayers(this.players);
    }

    /**
     * Starts the tournament, generates bracket, rounds, matches, and sets status.
     */
    startTournament() {
        if (!Array.isArray(this.players) || this.players.length < 2) {
            throw new Error('Tournament needs at least 2 players');
        }
        this.status = 'in_progress';
        this.stats.startTime = Date.now();
        this.bracket = this._generateBracket();
        this.rounds = this._generateRounds(this.bracket);
        this.matches = this._flattenRounds(this.rounds);
        this._saveState();
    }

    getCurrentRoundNumber() {
        for (let i = 0; i < this.rounds.length; i++) {
            if (this.rounds[i].some(function(match) { return match.status !== 'finished'; })) {
                return i + 1;
            }
        }
        return this.rounds.length;
    }

    getCurrentRoundMatches() {
        for (let i = 0; i < this.rounds.length; i++) {
            if (this.rounds[i].some(function(m) { return m.status !== 'finished'; })) {
                return this.rounds[i];
            }
        }
        return [];
    }

    getMatchById(matchId) {
        return this.matches.find(function(m) { return m.id === matchId; });
    }

    /**
     * Reports a match result, updates bracket, propagates winner.
     */
    reportMatchResult(matchId, winnerId, replayUrl) {
        var match = this.getMatchById(matchId);
        if (!match || match.status === 'finished') return;

        match.status = 'finished';
        match.winner = winnerId;
        match.replay = replayUrl || null;
        match.completedOn = Date.now();

        // Propagate winner to next match
        if (typeof match.nextMatchId === 'number' && typeof match.slotInNext === 'number') {
            var advMatch = this.getMatchById(match.nextMatchId);
            if (advMatch && Array.isArray(advMatch.players) && advMatch.players.length > match.slotInNext) {
                var winnerPlayer = this.players.find(function(p) { return p.id === winnerId; });
                advMatch.players[match.slotInNext] = winnerPlayer || null;
            }
        }
        this._maybeAutoFillNextRound();
        this._advanceBracket();
        this._saveState();
    }

    // Helper: autofill next round with previous round winners
    _maybeAutoFillNextRound() {
        for (var roundIdx = 0; roundIdx < this.rounds.length - 1; roundIdx++) {
            var round = this.rounds[roundIdx];
            var allFinished = round.every(function(m) { return m.status === 'finished'; });
            if (!allFinished) continue;
            var nextRound = this.rounds[roundIdx + 1];
            for (var m = 0; m < nextRound.length; m++) {
                for (var slot = 0; slot < 2; slot++) {
                    if (!nextRound[m].players[slot]) {
                        // Fill slot if corresponding previous-round winner available
                        var prevMatchIdx = m * 2 + slot;
                        if (round[prevMatchIdx] && round[prevMatchIdx].winner) {
                            var winnerPlayer = this.players.find(function(p) { return p.id === round[prevMatchIdx].winner; });
                            nextRound[m].players[slot] = winnerPlayer || null;
                        }
                    }
                }
            }
        }
    }

    _advanceBracket() {
        // If all matches finished, set tournament as finished and determine champion
        var unfinished = this.matches.filter(function(m) { return m.status !== 'finished'; });
        if (unfinished.length === 0) {
            this.status = 'finished';
            this.stats.endTime = Date.now();
            this.champion = this._findChampion();
            this._addToHistory({
                champion: this.champion,
                startTime: this.stats.startTime,
                endTime: this.stats.endTime,
                players: this.players.map(function(p) { return { id: p.id, name: p.name, rating: p.rating }; }),
                matches: this.matches.map(function(m) {
                    return {
                        id: m.id,
                        winner: m.winner,
                        players: m.players.map(function(p) { return p ? p.id : null; })
                    };
                })
            });
        }
    }

    getBracketTree() {
        return this.bracket;
    }

    getChampion() {
        return this.champion;
    }

    _findChampion() {
        if (!this.rounds.length) return null;
        var finalRound = this.rounds[this.rounds.length - 1];
        var finalMatch = finalRound[0];
        if (finalMatch && finalMatch.status === 'finished' && finalMatch.winner) {
            var champ = this.players.find(function(p) { return p.id === finalMatch.winner; });
            return champ || null;
        }
        return null;
    }

    /**
     * Sort by descending ELO (best = 1st seed)
     */
    _sortByELO(players) {
        var clone = players.slice();
        clone.sort(function(a, b) { return b.rating - a.rating; });
        return clone.map(function(p, i) {
            var copy = Object.assign({}, p);
            copy.seed = i + 1;
            return copy;
        });
    }

    /**
     * Arrange players into bracket-seeded order.
     */
    _seedPlayers(players) {
        var n = players.length;
        var seeding;
        if (n === 8) seeding = [1, 8, 4, 5, 3, 6, 2, 7];
        else if (n === 16) seeding = [1, 16, 8, 9, 5, 12, 4, 13, 3, 14, 6, 11, 7, 10, 2, 15];
        else if (n === 32) seeding = [1, 32, 16, 17, 8, 25, 9, 24, 5, 28, 12, 21, 13, 20, 4, 29, 3, 30, 14, 19, 11, 22, 6, 27, 7, 26, 10, 23, 15, 18, 2, 31];
        else seeding = Array(n).fill(0).map(function(_, i) { return i + 1; });
        var seedMap = {};
        players.forEach(function(p) { seedMap[p.seed] = p; });
        var newOrder = [];
        for (var i = 0; i < seeding.length; i++) {
            if (seedMap[seeding[i]]) newOrder.push(seedMap[seeding[i]]);
        }
        return newOrder.length === players.length ? newOrder : players;
    }

    /**
     * Returns a tree for bracket rounds. [ [0,1], [2,3], ... ]
     */
    _generateBracket() {
        var count = this.players.length;
        var rounds = Math.log2(count);
        var treeStruct = [this.players.map(function(_, i) { return i; })];
        for (var i = 0; i < rounds; i++) {
            var last = treeStruct[treeStruct.length - 1];
            var next = [];
            for (var j = 0; j < last.length; j += 2) {
                next.push([last[j], last[j + 1]]);
            }
            treeStruct.push(next);
        }
        return treeStruct;
    }

    /**
     * Returns an array of rounds, each containing match objects
     */
    _generateRounds(bracket) {
        var matchId = 1;
        var rounds = [];
        for (var r = 1; r < bracket.length; r++) {
            var curr = bracket[r];
            var roundMatches = [];
            for (var i = 0; i < curr.length; i++) {
                var playersIdx = Array.isArray(curr[i]) && typeof curr[i][0] === 'number' ? [curr[i][0], curr[i][1]] : [null, null];
                var match = {
                    id: matchId++,
                    round: r,
                    players: [playersIdx[0] != null ? this.players[playersIdx[0]] : null, playersIdx[1] != null ? this.players[playersIdx[1]] : null],
                    status: 'pending',
                    winner: null,
                    bestOf: this.bestOf,
                    nextMatchId: null,
                    slotInNext: null, // 0 or 1 for left/right
                    replay: null
                };
                roundMatches.push(match);
            }
            rounds.push(roundMatches);
        }
        // Assign nextMatchId, slotInNext for auto-advance
        for (var r2 = 0; r2 < rounds.length - 1; r2++) {
            var currRound = rounds[r2];
            var nextRound = rounds[r2 + 1];
            for (var im = 0; im < currRound.length; im++) {
                var nextIdx = Math.floor(im / 2);
                var slot = im % 2;
                currRound[im].nextMatchId = nextRound[nextIdx].id;
                currRound[im].slotInNext = slot;
            }
        }
        return rounds;
    }

    _flattenRounds(rounds) {
        return rounds.reduce(function(acc, round) { return acc.concat(round); }, []);
    }

    // Browser localStorage State
    _saveState() {
        var state = JSON.stringify({
            maxPlayers: this.maxPlayers,
            bestOf: this.bestOf,
            players: this.players,
            bracket: this.bracket,
            matches: this.matches,
            rounds: this.rounds,
            status: this.status,
            champion: this.champion,
            stats: this.stats
        });
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem('tournamentState', state);
        }
    }

    _fetchHistory() {
        if (typeof localStorage === 'undefined') return [];
        var str = localStorage.getItem('tournamentHistory');
        return str ? JSON.parse(str) : [];
    }

    _addToHistory(entry) {
        this.history.unshift(entry);
        if (this.history.length > 12) this.history.length = 12;
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem('tournamentHistory', JSON.stringify(this.history));
        }
    }

    resetHistory() {
        if (typeof localStorage !== 'undefined') {
            localStorage.removeItem('tournamentHistory');
        }
        this.history = [];
    }
}
