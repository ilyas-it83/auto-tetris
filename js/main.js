let game;
let ai;
let renderer;
let gameLoop;
let aiLoop;
let garbageTestInterval = null;
// Matchmaking + ELO state
let player = null; // local player
let allPlayers = [];
let queue = null;
let leaderboard = null;

function setupPlayer() {
    // For demo, random name/id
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
    allPlayers = [player]; // Demo only: single local player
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
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < hist.length; i++) {
        let x = padding + i * (w - 2 * padding) / (hist.length - 1);
        let y = h - padding - ((hist[i].rating - minR) / (maxR - minR === 0 ? 1 : maxR - minR)) * (h - 2 * padding);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#ffd700';
    for (let i = 0; i < hist.length; i++) {
        let x = padding + i * (w - 2 * padding) / (hist.length - 1);
        let y = h - padding - ((hist[i].rating - minR) / (maxR - minR === 0 ? 1 : maxR - minR)) * (h - 2 * padding);
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, 2 * Math.PI);
        ctx.fill();
    }
    ctx.font = '12px Arial';
    ctx.fillStyle = '#fff';
    ctx.fillText(`Min: ${minR}`, 4, h - 4);
    ctx.fillText(`Max: ${maxR}`, w - 70, 14);
}

// Leaderboard UI
function setupLeaderboardPanel() {
    let board = (typeof document !== 'undefined' && document) ? document.getElementById('leaderboard-panel') : null;
    if (!board && typeof document !== 'undefined' && document) {
        board = document.createElement('div');
        board.id = 'leaderboard-panel';
        board.className = 'profile-panel';
        document.body.appendChild(board);
    }
    updateLeaderboardUI();
}

function updateLeaderboardUI() {
    if (typeof document === 'undefined' || !document || !leaderboard) return;
    const panel = document.getElementById('leaderboard-panel');
    if (!panel) return;
    let html = `<b>Leaderboard</b><table style="margin-top:6px;width:100%;font-size:1em;"><tr><th>#</th><th>Name</th><th>Rating</th><th>Games</th></tr>`;
    let ranked = leaderboard.getRanked();
    for (let i = 0; i < ranked.length; i++) {
        html += `<tr${ranked[i].isProvisional ? ' style=\"color:#ffd700\"' : ''}><td>${i + 1}</td><td>${ranked[i].name}</td><td>${ranked[i].rating}</td><td>${ranked[i].gamesPlayed}</td></tr>`;
    }
    html += '</table>';
    panel.innerHTML = html;
}

// Matchmaking demo logic
function simulateMatchAgainstBot() {
    // For demo: simulate a match against a bot Player
    let bot = new Player('bot_' + Math.floor(Math.random() * 100000), 'Bot-' + Math.floor(Math.random() * 10000));
    bot.rating = 1500 + Math.floor(Math.random() * 400 - 200);
    leaderboard.addPlayer(bot);
    let win = Math.random() > 0.45; // 55% lose rate
    let draw = Math.random() > 0.98; // 2% draw
    let resultSelf = draw ? 0.5 : (win ? 1 : 0);
    let resultBot = draw ? 0.5 : (win ? 0 : 1);
    player.updateRating(bot, resultSelf, resultBot);
    updateProfileUI();
    updateLeaderboardUI();
}

function startMatchmaking() {
    if (!queue || !player) return;
    queue.enqueue(player);
    let waitStart = Date.now();
    let matchTimer = setInterval(() => {
        let opponent = queue.findMatch(player);
        if (opponent) {
            leaderboard.addPlayer(opponent);
            // Demo match versus opponent: Random result
            let win = Math.random() > 0.5;
            let draw = Math.random() > 0.97;
            let resultSelf = draw ? 0.5 : (win ? 1 : 0);
            let resultOpp = draw ? 0.5 : (win ? 0 : 1);
            player.updateRating(opponent, resultSelf, resultOpp);
            updateProfileUI();
            updateLeaderboardUI();
            clearInterval(matchTimer);
            setTimeout(() => {
                startMatchmaking(); // Loop for demo
            }, 2000);
        } else {
            let elapsed = Date.now() - waitStart;
            if (elapsed > 5000 && queue.size() === 1) {
                // Simulate a bot joining
                let bot = new Player('bot_' + Math.floor(Math.random() * 100000), 'Bot-' + Math.floor(Math.random() * 10000));
                bot.rating = player.rating + Math.floor(Math.random() * 201 - 100);
                leaderboard.addPlayer(bot);
                queue.enqueue(bot);
                // Immediate attempt
            }
            if (elapsed > 60000) {
                clearInterval(matchTimer);
            }
        }
    }, 800);
}

// Initialization
if (typeof window !== 'undefined' && window) {
    window.addEventListener('DOMContentLoaded', () => {
        setupPlayer();
        setupProfilePanel();
        setupLeaderboardPanel();
        updateProfileUI();
        updateLeaderboardUI();
        // Demo: Start a bot match every 6 sec
        setInterval(simulateMatchAgainstBot, 6000);
        // Demo: Start matchmaking every 10 seconds
        setInterval(() => {
            startMatchmaking();
        }, 10000);
    });
}

// Node.js/Browser Compatibility for Tests
if (typeof module !== 'undefined' && typeof module.exports !== 'undefined') {
    if (typeof global !== 'undefined') {
        global.Player = Player;
        global.Leaderboard = Leaderboard;
        global.MatchmakingQueue = MatchmakingQueue;
    }
    module.exports = { Player, Leaderboard, MatchmakingQueue };
}
