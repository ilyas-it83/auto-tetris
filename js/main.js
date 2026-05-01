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
    let name = typeof localStorage !== 'undefined' ? localStorage.getItem('playerName') : null;
    if (!name) {
        name = 'Player' + Math.floor(Math.random() * 10000);
        if (typeof localStorage !== 'undefined') localStorage.setItem('playerName', name);
    }
    let id = typeof localStorage !== 'undefined' ? localStorage.getItem('playerId') : null;
    if (!id) {
        id = 'id' + Date.now() + Math.floor(Math.random() * 100000);
        if (typeof localStorage !== 'undefined') localStorage.setItem('playerId', id);
    }
    player = new Player(id, name);
    allPlayers = [player]; // Demo only: single local player
    leaderboard = new Leaderboard();
    leaderboard.setPlayers(allPlayers);
}

function setupProfilePanel() {
    let profile = typeof document !== 'undefined' ? document.getElementById('profile-panel') : null;
    if (!profile && typeof document !== 'undefined') {
        profile = document.createElement('div');
        profile.id = 'profile-panel';
        profile.className = 'profile-panel';
        document.body.appendChild(profile);
    }
    updateProfileUI();
}

function updateProfileUI() {
    if (typeof document === 'undefined') return;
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
    if (typeof document === 'undefined') return;
    const canvas = document.getElementById('rating-history-graph');
    if (!canvas || !player || !player.ratingHistory) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const hist = player.ratingHistory;
    if (hist.length < 2) return;
    const w = canvas.width, h = canvas.height;
    const minR = Math.min(...hist.map(h => h.rating));
    const maxR = Math.max(...hist.map(h => h.rating));
    const padding = 12;
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < hist.length; i++) {
        let x = padding + i * (w - 2 * padding) / (hist.length - 1);
        let y;
        if (maxR === minR) y = h / 2;
        else y = h - padding - (hist[i].rating - minR) * (h - 2 * padding) / (maxR - minR);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Draw points
    ctx.fillStyle = '#ffd700';
    for (let i = 0; i < hist.length; i++) {
        let x = padding + i * (w - 2 * padding) / (hist.length - 1);
        let y;
        if (maxR === minR) y = h / 2;
        else y = h - padding - (hist[i].rating - minR) * (h - 2 * padding) / (maxR - minR);
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, 2 * Math.PI);
        ctx.fill();
    }
}

// Combo, renderer and game loop integration
function mainGameLoop() {
    // ... all main loop logic ...
    if (renderer && typeof renderer.displayComboEffect === 'function' && game && typeof game.comboEffectTimer === 'number') {
        if (game.comboEffectTimer > 0) {
            renderer.displayComboEffect();
            game.comboEffectTimer--;
        } else {
            if (typeof document !== 'undefined') {
                const effectDiv = document.getElementById('combo-effect');
                if (effectDiv) effectDiv.style.display = 'none';
            }
        }
    }
    // ... rest of game loop, including rendering and logic
}

// ---- start game, renderer and ai wiring ----
if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
        // (Assume elsewhere there is logic to attach the game/renderer/ai)
        const gameCanvas = document.getElementById('game-canvas');
        const nextCanvas = document.getElementById('next-canvas');
        game = new TetrisGame();
        renderer = new Renderer(gameCanvas, nextCanvas, game);
        // wire up interface and start loop
        // ... (initialize AI, controls, matchmaking, UI etc.) ...
        // Use mainGameLoop in your requestAnimationFrame or interval logic
    });
}
