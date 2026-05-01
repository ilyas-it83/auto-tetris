let game;
let ai;
let renderer;
let gameLoop;
let aiLoop;
let garbageTestInterval = null;
let player = null;
let allPlayers = [];
let queue = null;
let leaderboard = null;

function setupPlayer() {
    let name = (typeof localStorage !== 'undefined' && localStorage) ? localStorage.getItem('playerName') : null;
    if (!name) {
        name = 'Player' + Math.floor(Math.random() * 10000);
        if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem('playerName', name);
    }
    let id = (typeof localStorage !== 'undefined' && localStorage) ? localStorage.getItem('playerId') : null;
    if (!id) {
        id = 'id' + Date.now() + Math.floor(Math.random() * 100000);
        if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem('playerId', id);
    }
    player = new Player(id, name);
    allPlayers = [player];
    leaderboard = new Leaderboard();
    leaderboard.setPlayers(allPlayers);
    queue = new MatchmakingQueue();
}

function setupProfilePanel() {
    let profile = (typeof document !== 'undefined' && document) ? document.getElementById('profile-panel') : null;
    if (!profile && typeof document !== 'undefined' && document) {
        profile = document.createElement('div');
        profile.id = 'profile-panel';
        profile.className = 'profile-panel';
        document.body.appendChild(profile);
    }
    updateProfileUI();
}

function updateProfileUI() {
    if (typeof document === 'undefined' || !document) return;
    const panel = document.getElementById('profile-panel');
    if (!panel) return;
    let history = '';
    if (player && player.ratingHistory && player.ratingHistory.length > 1) {
        history = '<canvas id="rating-history-graph" width="240" height="70"></canvas>';
    }
    panel.innerHTML = `
        <div><b>Name:</b> <span id="profile-name">${player ? player.name : ''}</span></div>
        <div><b>Rating:</b> <span id="profile-rating">${player ? player.rating : ''}</span> ${player && player.isProvisional ? '<span style="font-size:0.85em;color:#ff0">(Provisional)</span>' : ''}</div>
        <div><b>Games Played:</b> <span id="profile-played">${player ? player.gamesPlayed : ''}</span></div>
        ${history}
    `;
    if (history) drawRatingHistoryGraph();
}

function drawRatingHistoryGraph() {
    if (typeof document === 'undefined' || !document) return;
    const canvas = document.getElementById('rating-history-graph');
    if (!canvas || !player || !player.ratingHistory) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const hist = player.ratingHistory;
    if (hist.length < 2) return;
    const w = canvas.width, h = canvas.height;
    const minR = Math.min.apply(null, hist.map(h => h.rating));
    const maxR = Math.max.apply(null, hist.map(h => h.rating));
    const padding = 12;
    ctx.strokeStyle = '#00ffa0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < hist.length; i++) {
        const x = padding + (w - 2 * padding) * (i / (hist.length - 1));
        const y = h - padding - ((h - 2 * padding) * (hist[i].rating - minR) / (maxR - minR || 1));
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Mark first and last rating
    ctx.fillStyle = '#fff';
    ctx.font = '11px Arial';
    ctx.fillText('' + hist[0].rating, 4, h - 2);
    ctx.fillText('' + hist[hist.length - 1].rating, w - 36, 12);
    // Draw games axis labels
    ctx.fillStyle = '#ccc';
    ctx.fillText('Games', w / 2 - 18, h - 2);
}

function setupLeaderboardPanel() {
    let lb = (typeof document !== 'undefined' && document) ? document.getElementById('leaderboard-panel') : null;
    if (!lb && typeof document !== 'undefined' && document) {
        lb = document.createElement('div');
        lb.id = 'leaderboard-panel';
        lb.className = 'profile-panel';
        document.body.appendChild(lb);
    }
    updateLeaderboardUI();
}

function updateLeaderboardUI() {
    if (typeof document === 'undefined' || !document) return;
    const lb = document.getElementById('leaderboard-panel');
    if (!lb) return;
    if (!leaderboard || !leaderboard.players || !leaderboard.players.length) {
        lb.innerHTML = '<b>Leaderboard</b><div>No players yet.</div>';
        return;
    }
    let content = '<b>Leaderboard</b><br><table style="margin-top:8px;width:100%;color:#fff"><thead><tr><th style="text-align:left">#</th><th style="text-align:left">Name</th><th style="text-align:right">Rating</th></tr></thead><tbody>';
    let top = leaderboard.top(10);
    for (let i = 0; i < top.length; i++) {
        let row = top[i];
        content += `<tr><td>${i + 1}</td><td>${row.name}</td><td style="text-align:right">${row.rating}${row.isProvisional ? ' <span style="font-size:0.85em;color:#ff0">P</span>' : ''}</td></tr>`;
    }
    content += '</tbody></table>';
    lb.innerHTML = content;
}

// Demo: simulate other players for leaderboard (for UI showcase)
function demoGeneratePlayers(n = 10) {
    allPlayers.length = 0;
    allPlayers.push(player);
    for (let i = 0; i < n; i++) {
        let p = new Player('demo' + i, 'AI-' + (i + 1));
        p.rating = 1300 + Math.floor(Math.random() * 800);
        p.gamesPlayed = 10 + Math.floor(Math.random() * 30);
        p.isProvisional = false;
        for (let j = 0; j < p.gamesPlayed; j++) {
            let lastR = p.ratingHistory[p.ratingHistory.length - 1].rating;
            let rr = lastR + (Math.random() * 30 - 15);
            rr = Math.max(1000, Math.min(2200, rr));
            p.ratingHistory.push({ rating: Math.round(rr), timestamp: Date.now() });
        }
        allPlayers.push(p);
    }
    if (leaderboard) leaderboard.setPlayers(allPlayers);
}

document.addEventListener('DOMContentLoaded', function() {
    setupPlayer();
    setupProfilePanel();
    setupLeaderboardPanel();
    demoGeneratePlayers(12); // for UI demo, comment out for prod
    updateLeaderboardUI();
    updateProfileUI();
    // Tetris/game initialization follows... (not shown here)
});
