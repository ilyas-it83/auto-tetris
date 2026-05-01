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
    if(hist.length < 2) return;
    let max = Math.max(...hist.map(x=>x.rating));
    let min = Math.min(...hist.map(x=>x.rating));
    let span = max-min+1;
    ctx.beginPath();
    ctx.moveTo(0,canvas.height-(hist[0].rating-min)/span*canvas.height);
    for(let i=1;i<hist.length;i++) {
        ctx.lineTo(i/hist.length*canvas.width, canvas.height-(hist[i].rating-min)/span*canvas.height);
    }
    ctx.strokeStyle = '#ffd700';
    ctx.stroke();
}
function startGame() {
    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(document.getElementById('game-canvas'), document.getElementById('next-canvas'), game);
    game.reset();
    updateInfoPanel();
    clearInterval(gameLoop);
    clearInterval(aiLoop);
    gameLoop = setInterval(gameTick, 30);
    aiLoop = setInterval(aiTick, 90);
}
function updateInfoPanel() {
    if(typeof document==='undefined') return;
    document.getElementById('score').textContent = game.score;
    document.getElementById('lines').textContent = 'Lines: '+game.lines;
    document.getElementById('level').textContent = 'Level: '+game.level;
    document.getElementById('max-combo').textContent = 'Max Combo: '+game.maxCombo;
    document.getElementById('combo').textContent = game.comboCounter>0?game.comboCounter:'0';
}
function gameTick() {
    if(game && !game.paused && !game.gameOver) {
        game.handleVisualUpdates && game.handleVisualUpdates(); // Combo effects
        renderer.drawGrid();
        renderer.drawPiece();
        updateInfoPanel();
    }
}
function aiTick() {
    if(game && ai && !game.paused && !game.gameOver && ai.enabled) {
        aiMove();
    }
}
function aiMove() {
    // For simplicity: just call hard drop if possible
    game.hardDrop();
}
function setupEventListeners() {
    if(typeof document===undefined) return;
    document.getElementById('start-btn').onclick = function() {
        ai.enable();
        if(!gameLoop)gameLoop = setInterval(gameTick,30);
        if(!aiLoop)aiLoop = setInterval(aiTick,90);
    };
    document.getElementById('pause-btn').onclick = function() {
        game.paused = !game.paused;
    };
    document.getElementById('reset-btn').onclick = function() {
        clearInterval(gameLoop); clearInterval(aiLoop);
        ai.disable();
        startGame();
    };
}
document.addEventListener('DOMContentLoaded',function(){
    setupPlayer();
    setupProfilePanel();
    startGame();
    setupEventListeners();
});
