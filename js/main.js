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
        const t = i / (hist.length - 1);
        const x = padding + t * (w - padding * 2);
        const y = h - padding - ((hist[i].rating - minR) / (maxR - minR)) * (h - padding * 2);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
}

function setScore(val) {
    if (typeof document !== 'undefined' && document) {
        document.getElementById('score').textContent = val;
    }
}
function setLines(val) {
    if (typeof document !== 'undefined' && document) {
        document.getElementById('lines').textContent = 'Lines: ' + val;
    }
}
function setLevel(val) {
    if (typeof document !== 'undefined' && document) {
        document.getElementById('level').textContent = 'Level: ' + val;
    }
}
function setCombo(val) {
    if (typeof document !== 'undefined' && document) {
        document.getElementById('combo').textContent = val;
    }
}
function setMaxCombo(val) {
    if (typeof document !== 'undefined' && document) {
        document.getElementById('max-combo').textContent = 'Max Combo: ' + val;
    }
}

function updateStatsPanel() {
    setScore(game.score);
    setLines(game.lines);
    setLevel(game.level);
    setCombo(game.getCurrentCombo());
    setMaxCombo(game.getMaxCombo());
}

function setupComboAudio() {
    const el = document.getElementById('combo-sound');
    if (el && game.setComboAudio) {
        game.setComboAudio(el);
    }
}

function mainGameLoop() {
    if (!game.gameOver && !game.paused) {
        // Usual tick logic ...
        // (simplification for this demo)
        if (!game.currentPiece) {
            game.spawnPiece();
        } else {
            if (!game.collision(0, 1)) {
                game.currentPiece.y++;
            } else {
                game.hardDrop();
            }
        }
    }
    updateStatsPanel();
    renderer.updateUI();
    // Decrement combo effect timer for rendering
    if (game.comboEffectTimer > 0) {
        game.comboEffectTimer--;
        if (game.comboEffectTimer === 0) {
            game.comboMilestone = false;
            game.comboBreak = false;
        }
    }
    requestAnimationFrame(mainGameLoop);
}

function startGame() {
    game = new TetrisGame();
    renderer = new Renderer(document.getElementById('game-canvas'), document.getElementById('next-canvas'), game);
    ai = new AIPlayer(game);
    setupComboAudio();
    updateStatsPanel();
    document.getElementById('start-btn').onclick = function () {
        ai.enable();
        game.paused = false;
    };
    document.getElementById('pause-btn').onclick = function () {
        game.paused = true;
        ai.disable();
    };
    document.getElementById('reset-btn').onclick = function () {
        startGame();
    };
    mainGameLoop();
}

window.onload = function () {
    setupPlayer();
    setupProfilePanel();
    startGame();
};
