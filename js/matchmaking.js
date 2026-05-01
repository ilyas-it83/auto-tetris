// matchmaking.js
// Pure vanilla JS self-contained skill-based matchmaking & ELO leaderboard system

(function (global) {

// ---- ELO Calculation ----
function calculateElo(oldRating, opponentElo, actual, gamesPlayed) {
    var K = (gamesPlayed < 10) ? 32 : 16;
    var expected = 1 / (1 + Math.pow(10, (opponentElo - oldRating) / 400));
    var newRating = Math.round(oldRating + K * (actual - expected));
    return newRating;
}

// ---- Player Model ----
function Player(id, name) {
    this.id = id;
    this.name = name;
    this.rating = 1500;
    this.ratingHistory = [{ rating: 1500, ts: Date.now() }];
    this.gamesPlayed = 0;
    this.isProvisional = true;
}
Player.prototype.updateAfterMatch = function (opponentElo, result) {
    var prev = this.rating;
    var gamesBefore = this.gamesPlayed;
    this.rating = calculateElo(prev, opponentElo, result, this.gamesPlayed);
    this.gamesPlayed++;
    this.isProvisional = (this.gamesPlayed < 10);
    this.ratingHistory.push({ rating: this.rating, ts: Date.now() });
};

// Score: 1 = win, 0.5 = draw, 0 = loss
Player.prototype.recordGame = function (opponentElo, actual) {
    this.updateAfterMatch(opponentElo, actual);
};

// ---- Matchmaking Queue ----
function MatchmakingQueue() {
    this.waiting = [];
}

MatchmakingQueue.prototype.join = function (player, onMatched, onTimeout) {
    var entry = {
        player: player,
        from: Date.now(),
        range: 200,
        matched: false,
        timer: null,
        onMatched: onMatched,
        onTimeout: onTimeout
    };
    var matched = false;
    for (var i = 0; i < this.waiting.length; i++) {
        var oppEntry = this.waiting[i];
        if (Math.abs(oppEntry.player.rating - player.rating) <= entry.range) {
            this.waiting.splice(i, 1);
            matched = true;
            entry.matched = oppEntry.matched = true;
            if (typeof entry.onMatched === 'function') entry.onMatched(oppEntry.player);
            if (typeof oppEntry.onMatched === 'function') oppEntry.onMatched(player);
            return;
        }
    }
    // No match found, wait
    this.waiting.push(entry);
    // Try to expand search range every 8s (expand ±50 up to ±800)
    var expandRateMs = 8000, inc = 50, maxRange = 800;
    var self = this;
    entry.timer = setInterval(function () {
        if (entry.matched) { clearInterval(entry.timer); return; }
        if (entry.range < maxRange) entry.range += inc;
        for (var j = 0; j < self.waiting.length; j++) {
            var oppEntry = self.waiting[j];
            if (oppEntry === entry || oppEntry.matched) continue;
            if (Math.abs(oppEntry.player.rating - player.rating) <= entry.range) {
                self.waiting.splice(self.waiting.indexOf(entry), 1);
                self.waiting.splice(j > 0 ? j-1 : 0, 1);
                entry.matched = oppEntry.matched = true;
                clearInterval(entry.timer);
                clearInterval(oppEntry.timer);
                if (typeof entry.onMatched === 'function') entry.onMatched(oppEntry.player);
                if (typeof oppEntry.onMatched === 'function') oppEntry.onMatched(player);
                return;
            }
        }
    }, expandRateMs);
    // Timeout after 60s
    setTimeout(function () {
        if (entry.matched) return;
        var idx = self.waiting.indexOf(entry);
        if (idx !== -1) self.waiting.splice(idx, 1);
        clearInterval(entry.timer);
        if (typeof entry.onTimeout === 'function') entry.onTimeout();
    }, 60000);
};

MatchmakingQueue.prototype.leave = function (player) {
    for (var i = 0; i < this.waiting.length; i++) {
        if (this.waiting[i].player.id === player.id) {
            clearInterval(this.waiting[i].timer);
            this.waiting.splice(i, 1);
            return true;
        }
    }
    return false;
};

// ---- Leaderboard ----
function Leaderboard() {
    this.players = [];
}
Leaderboard.prototype.setPlayers = function (players) {
    this.players = players.slice();
};
Leaderboard.prototype.getTop = function (limit) {
    var sorted = this.players.slice().sort(function (a, b) { return b.rating - a.rating; });
    return sorted.slice(0, limit || 10);
};
Leaderboard.prototype.addPlayer = function (player) {
    if (!this.players.some(function (p) { return p.id === player.id; })) {
        this.players.push(player);
    }
};
// For demo: in real online, you'd handle player registration & lookup via server
Leaderboard.prototype.getRank = function (player) {
    var sorted = this.players.slice().sort(function (a, b) { return b.rating - a.rating; });
    for (var i=0; i<sorted.length; i++) {
        if (sorted[i].id === player.id) return i+1;
    }
    return null;
};

global.calculateElo = calculateElo;
global.Player = Player;
global.MatchmakingQueue = MatchmakingQueue;
global.Leaderboard = Leaderboard;

})(typeof window !== 'undefined' ? window : this);
