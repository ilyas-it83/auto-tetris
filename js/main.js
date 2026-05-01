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

function Player(id, name) {
    this.id = id;
    this.name = name;
    this.rating = 1000;
    this.isProvisional = true;
    this.gamesPlayed = 0;
    this.ratingHistory = [{rating: 1000}];
}
function Leaderboard() {
    this.players = [];
}
Leaderboard.prototype.setPlayers = function(players) {
    this.players = players;
};
// Setup functions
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
        let x = padding + (w - 2 * padding) * (i / (hist.length - 1));
        let y = h - padding - (h - 2 * padding) * ((hist[i].rating - minR) / Math.max(1, (maxR - minR)));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
}

function startGame() {
    game = new TetrisGame();
    game.reset();
    ai = new AIPlayer(game);
    renderer = new Renderer(
        document.getElementById('game-canvas'),
        document.getElementById('next-canvas'),
        game
    );
    updateGameUI();
    setupEventHandlers();
}
function updateGameUI() {
    document.getElementById('score').textContent = game.score;
    document.getElementById('lines').textContent = 'Lines: ' + game.lines;
    document.getElementById('level').textContent = 'Level: ' + game.level;
    document.getElementById('combo').textContent = game.comboCounter;
    document.getElementById('max-combo').textContent = 'Max Combo: ' + game.maxCombo;
    renderer.drawGrid();
    renderer.drawPiece();
}
function setupEventHandlers() {
    document.getElementById('start-btn').onclick = function() {
        ai.enable();
        game.paused = false;
    };
    document.getElementById('pause-btn').onclick = function() {
        game.paused = !game.paused;
    };
    document.getElementById('reset-btn').onclick = function() {
        game.reset();
        updateGameUI();
    };
    document.addEventListener('keydown', function(e) {
        if (!game || game.gameOver || game.paused) return;
        if (e.key === 'ArrowLeft') { game.move(-1, 0); } 
        else if (e.key === 'ArrowRight') { game.move(1, 0); } 
        else if (e.key === 'ArrowDown') { game.move(0, 1); } 
        else if (e.key === ' ') { game.drop(); }
        else if (e.key === 'ArrowUp') { game.rotate(); }
        updateGameUI();
    });
}
function runLoops() {
    clearInterval(gameLoop);
    clearInterval(aiLoop);
    gameLoop = setInterval(function() {
        if (!game || game.paused || game.gameOver) return;
        if (!ai.enabled) game.move(0,1);
        else {
            // Make AI act
            const move = ai.findBestMove();
            if (move) {
                // rotate piece until rotation matches
                let curRot = 0;
                while (curRot < move.rotation) {
                    game.rotate();
                    curRot++;
                }
                game.currentPiece.x = move.x;
                // drop
                while (!game.collision(0, 1)) {
                    game.currentPiece.y++;
                }
                game.placePiece();
            } else {
                game.move(0,1);
            }
        }
        updateGameUI();
        if (game.gameOver) { ai.disable(); }
    }, 400);
}
if (typeof window !== 'undefined' && window.document) {
    window.addEventListener('DOMContentLoaded', function() {
        setupPlayer();
        setupProfilePanel();
        startGame();
        runLoops();
    });
}
