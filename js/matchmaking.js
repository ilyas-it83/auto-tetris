// matchmaking.js (new file)

class Player {
    constructor(id, name) {
        this.id = id;
        this.name = name;
        this.rating = 1500;
        this.provisionalGames = 0;
        this.ratingHistory = [{ game: 0, rating: 1500 }];
        this.gamesPlayed = 0;
    }
    get isProvisional() {
        return this.provisionalGames < 10;
    }

    updateRating(newRating) {
        this.rating = Math.round(newRating);
        this.gamesPlayed++;
        this.provisionalGames = Math.min(10, this.provisionalGames + 1);
        this.ratingHistory.push({ game: this.gamesPlayed, rating: this.rating });
    }
}

class Elo {
    // Static helper class
    static getK(player) {
        return player.isProvisional ? 32 : 16;
    }
    static expected(playerRating, opponentRating) {
        return 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
    }
    static newRating(player, opponent, score) {
        // score: 1 = win, 0.5 = draw, 0 = loss
        const K = Elo.getK(player);
        const exp = Elo.expected(player.rating, opponent.rating);
        return player.rating + K * (score - exp);
    }
}

class MatchmakingQueue {
    constructor() {
        this.waitingPlayers = [];
        this.waitTimes = new Map();
        this.matchPairs = [];
    }

    // Add a player to the matchmaking queue
    join(player) {
        if (!this.waitingPlayers.includes(player)) {
            this.waitingPlayers.push(player);
            this.waitTimes.set(player.id, Date.now());
        }
    }

    leave(player) {
        this.waitingPlayers = this.waitingPlayers.filter(p => p.id !== player.id);
        this.waitTimes.delete(player.id);
    }

    // Called each second to check for matches
    tick() {
        if (this.waitingPlayers.length < 2) return;
        // Sort by ELO for efficient range checks
        this.waitingPlayers.sort((a, b) => b.rating - a.rating);

        let used = new Set();
        for (let i = 0; i < this.waitingPlayers.length; i++) {
            if (used.has(i)) continue;
            const p1 = this.waitingPlayers[i];
            const p1Time = this.waitTimes.get(p1.id) || Date.now();
            let bestIdx = -1;
            let minDist = Infinity;
            let range = 200 + Math.floor((Date.now() - p1Time) / 6000) * 50;
            range = Math.min(range, 1000); // Don't expand too much
            for (let j = i + 1; j < this.waitingPlayers.length; j++) {
                if (used.has(j)) continue;
                const p2 = this.waitingPlayers[j];
                const dist = Math.abs(p1.rating - p2.rating);
                if (dist <= range && dist < minDist) {
                    minDist = dist;
                    bestIdx = j;
                }
            }
            if (bestIdx !== -1) {
                // Pair them up
                used.add(i);
                used.add(bestIdx);
                this.matchPairs.push([p1, this.waitingPlayers[bestIdx]]);
            }
        }
        this.waitingPlayers = this.waitingPlayers.filter((p, idx) => !used.has(idx));
        // Remove anyone waiting too long
        const now = Date.now();
        this.waitingPlayers = this.waitingPlayers.filter(p => {
            let joinedAt = this.waitTimes.get(p.id) || now;
            if ((now - joinedAt) > 60000) { // > 60s
                this.waitTimes.delete(p.id);
                return false;
            }
            return true;
        });
    }

    popMatch() {
        return this.matchPairs.shift();
    }
}

class Leaderboard {
    constructor() {
        this.players = [];
    }
    setPlayers(players) {
        this.players = players;
    }
    top(n = 10) {
        return this.players.slice().sort((a, b) => b.rating - a.rating).slice(0, n);
    }
}
