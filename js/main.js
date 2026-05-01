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
        const x = padding + i * (w - 2 * padding) / (hist.length - 1);
        const y = h - padding - ((hist[i].rating - minR) / (maxR - minR + 1e-6)) * (h - 2 * padding);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 12px Arial';
    ctx.fillText('Rating', 10, 16);
}

// --- Game/renderer setup ----
function startGame() {
    if (!game) {
        game = new TetrisGame();
    }
    if (!renderer) {
        renderer = new Renderer(
            document.getElementById('game-canvas'),
            document.getElementById('next-canvas'),
            game
        );
    }
    ai = new AIPlayer(game);
    renderer.draw();
    gameLoop = setInterval(() => {
        // Main game tick
        // ... Handle game logic
        // Garbage bar update/animation
        game.updateGarbageBars();
        game.tickGarbageAnimation();
        renderer.draw();
        // Demo: every 20 sec, queue incoming garbage
        if (Math.random() > 0.997 && !game.gameOver) {
            game.queueIncomingGarbage(Math.floor(Math.random() * 4) + 1);
        }
        // Apply garbage lines every X sec if has queue
        if (game.garbageQueue > 0 && Math.random() > 0.997) {
            game.applyGarbageLines();
        }
    }, 41);
}

window.onload = function () {
    startGame();
    setupPlayer();
    setupProfilePanel();
    document.getElementById('start-btn').onclick = () => {
        if (ai) ai.enable();
    };
    document.getElementById('pause-btn').onclick = () => {
        if (ai) ai.disable();
    };
    document.getElementById('reset-btn').onclick = () => {
        if (game) game.reset();
        renderer.draw();
    };
};
