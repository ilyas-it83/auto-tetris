// matchmaking.js
// ELO-based Matchmaking system for Auto-Playing Tetris

class Player {
    constructor(id, name) {
        this.id = id;
        this.name = name;
        this.rating = 1500; // Start rating
        this.isProvisional = true;
        this.gamesPlayed = 0;
        this.ratingHistory = [{ rating: 1500, match: 0 }];
        this.lastKFactor = 32; // Used for last game
    }

    /**
     * Calculates new ELO ratings for self and opponent after a match.
     * @param {Player} opponent
     * @param {number} actualSelf 1 = win, 0 = loss, 0.5 = draw
     * @param {number} actualOpponent 1 = win, 0 = loss, 0.5 = draw
     */
    updateRating(opponent, actualSelf, actualOpponent) {
        const selfK = this.gamesPlayed < 10 ? 32 : 16;
        const opponentK = opponent.gamesPlayed < 10 ? 32 : 16;
        const expectedSelf = 1 / (1 + Math.pow(10, (opponent.rating - this.rating) / 400));
        const expectedOpponent = 1 / (1 + Math.pow(10, (this.rating - opponent.rating) / 400));
        const newSelfRating = Math.round(this.rating + selfK * (actualSelf - expectedSelf));
        const newOpponentRating = Math.round(opponent.rating + opponentK * (actualOpponent - expectedOpponent));
        this.rating = newSelfRating;
        opponent.rating = newOpponentRating;

        this.gamesPlayed++;
        opponent.gamesPlayed++;
        this.isProvisional = this.gamesPlayed < 10;
        opponent.isProvisional = opponent.gamesPlayed < 10;
        this.ratingHistory.push({ rating: this.rating, match: this.gamesPlayed });
        opponent.ratingHistory.push({ rating: opponent.rating, match: opponent.gamesPlayed });
        this.lastKFactor = selfK;
        opponent.lastKFactor = opponentK;
    }
}

class Leaderboard {
    constructor() {
        this.players = [];
    }
    setPlayers(players) {
        this.players = Array.isArray(players) ? players : [];
    }
    /**
     * Returns a sorted list of players by ELO rating, highest first.
     */
    getRanked() {
        return this.players.slice().sort((a, b) => b.rating - a.rating);
    }
    /**
     * Adds player to leaderboard if not already present
     */
    addPlayer(player) {
        if (!this.players.find(p => p.id === player.id)) {
            this.players.push(player);
        }
    }
}

class MatchmakingQueue {
    constructor() {
        this.queue = [];
    }
    /**
     * Adds a player to matchmaking queue
     */
    enqueue(player) {
        if (!this.queue.find(q => q.player.id === player.id)) {
            this.queue.push({
                player: player,
                time: Date.now(),
                range: 200 // Initial allowed elo diff
            });
        }
    }
    /**
     * Removes a player from the queue
     */
    dequeue(player) {
        this.queue = this.queue.filter(q => q.player.id !== player.id);
    }
    /**
     * Attempts to find the best match for the given player according to ELO proximity
     * Expands allowed range every 10 seconds up to max wait (60s)
     * Returns matched opponent and removes both from queue
     */
    findMatch(player) {
        let entry = this.queue.find(q => q.player.id === player.id);
        if (!entry) return null;
        const now = Date.now();
        const maxWait = 60000;
        let allowedRange = entry.range;
        const elapsed = now - entry.time;
        // Expand range every 10s
        allowedRange += Math.floor(elapsed / 10000) * 100;
        if (allowedRange > 1000) allowedRange = 1000; // Max range
        let candidates = this.queue.filter(q => q.player.id !== player.id && Math.abs(q.player.rating - player.rating) <= allowedRange);
        if (candidates.length > 0) {
            // Pick closest in ELO
            let best = candidates[0];
            let bestDiff = Math.abs(best.player.rating - player.rating);
            for (let c of candidates) {
                let diff = Math.abs(c.player.rating - player.rating);
                if (diff < bestDiff) {
                    best = c;
                    bestDiff = diff;
                }
            }
            // Dequeue both
            this.dequeue(player);
            this.dequeue(best.player);
            return best.player;
        }
        // Expand range if too long
        if (elapsed > maxWait) {
            entry.range = allowedRange + 200;
        }
        return null;
    }
    /**
     * Returns queue size
     */
    size() {
        return this.queue.length;
    }
}

// For demo/browser: Add classes to window
if (typeof window !== 'undefined' && window) {
    window.Player = Player;
    window.Leaderboard = Leaderboard;
    window.MatchmakingQueue = MatchmakingQueue;
}

// For Node.js/CommonJS: Add classes to global/module.exports for testing
if (typeof module !== 'undefined' && typeof module.exports !== 'undefined') {
    if (typeof global !== 'undefined') {
        global.Player = Player;
        global.Leaderboard = Leaderboard;
        global.MatchmakingQueue = MatchmakingQueue;
    }
    module.exports = { Player, Leaderboard, MatchmakingQueue };
}
