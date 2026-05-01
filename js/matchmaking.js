// matchmaking.js
// ELO matchmaking system (vanilla JS, no dependencies)

class Player {
    constructor(id, name) {
        this.id = id;
        this.name = name;
        this.rating = 1500; // default starting ELO
        this.gamesPlayed = 0;
        this.wins = 0;
        this.losses = 0;
        this.isProvisional = true; // first 10 games is provisional
        this.ratingHistory = [{
            rating: 1500,
            timestamp: Date.now()
        }];
    }

    getKFactor() {
        // K=32 for provisional (first 10 games), K=16 otherwise
        return this.isProvisional ? 32 : 16;
    }

    updateRating(result, opponentELO) {
        // result: 1=win, 0.5=draw, 0=loss
        var expected = 1 / (1 + Math.pow(10, (opponentELO - this.rating) / 400));
        var k = this.getKFactor();
        var newRating = this.rating + k * (result - expected);
        this.rating = Math.round(newRating);
        this.gamesPlayed += 1;
        this.isProvisional = this.gamesPlayed < 10;
        this.ratingHistory.push({
            rating: this.rating,
            timestamp: Date.now()
        });
        if (result === 1) this.wins++;
        if (result === 0) this.losses++;
    }
}

class MatchmakingQueue {
    constructor() {
        this.waiting = [];
        this.maxWaitTime = 60000; // 60 sec
        this.defaultRange = 200;
    }

    join(player) {
        const startTime = Date.now();
        const entry = { player: player, startTime: startTime, range: this.defaultRange };
        this.waiting.push(entry);
    }

    leave(player) {
        this.waiting = this.waiting.filter(p => p.player.id !== player.id);
    }

    findMatch(forPlayer) {
        const now = Date.now();
        for (let w of this.waiting) {
            if (w.player.id === forPlayer.id) continue; // skip self
            // expand range if over time
            let dwait = now - w.startTime;
            let expand = Math.floor(dwait / 10000) * 100; // every 10s, +100
            let range = this.defaultRange + expand;
            if (w.player.isProvisional || forPlayer.isProvisional) {
                // Provisional: be more flexible
                range += 200;
            }
            if (Math.abs(w.player.rating - forPlayer.rating) <= range) {
                // Found a match!
                return w.player;
            }
        }
        return null; // no match
    }

    tick() {
        // Remove players who waited too long (~2min)
        const now = Date.now();
        this.waiting = this.waiting.filter(w => now - w.startTime < 120000);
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

// Helper for a global singleton leaderboard and queue
// (main.js initializes these as globals: allPlayers, leaderboard, queue)

// Example match report function (simulate AI-vs-AI or player-vs-player):
function reportMatch(playerA, playerB, winner) {
    // winner: 'A', 'B', or 'draw'
    let resultA = winner === 'A' ? 1 : (winner === 'draw' ? 0.5 : 0);
    let resultB = winner === 'B' ? 1 : (winner === 'draw' ? 0.5 : 0);
    playerA.updateRating(resultA, playerB.rating);
    playerB.updateRating(resultB, playerA.rating);
}

// In main.js, you should call updateProfileUI() and updateLeaderboardUI() after matches
// to refresh the displayed rating and leaderboard.

// UI renderers for leaderboard and rating will be in main.js (to keep this file minimal)
