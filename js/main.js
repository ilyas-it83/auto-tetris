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
    let name = localStorage.getItem('playerName');
    if (!name) {
        name = 'Player' + Math.floor(Math.random() * 10000);
        localStorage.setItem('playerName', name);
    }
    let id = localStorage.getItem('playerId');
    if (!id) {
        id = 'id' + Date.now() + Math.floor(Math.random() * 100000);
        localStorage.setItem('playerId', id);
    }
    player = new Player(id, name);
    allPlayers = [player]; // Demo only: single local player
    leaderboard = new Leaderboard();
    leaderboard.setPlayers(allPlayers);
}

function setupProfilePanel() {
    let profile = document.getElementById('profile-panel');
    if (!profile) {
        profile = document.createElement('div');
        profile.id = 'profile-panel';
        profile.className = 'profile-panel';
        document.body.appendChild(profile);
    }
    updateProfileUI();
}

function updateProfileUI() {
    const panel = document.getElementById('profile-panel');
    if (!panel) return;
    let history = '';
    if (player.ratingHistory.length > 1) {
        history = '<canvas id="rating-history-graph" width="240" height="70"></canvas>';
    }
    panel.innerHTML = `
        <div><b>Name:</b> <span id="profile-name">${player.name}</span></div>
        <div><b>Rating:</b> <span id="profile-rating">${player.rating}</span> ${player.isProvisional ? '<span style="font-size:0.85em;color:#ff0">(Provisional)</span>' : ''}</div>
        <div><b>Games Played:</b> <span id="profile-played">${player.gamesPlayed}</span></div>
        ${history}
    `;
    if (history) drawRatingHistoryGraph();
}

function drawRatingHistoryGraph() {
    const canvas = document.getElementById('rating-history-graph');
    if (!canvas) return;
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
        ctx.arc(x, y, 3.3, 0, 2 * Math.PI);
        ctx.fill();
    }
}

function mainInit() {
    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(
        document.getElementById('game-canvas'),
        document.getElementById('next-canvas'),
        game
    );
    // Event listeners
    document.getElementById('start-btn').onclick = () => {
        ai.enable();
        game.paused = false;
    };
    document.getElementById('pause-btn').onclick = () => {
        ai.disable();
        game.paused = true;
    };
    document.getElementById('reset-btn').onclick = () => {
        game.reset();
        ai.disable();
    };
    setupPlayer();
    setupProfilePanel();
    startGameLoop();
    startAILoop();
}

document.addEventListener('DOMContentLoaded', mainInit);

// ---- Game Loops ----
function startGameLoop() {
    let lastTimestamp = 0;
    let fallInterval = 600; // ms per fall (speed up per lvl)
    function loop(ts) {
        if (!lastTimestamp) lastTimestamp = ts;
        const elapsed = ts - lastTimestamp;
        if (!game.paused && !game.gameOver) {
            if (elapsed > fallInterval) {
                if (!game.softDrop()) {
                    // piece locked and placed
                }
                lastTimestamp = ts;
                updateStatsUI();
            }
        }
        // --- Garbage animation effect ---
        game.updateGarbageEffects();
        if (game.garbageRisingEvent) {
            if (game.garbageAnimTime === 0) {
                // Play sound effect here if wanted
            }
        }
        // Handle incoming garbage
        if (game.garbageQueue > 0 && !game.garbageRisingEvent) {
            game.processIncomingGarbage();
        }
        // Rendering
        renderer.drawGrid();
        renderer.drawGhost();
        renderer.drawPiece();
        renderer.drawNext();
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
}

function startAILoop() {
    // Let AI act every few ms
    aiLoop = setInterval(() => {
        if (!game.paused && !game.gameOver && ai.enabled) {
            ai.findBestMove();
        }
    }, 35);
}

function updateStatsUI() {
    document.getElementById('score').textContent = game.score;
    document.getElementById('lines').textContent = 'Lines: ' + game.lines;
    document.getElementById('level').textContent = 'Level: ' + game.level;
    document.getElementById('combo').textContent = game.comboCounter;
    document.getElementById('max-combo').textContent = 'Max Combo: ' + game.maxCombo;
}
