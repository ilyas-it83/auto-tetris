// tournament.js
// Implements a single-elimination tournament bracket system with ELO seeding, match scheduling, statistics, and bracket visualization

(function(){

class Tournament {
    constructor(options = {}) {
        this.size = Tournament.getValidBracketSize(options.size || 8);
        this.matchType = options.matchType === 5 ? 5 : 3; // best-of-3 (default) or best-of-5
        this.players = [];
        this.seeds = [];
        this.bracket = [];
        this.currentRound = 0;
        this.status = 'pending'; // 'pending', 'running', 'finished'
        this.matches = [];
        this.matchResults = [];
        this.adminMode = !!options.adminMode;
        this.notifications = [];
        this.history = Tournament.loadHistory();
        this.stats = { matchesPlayed: 0, gamesPlayed: 0 };
        this.champion = null;
        this.id = 't-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
    }

    static getValidBracketSize(n) {
        const valid = [8, 16, 32];
        for (let v of valid) if (n <= v) return v;
        return valid[valid.length-1];
    }

    static loadHistory() {
        if (typeof window !== 'undefined' && window.localStorage && window.localStorage.tournamentHistory) {
            try {
                return JSON.parse(window.localStorage.tournamentHistory) || [];
            } catch (e) {}
        } else if (typeof global !== 'undefined' && global.tournamentHistory) {
            try {
                return JSON.parse(global.tournamentHistory) || [];
            } catch (e) {}
        }
        return [];
    }

    static saveHistory(history) {
        if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.tournamentHistory = JSON.stringify(history);
        } else if (typeof global !== 'undefined') {
            global.tournamentHistory = JSON.stringify(history);
        }
    }

    addPlayers(players) {
        // Expects array of { id, name, rating }
        this.players = players.slice(0, this.size);
        // If less than required, fill with AI bots
        while (this.players.length < this.size) {
            this.players.push({ id: 'bot_' + (this.players.length+1), name: 'AI Bot ' + (this.players.length+1), rating: 1000 });
        }
        this.seedPlayersByELO();
    }

    seedPlayersByELO() {
        // Descending sort by ELO, assign seeds
        this.players.sort((a, b) => (b.rating||1000) - (a.rating||1000));
        this.seeds = this.players.map(p => p.id);
    }

    generateBracket() {
        // Single elimination bracket, simple seeding, standard pairing
        const n = this.size;
        let pairings = [];
        // Standard seeding logic: 1 vs N, 2 vs N-1, 3 vs N-2...
        for (let i = 0; i < n/2; i++) {
            pairings.push([this.seeds[i], this.seeds[n-1-i]]);
        }
        this.bracket = [pairings];
        this.matches = pairings.map((pair, idx) => this.createMatch(pair[0], pair[1], 1, idx));
        this.currentRound = 1;
        this.status = 'running';
    }

    createMatch(playerAId, playerBId, round, index) {
        return {
            id: `${this.id}-r${round}-m${index}`,
            tournamentId: this.id,
            round: round,
            index: index,
            playerA: this.getPlayer(playerAId),
            playerB: this.getPlayer(playerBId),
            gamesNeeded: Math.ceil(this.matchType/2),
            gamesPlayed: [], // array of {winnerId, replay, scoreA, scoreB, tetrisCountA, tetrisCountB}
            winnerId: null,
            scheduled: false,
            notified: false
        };
    }

    getPlayer(pid) {
        return this.players.find(p => p.id === pid);
    }

    scheduleNextMatches() {
        // For new round: generate pairs from previous round's winners
        if (this.status !== 'running') return;
        const prevRound = this.bracket[this.currentRound-1] || [];
        let winners = [];
        // Only consider matches from the current round
        for (let match of this.matches.filter(m => m.round === this.currentRound)) {
            winners.push(match.winnerId);
        }
        // Remove undefined (incomplete matches)
        winners = winners.filter(Boolean);
        if (winners.length === 0) return;
        // If only one winner, tournament is over
        if (winners.length === 1) {
            this.champion = this.getPlayer(winners[0]);
            this.status = 'finished';
            this.saveResult();
            return;
        }
       
        // If all matches in the round have a winner and the number of winners is half of the previous round's matches, go to next round
        if (winners.length === prevRound.length) {
            let nextRound = [];
            for (let i = 0; i < winners.length/2; i++) {
                nextRound.push([winners[2*i], winners[2*i+1]]);
            }
            this.bracket.push(nextRound);
            const round = this.currentRound + 1;
            for (let i = 0; i < nextRound.length; i++) {
                this.matches.push(this.createMatch(nextRound[i][0], nextRound[i][1], round, i));
            }
            this.currentRound = round;
        }
    }

    recordGame(matchId, winnerId, gameData) {
        // gameData: {replay, scoreA, scoreB, tetrisCountA, tetrisCountB}
        const match = this.matches.find(m => m.id === matchId);
        if (!match || match.winnerId) return false;
        if (winnerId !== match.playerA.id && winnerId !== match.playerB.id) return false;
        match.gamesPlayed.push(Object.assign({ winnerId }, gameData));
        this.stats.gamesPlayed++;
        // Check if someone won majority
        let winA = 0, winB = 0;
        for (let g of match.gamesPlayed) {
            if (g.winnerId === match.playerA.id) winA++;
            else if (g.winnerId === match.playerB.id) winB++;
        }
        if (winA >= match.gamesNeeded) {
            match.winnerId = match.playerA.id;
        } else if (winB >= match.gamesNeeded) {
            match.winnerId = match.playerB.id;
        }
        if (match.winnerId) {
            match.finished = Date.now();
            this.matchResults.push({ matchId, round: match.round, winnerId: match.winnerId, games: match.gamesPlayed });
            this.stats.matchesPlayed++;
            // scheduleNextMatches should only run if all matches in current round have a winner
            if (this.matches.filter(m => m.round === match.round && !m.winnerId).length === 0) {
                this.scheduleNextMatches();
            }
        }
        return true;
    }

    markMatchScheduled(matchId) {
        const match = this.matches.find(m => m.id === matchId);
        if (!match) return; match.scheduled = true;
    }

    markMatchNotified(matchId) {
        const match = this.matches.find(m => m.id === matchId);
        if (!match) return; match.notified = true;
    }

    getCurrentRoundMatches() {
        return this.matches.filter(m => m.round === this.currentRound);
    }

    getBracketData() {
        // For bracket rendering
        return {
            size: this.size,
            rounds: this.bracket.length,
            bracket: this.bracket,
            matches: this.matches,
            status: this.status,
            players: this.players,
            champion: this.champion
        };
    }

    getStatistics() {
        return {
            totalPlayers: this.size,
            matchesPlayed: this.stats.matchesPlayed,
            gamesPlayed: this.stats.gamesPlayed,
            champion: this.champion ? this.champion.name : '-',
            matchType: `Best of ${this.matchType}`
        };
    }

    addNotification(msg) {
        this.notifications.push({ msg, time: Date.now() });
    }

    getRecentNotifications(limit = 3) {
        return this.notifications.slice(-limit).reverse();
    }

    saveResult() {
        // Save tournament result to history
        const record = {
            id: this.id,
            date: Date.now(),
            size: this.size,
            champion: this.champion ? this.champion.name : '',
            stats: Object.assign({}, this.getStatistics())
        };
        this.history.push(record);
        Tournament.saveHistory(this.history);
    }

    static clearHistory() {
        if (typeof window !== 'undefined' && window.localStorage)
            window.localStorage.removeItem('tournamentHistory');
        else if (typeof global !== 'undefined')
            global.tournamentHistory = undefined;
    }

    static getHistory() {
        return Tournament.loadHistory();
    }
}

// Singleton for current tournament
if (typeof window !== 'undefined') {
    window.TournamentSystem = {
        tournament: null,
        createTournament(options) {
            this.tournament = new Tournament(options);
            return this.tournament;
        },
        getTournament() {
            return this.tournament;
        },
        getHistory() {
            return Tournament.getHistory();
        },
        clearHistory() {
            Tournament.clearHistory();
        }
    };
} else if (typeof global !== 'undefined') {
    global.TournamentSystem = {
        tournament: null,
        createTournament(options) {
            this.tournament = new Tournament(options);
            return this.tournament;
        },
        getTournament() {
            return this.tournament;
        },
        getHistory() {
            return Tournament.getHistory();
        },
        clearHistory() {
            Tournament.clearHistory();
        }
    };
}

if (typeof module !== 'undefined') {
    module.exports = Tournament;
}

})();
