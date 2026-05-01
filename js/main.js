// main.js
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
let tournament = null;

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
        let x = padding + i * (w - padding * 2) / (hist.length - 1);
        let y = h - padding - ((hist[i].rating - minR) / (maxR - minR)) * (h - padding * 2);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
}

// Main game initialization
function startGame() {
    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(document.getElementById('game-canvas'), document.getElementById('next-canvas'), game);
    setupPlayer();
    setupProfilePanel();
    // Listener for combo audio (already in index.html)
    game.comboAudio = document.getElementById('combo-sound');

    // Start game loop
    let lastTimestamp = null;
    function loop(timestamp) {
        if (!lastTimestamp) lastTimestamp = timestamp;
        let dt = timestamp - lastTimestamp;
        lastTimestamp = timestamp;
        if (!game.paused && !game.gameOver) {
            // Combo effect timer (visual feedback)
            game.tickComboDisplay(dt);
            renderer.drawGrid();
            renderer.drawPiece();
            renderer.drawGhost();
        }
        requestAnimationFrame(loop);
    }
    loop(performance.now());
}

// Button bindings
if (typeof document !== 'undefined') {
    window.addEventListener('DOMContentLoaded', function() {
        document.getElementById('start-btn').addEventListener('click', function(){
            if (!game) startGame();
            ai.enable();
            game.paused = false;
        });
        document.getElementById('pause-btn').addEventListener('click', function(){
            if (game) game.paused = true;
        });
        document.getElementById('reset-btn').addEventListener('click', function(){
            game = null;
            startGame();
        });
    });
}
