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
    // See matchmaking.js for ELO logic
    this.id = id;
    this.name = name;
    this.rating = 1500;
    this.isProvisional = true;
    this.gamesPlayed = 0;
    this.ratingHistory = [{rating: 1500}];
    this.matchHistory = [];
}
function Leaderboard() {
    this.players = [];
}
Leaderboard.prototype.setPlayers = function(players) {
    this.players = players;
};
Leaderboard.prototype.getSorted = function() {
    return this.players.slice().sort(function(a,b){
        return b.rating - a.rating;
    });
};
Leaderboard.prototype.render = function() {
    if (typeof document === 'undefined') return;
    let board = document.getElementById('leaderboard-panel');
    if (!board) {
        board = document.createElement('div');
        board.id = 'leaderboard-panel';
        board.className = 'leaderboard-panel';
        document.body.appendChild(board);
    }
    let sorted = this.getSorted();
    let html = `<h3>Leaderboard (ELO)</h3><table class="lb-table"><tr><th>Rank</th><th>Name</th><th>Rating</th><th>Games</th></tr>`;
    for (let i=0;i<sorted.length;i++) {
        let p = sorted[i];
        html += `<tr><td>${i+1}</td><td>${p.name}</td><td>${p.rating} ${p.isProvisional ? '<span style="font-size:0.85em;color:#ff0">(P)</span>' : ''}</td><td>${p.gamesPlayed}</td></tr>`;
    }
    html += `</table>`;
    board.innerHTML = html;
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
    let name = player ? player.name : '';
    panel.innerHTML = `<h3>Profile</h3><div>Name: <b>${name}</b></div>`;
}
function setupGameAndAI() {
    game = new TetrisGame();
    ai = new AIPlayer(game);
    const gameCanvas = document.getElementById('game-canvas');
    const nextCanvas = document.getElementById('next-canvas');
    renderer = new Renderer(gameCanvas, nextCanvas, game);
}
function startGameLoop() {
    if (gameLoop) clearInterval(gameLoop);
    gameLoop = setInterval(gameRenderTick, 1000/60);
}
function gameRenderTick() {
    renderer.drawGrid();
    renderer.drawPiece();
    renderer.drawNextPiece();
    renderer.updateInfoPanel();
}
// AI Game Flow
function startAI() {
    ai.enable();
    if (aiLoop) clearInterval(aiLoop);
    aiLoop = setInterval(aiTick, 70);
}
function pauseAI() {
    ai.disable();
    if (aiLoop) clearInterval(aiLoop);
}
function resetGame() {
    pauseAI();
    game.reset();
    startGameLoop();
    renderer.updateInfoPanel();
    renderer.drawGrid();
    renderer.drawPiece();
    renderer.drawNextPiece();
}
function aiTick() {
    if (game.gameOver) {
        pauseAI();
        return;
    }
    // AI makes a move toward best position
    let move = ai.findBestMove();
    if (!move) {
        // hard drop if stuck
        game.drop();
        return;
    }
    if (move.rotation) {
        for (let r=0;r<move.rotation;r++) game.rotate();
    }
    if (typeof move.x === 'number') {
        while (game.currentPiece.x < move.x) game.moveRight();
        while (game.currentPiece.x > move.x) game.moveLeft();
    }
    // drop piece
    game.drop();
}
// Button Events
function setupButtons() {
    if (typeof document==='undefined') return;
    document.getElementById('start-btn').onclick = function(){
        startAI();
    };
    document.getElementById('pause-btn').onclick = function(){
        pauseAI();
    };
    document.getElementById('reset-btn').onclick = function(){
        resetGame();
    };
}
// Initialize
window.onload = function() {
    setupPlayer();
    setupProfilePanel();
    setupGameAndAI();
    setupButtons();
    resetGame();
};
