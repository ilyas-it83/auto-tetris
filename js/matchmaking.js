// matchmaking.js
// ELO, Matchmaking and Leaderboard system for competitive Tetris

// ELO Rating Calculation
const ELO_START = 1500;
const PROVISIONAL_GAMES = 10;
const K_PROVISIONAL = 32;
const K_ESTABLISHED = 16;

function computeELO(playerELO, opponentELO, actual, isProvisional) {
    // actual: 1 = win, 0 = loss, 0.5 = draw
    const expected = 1 / (1 + Math.pow(10, (opponentELO - playerELO) / 400));
    const K = isProvisional ? K_PROVISIONAL : K_ESTABLISHED;

    // True upset: strong penalize loss, strong reward for win
    // Provisional players: higher K but also inflate/uninflate more for upsets
    // Upset loss: more penalty if expected < 0.15
    let delta = K * (actual - expected);
    
    // If actual == 0 (loss): increase penalty if expected < 0.25 (true upset)
    if (actual === 0 && expected < 0.25) {
        // Bonus penalty for upset loss
        delta -= K * (0.25 - expected);
    }
    // If actual == 1 (win): increase reward for upset win (expected < 0.25)
    if (actual === 1 && expected > 0.75) {
        // Winning against a much lower rated opponent: reduce reward
        delta *= 0.8;
    }
    // If actual == 1 (win): increase reward for underdog win
    if (actual === 1 && expected < 0.25) {
        // Bonus reward for underdog win
        delta += K * (0.25 - expected);
    }
    return Math.round(playerELO + delta);
}

// Matchmaking Queue Implementation
function MatchmakingQueue() {
    this.queue = [];
}

MatchmakingQueue.prototype.joinQueue = function(player) {
    // Player enters matchmaking queue
    this.removeFromQueue(player.id); // Prevent duplicates
    player.matchmakingTime = Date.now();
    player.matchmakingRange = 200;
    this.queue.push(player);
};

MatchmakingQueue.prototype.removeFromQueue = function(playerId) {
    this.queue = this.queue.filter(function(p) { return p.id !== playerId; });
};

MatchmakingQueue.prototype.match = function() {
    // Try to match players with similar ELO, expand search if needed
    if (this.queue.length < 2) return null;
    for (var i = 0; i < this.queue.length; i++) {
        var p1 = this.queue[i];
        var now = Date.now();
        var wait = (now - p1.matchmakingTime) / 1000;
        var range = p1.matchmakingRange;
        if (wait > 60) range = Math.min(range * 4, 1000);
        for (var j = i + 1; j < this.queue.length; j++) {
            var p2 = this.queue[j];
            var ratingDist = Math.abs(p1.rating - p2.rating);
            if (ratingDist <= range) {
                // Remove matched players
                this.removeFromQueue(p1.id);
                this.removeFromQueue(p2.id);
                return [p1, p2];
            }
        }
    }
    return null;
};

// ELO History for Graphing
function addRatingHistory(player, newRating) {
    // Keep last 30 entries
    if (player.ratingHistory.length >= 30) player.ratingHistory.shift();
    player.ratingHistory.push({ rating: newRating, games: player.gamesPlayed });
}

// Player Profile Rendering
function renderProfile(player) {
    if (!player || typeof document === 'undefined') return;
    var panel = document.getElementById('profile-panel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'profile-panel';
        panel.className = 'profile-panel';
        document.body.appendChild(panel);
    }
    var prov = player.isProvisional ? '<span class="label-provisional">(Provisional)</span>' : '';
    var html = '<h3>Profile</h3>' +
        '<div><strong>Name:</strong> ' + player.name + '</div>' +
        '<div><strong>ELO:</strong> ' + player.rating + ' ' + prov + '</div>' +
        '<div><strong>Games:</strong> ' + player.gamesPlayed + '</div>' +
        '<div><canvas id="rating-graph" width="220" height="48" style="margin-top:12px;background:#222;border-radius:5px;"></canvas></div>';
    panel.innerHTML = html;
    renderRatingGraph(player);
}

function renderRatingGraph(player) {
    if (!player || !player.ratingHistory || typeof document === 'undefined') return;
    var canvas = document.getElementById('rating-graph');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Draw graph border
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
    var hist = player.ratingHistory;
    if (hist.length < 2) return;
    var ratings = hist.map(function(h) { return h.rating; });
    var min = Math.min.apply(null, ratings);
    var max = Math.max.apply(null, ratings);
    var range = max - min || 1;
    ctx.beginPath();
    for (var i = 0; i < hist.length; i++) {
        var x = (i / (hist.length - 1)) * (canvas.width - 1);
        var y = canvas.height - 6 - ((hist[i].rating - min) / range) * (canvas.height - 12);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#00ffa0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '10px Arial';
    ctx.fillStyle = '#ffd700';
    ctx.fillText('ELO', 4, 10);
    ctx.fillStyle = '#fff';
    ctx.fillText(min, canvas.width - 40, canvas.height - 3);
    ctx.fillText(max, canvas.width - 40, 12);
}

// Leaderboard Rendering (already supported in main.js but can be called from here)
function renderLeaderboard(players) {
    if (typeof Leaderboard !== 'undefined') {
        var board = new Leaderboard();
        board.setPlayers(players);
        board.render();
    }
}

// Export for main.js
if (typeof window !== 'undefined') {
    window.MatchmakingQueue = MatchmakingQueue;
    window.computeELO = computeELO;
    window.addRatingHistory = addRatingHistory;
    window.renderProfile = renderProfile;
    window.renderRatingGraph = renderRatingGraph;
    window.renderLeaderboard = renderLeaderboard;
}
