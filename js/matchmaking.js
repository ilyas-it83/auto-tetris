// matchmaking.js
// Implements ELO-based skill matchmaking system

const ELO_START = 1500;
const ELO_PROVISIONAL_GAMES = 10;
const ELO_K_FACTOR_NEW = 32;
const ELO_K_FACTOR_EST = 16;
const MATCHMAKING_RANGE_INITIAL = 200;
const MATCHMAKING_RANGE_EXPAND_STEP = 100;
const MATCHMAKING_RANGE_MAX = 800;
const MATCHMAKING_MAX_WAIT = 60000; // 60 seconds

// Player pool in memory only for this vanilla JS version
let playerDatabase = [];

// Player class override for ELO and history
function Player(id, name) {
    this.id = id;
    this.name = name;
    this.rating = ELO_START;
    this.isProvisional = true;
    this.gamesPlayed = 0;
    this.ratingHistory = [{rating: ELO_START}];
    this.matchHistory = [];
}

function MatchmakingQueue() {
    this.waiting = [];
    this.activeMatches = [];
}

MatchmakingQueue.prototype.enqueue = function(player) {
    if (!this.waiting.includes(player)) {
        this.waiting.push(player);
        player._queueTimestamp = Date.now();
    }
};

MatchmakingQueue.prototype.dequeue = function(player) {
    let idx = this.waiting.indexOf(player);
    if (idx !== -1) {
        this.waiting.splice(idx, 1);
        delete player._queueTimestamp;
    }
};

// Returns [playerA, playerB] or null if no match found
MatchmakingQueue.prototype.findMatch = function(player) {
    let now = Date.now();
    let waitTime = now - (player._queueTimestamp || 0);
    let range = MATCHMAKING_RANGE_INITIAL + Math.floor(waitTime / MATCHMAKING_MAX_WAIT * (MATCHMAKING_RANGE_MAX - MATCHMAKING_RANGE_INITIAL));
    if (range > MATCHMAKING_RANGE_MAX) range = MATCHMAKING_RANGE_MAX;
    for (let i = 0; i < this.waiting.length; i++) {
        let other = this.waiting[i];
        if (other === player) continue;
        let diff = Math.abs(other.rating - player.rating);
        if (diff <= range) {
            this.dequeue(player);
            this.dequeue(other);
            this.activeMatches.push({p1: player, p2: other, started: Date.now()});
            return [player, other];
        }
    }
    return null;
};

MatchmakingQueue.prototype.matchTick = function() {
    // For all waiting players, try to find a match
    for (let i = 0; i < this.waiting.length; i++) {
        let p = this.waiting[i];
        this.findMatch(p);
    }
};

MatchmakingQueue.prototype.endMatch = function(match, winnerId) {
    let p1 = match.p1;
    let p2 = match.p2;
    let winner = null, loser = null;
    if (winnerId === p1.id) {
        winner = p1;
        loser = p2;
    } else if (winnerId === p2.id) {
        winner = p2;
        loser = p1;
    } else {
        // Draw: Both considered loser (draw) - ELO actual=0.5
        updateElo(p1, p2, 0.5, 0.5);
        match.result = 'draw';
        p1.matchHistory.push({opponent: p2.id, result:'draw', rating:p1.rating});
        p2.matchHistory.push({opponent: p1.id, result:'draw', rating:p2.rating});
        match.ended = Date.now();
        return;
    }
    updateElo(winner, loser, 1, 0);
    match.result = 'winner:' + winner.name;
    winner.matchHistory.push({opponent: loser.id, result:'win', rating:winner.rating});
    loser.matchHistory.push({opponent: winner.id, result:'loss', rating:loser.rating});
    match.ended = Date.now();
};

function expectedScore(rA, rB) {
    return 1 / (1 + Math.pow(10, (rB - rA) / 400));
}

function updateElo(playerA, playerB, resultA, resultB) {
    let kA = playerA.gamesPlayed < ELO_PROVISIONAL_GAMES ? ELO_K_FACTOR_NEW : ELO_K_FACTOR_EST;
    let kB = playerB.gamesPlayed < ELO_PROVISIONAL_GAMES ? ELO_K_FACTOR_NEW : ELO_K_FACTOR_EST;
    let expectedA = expectedScore(playerA.rating, playerB.rating);
    let expectedB = expectedScore(playerB.rating, playerA.rating);
    playerA.rating = Math.round(playerA.rating + kA * (resultA - expectedA));
    playerB.rating = Math.round(playerB.rating + kB * (resultB - expectedB));
    playerA.gamesPlayed += 1;
    playerB.gamesPlayed += 1;
    if (playerA.gamesPlayed >= ELO_PROVISIONAL_GAMES) playerA.isProvisional = false;
    if (playerB.gamesPlayed >= ELO_PROVISIONAL_GAMES) playerB.isProvisional = false;
    playerA.ratingHistory.push({ rating: playerA.rating });
    playerB.ratingHistory.push({ rating: playerB.rating });
    if (typeof updateProfileUI === 'function' && window.player && (window.player === playerA || window.player === playerB)) {
        updateProfileUI();
    }
}

if (typeof window !== 'undefined') {
    window.Player = Player;
    window.MatchmakingQueue = MatchmakingQueue;
    window.updateElo = updateElo;
}
