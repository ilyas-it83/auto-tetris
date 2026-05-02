// matchmaking.js - Skill-based matchmaking with ELO for Tetris
(function(global) {
// ELO Calculation
function getKFactor(player) {
    return player.gamesPlayed < 10 ? 32 : 16;
}
function getExpected(playerELO, opponentELO) {
    return 1 / (1 + Math.pow(10, (opponentELO - playerELO) / 400));
}
function calculateNewElo(player, opponent, actual) {
    var K = getKFactor(player);
    var expected = getExpected(player.rating, opponent.rating);
    return Math.round(player.rating + K * (actual - expected));
}
function updateRatings(player1, player2, result1) {
    // result1: 1=win, 0=loss, 0.5=draw
    var result2 = 1 - result1;
    var new1 = calculateNewElo(player1, player2, result1);
    var new2 = calculateNewElo(player2, player1, result2);
    player1.rating = new1;
    player2.rating = new2;
    player1.gamesPlayed = (player1.gamesPlayed||0) + 1;
    player2.gamesPlayed = (player2.gamesPlayed||0) + 1;
    // Fix: Remove provisional if gamesPlayed >= 10
    player1.isProvisional = player1.gamesPlayed < 10 ? true : false;
    player2.isProvisional = player2.gamesPlayed < 10 ? true : false;
    if (!player1.ratingHistory) player1.ratingHistory = [];
    if (!player2.ratingHistory) player2.ratingHistory = [];
    player1.ratingHistory.push({rating: new1});
    player2.ratingHistory.push({rating: new2});
}
// Matchmaking Queue
var waiting = [];
var matches = [];
var queueTimer = {};

function addToQueue(player, cb) {
    removeFromQueue(player);
    var now = Date.now();
    var timer = setTimeout(function() {
        // If not matched in 60s, expand search
        findMatch(player, true, cb);
    }, 60000);
    queueTimer[player.id] = timer;
    waiting.push({player: player, since: now, cb: cb});
    findMatch(player, false, cb);
}
function removeFromQueue(player) {
    for (var i = 0; i < waiting.length; ++i) {
        if (waiting[i].player.id === player.id) {
            if (queueTimer[player.id]) clearTimeout(queueTimer[player.id]);
            waiting.splice(i,1);
            break;
        }
    }
}
function findMatch(player, expand, cb) {
    var entry = waiting.find(function(w) {return w.player.id === player.id});
    if (!entry) return;
    var range = expand ? 600 : 200;
    var candidates = waiting.filter(function(w) {
        return w.player.id !== player.id &&
            Math.abs(w.player.rating - player.rating) <= range;
    });
    if (candidates.length) {
        // Prefer closest rating
        candidates.sort(function(a,b) {
            return Math.abs(a.player.rating-player.rating) - Math.abs(b.player.rating-player.rating);
        });
        var matchEntry = candidates[0];
        // Remove both from queue
        removeFromQueue(player);
        removeFromQueue(matchEntry.player);
        // Create match
        var match = {
            id: 'm'+Date.now()+Math.floor(Math.random()*100000),
            players: [player, matchEntry.player],
            started: Date.now(),
            rated: true
        };
        matches.push(match);
        if (typeof cb === 'function') cb(match);
        if (typeof matchEntry.cb === 'function') matchEntry.cb(match);
        return match;
    }
}
// Leaderboard
function ratingSort(a,b) {
    return b.rating - a.rating;
}
function getLeaderboard(players) {
    return players.slice().sort(ratingSort);
}
// Export/globalize
var Matchmaking = {
    ELO: {
        getKFactor: getKFactor,
        getExpected: getExpected,
        calculateNewElo: calculateNewElo,
        updateRatings: updateRatings
    },
    queue: {
        add: addToQueue,
        remove: removeFromQueue
    },
    getLeaderboard: getLeaderboard,
    matches: matches,
    waiting: waiting
};
if (typeof window !== 'undefined') {
    window.Matchmaking = Matchmaking;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Matchmaking;
} else if (typeof global !== 'undefined') {
    global.Matchmaking = Matchmaking;
}
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
