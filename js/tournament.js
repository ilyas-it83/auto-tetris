/*
Tournament Bracket System for Auto-Playing Tetris
Pure Vanilla JS - Single-elimination, Bracket Visualization, Scheduling, History, Admin Controls
*/

class Tournament {
    constructor(playerList, config = {}) {
        // Config options
        this.matchMode = config.matchMode || 'best-of-3'; // 'best-of-3', 'best-of-5'
        this.playerList = playerList.slice(); // [{ id, name, elo, ... }]
        this.playersCount = this.playerList.length;
        this.seededPlayers = this.seedPlayersByELO();
        this.rounds = [];
        this.currentRoundIdx = 0;
        this.completedMatches = [];
        this.adminMode = false;
        this.schedule = [];
        this.matchNotifications = {};
        this.tournamentResults = [];
        this.champion = null;
        this.stats = {};
        this.replays = {}; // {matchId: replayUrl}
        // Generate bracket on initialization
        this.generateBracket();
    }

    seedPlayersByELO() {
        // Returns players sorted by ELO descending for seeding
        return this.playerList.slice().sort((a, b) => b.elo - a.elo);
    }

    generateBracket() {
        // Single elimination, 8,16,32 supported
        // Seeds players (ELO), pairs top vs bottom, etc.
        const count = this.playersCount;
        let allowedSizes = [8, 16, 32];
        if (!allowedSizes.includes(count)) throw new Error('Unsupported bracket size');

        // Pad for future rounds
        this.rounds = [];
        // Prepare first round matches
        let matches = [];
        for (let i = 0; i < count / 2; i++) {
            let p1 = this.seededPlayers[i];
            let p2 = this.seededPlayers[count - 1 - i];
            matches.push(this.newMatch(p1, p2));
        }
        this.rounds.push(matches);
        // Prepare later rounds placeholders
        let num = count / 2;
        while (num > 1) {
            let round = [];
            for (let i = 0; i < num / 2; i++) {
                round.push(this.newMatch(null, null));
            }
            this.rounds.push(round);
            num = num / 2;
        }
    }

    newMatch(p1, p2) {
        return {
            id: 'm' + Math.random().toString(36).substr(2, 8),
            p1: p1 ? { ...p1 } : null,
            p2: p2 ? { ...p2 } : null,
            scheduled: false,
            notification: null,
            bestOf: this.matchMode === 'best-of-5' ? 5 : 3,
            gamesPlayed: 0,
            score: [0, 0], // [p1Wins, p2Wins]
            winner: null,
            replayLinks: [],
        };
    }

    scheduleMatch(roundIdx, matchIdx, time, notificationCb) {
        const match = this.rounds[roundIdx][matchIdx];
        match.scheduled = true;
        match.notification = {
            time: time,
            callback: notificationCb
        };
        this.schedule.push({ roundIdx, matchIdx, time });
        this.matchNotifications[match.id] = notificationCb;
    }

    recordGameResult(roundIdx, matchIdx, winnerSide, replayUrl) {
        // winnerSide: 0 (p1), 1 (p2)
        const match = this.rounds[roundIdx][matchIdx];
        if (!match) return;
        match.gamesPlayed++;
        match.score[winnerSide]++;
        if (replayUrl) match.replayLinks.push(replayUrl);
        // Check match win
        if (match.score[winnerSide] >= Math.ceil(match.bestOf / 2)) {
            match.winner = winnerSide === 0 ? match.p1 : match.p2;
            this.completedMatches.push(match);
            this.automaticBracketAdvance(roundIdx, matchIdx, match.winner);
            this.updateTournamentStats(match);
            if (roundIdx === this.rounds.length - 1) {
                // Tournament completed
                this.champion = match.winner;
                this.tournamentResults.push({
                    champion: match.winner,
                    date: new Date(),
                    matches: this.completedMatches.slice()
                });
            }
        }
    }

    automaticBracketAdvance(roundIdx, matchIdx, winner) {
        // Place winner in next round
        if (roundIdx < this.rounds.length - 1) {
            const nextRound = this.rounds[roundIdx + 1];
            const nextMatch = nextRound[Math.floor(matchIdx / 2)];
            if (matchIdx % 2 === 0) {
                nextMatch.p1 = winner;
            } else {
                nextMatch.p2 = winner;
            }
        }
    }

    updateTournamentStats(match) {
        // Track statistics - wins, scores, total games
        const p1Id = match.p1 ? match.p1.id : null;
        const p2Id = match.p2 ? match.p2.id : null;
        if (p1Id) {
            this.stats[p1Id] = this.stats[p1Id] || { wins: 0, losses: 0, games: 0 };
            this.stats[p1Id].games += match.gamesPlayed;
            if (match.winner && match.winner.id === p1Id) this.stats[p1Id].wins++;
            else this.stats[p1Id].losses++;
        }
        if (p2Id) {
            this.stats[p2Id] = this.stats[p2Id] || { wins: 0, losses: 0, games: 0 };
            this.stats[p2Id].games += match.gamesPlayed;
            if (match.winner && match.winner.id === p2Id) this.stats[p2Id].wins++;
            else this.stats[p2Id].losses++;
        }
    }

    addReplayLink(matchId, url) {
        this.replays[matchId] = url;
    }

    getBracketTreeData() {
        // For visualization. Returns bracket rounds and all participants, scores, winners
        return this.rounds.map(round =>
            round.map(match => ({
                id: match.id,
                p1: match.p1,
                p2: match.p2,
                score: match.score,
                winner: match.winner,
                replayLinks: match.replayLinks,
            }))
        );
    }

    getChampionCelebration() {
        if (!this.champion) return null;
        return {
            message: `Champion: ${this.champion.name}! 🏆`,
            stats: this.stats[this.champion.id]
        };
    }

    getTournamentHistory() {
        return this.tournamentResults.slice();
    }

    isAdminMode() {
        return this.adminMode === true;
    }

    setAdminMode(flag) {
        this.adminMode = !!flag;
    }

    resetTournament(newPlayerList, config) {
        // Resets tournament
        this.playerList = newPlayerList || this.playerList;
        this.matchMode = (config && config.matchMode) || this.matchMode;
        this.playersCount = this.playerList.length;
        this.seededPlayers = this.seedPlayersByELO();
        this.rounds = [];
        this.currentRoundIdx = 0;
        this.completedMatches = [];
        this.schedule = [];
        this.matchNotifications = {};
        this.champion = null;
        this.stats = {};
        this.replays = {};
        this.generateBracket();
    }
}

// Expose globally
window.Tournament = Tournament;
