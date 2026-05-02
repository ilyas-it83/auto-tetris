// js/elo.js
// ELO rating and matchmaking system for Tetris

class EloRating {
    static initialRating = 1500;

    static expected(playerRating, opponentRating) {
        return 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
    }

    static getKFactor(gamesPlayed) {
        // K=32 for first 10 games (provisional); K=16 after
        return gamesPlayed < 10 ? 32 : 16;
    }

    static updateRating(playerRating, opponentRating, result, gamesPlayed) {
        // result: 1=win, 0=loss, 0.5=draw
        const expected = EloRating.expected(playerRating, opponentRating);
        const K = EloRating.getKFactor(gamesPlayed);
        return Math.round(playerRating + K * (result - expected));
    }
}

class MatchmakingQueue {
    constructor() {
        this.queue = [];
    }

    join(player) {
        // player: {id, rating, joinedAt}
        this.queue.push(player);
    }

    leave(playerId) {
        this.queue = this.queue.filter(p => p.id !== playerId);
    }

    findMatch(player) {
        // Attempts to find opponent in ±200 ELO range; expands every 10 seconds, max wait 60s
        const now = Date.now();
        let elapsed = now - player.joinedAt;
        let range = 200 + Math.floor(elapsed / 10000) * 100; // expand 100 every 10s
        range = Math.min(range, 600); // max expansion ±600
        let candidates = this.queue.filter(p => p.id !== player.id && Math.abs(p.rating - player.rating) <= range);
        if (candidates.length) {
            // Choose nearest ELO, earliest joined
            candidates.sort((a, b) => Math.abs(a.rating - player.rating) - Math.abs(b.rating - player.rating) || a.joinedAt - b.joinedAt);
            return candidates[0];
        }
        return null;
    }
}

class PlayerProfile {
    constructor(id, name = "Guest") {
        this.id = id;
        this.name = name;
        this.rating = EloRating.initialRating;
        this.gamesPlayed = 0;
        this.ratingHistory = [this.rating]; // Start with initial
    }

    recordResult(opponentRating, result) {
        // result: 1=win, 0=loss, 0.5=draw
        const newRating = EloRating.updateRating(this.rating, opponentRating, result, this.gamesPlayed);
        this.rating = newRating;
        this.gamesPlayed++;
        this.ratingHistory.push(newRating);
    }

    isProvisional() {
        return this.gamesPlayed < 10;
    }
}

// Singleton matchmaking queue, exported globally
window.MatchmakingQueue = new MatchmakingQueue();
window.EloRating = EloRating;
window.PlayerProfile = PlayerProfile;
