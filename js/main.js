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
    panel.innerHTML = `<b>Profile:</b><br>Name: ${player.name}<br>Rating: ${player.rating}<br>Games: ${player.gamesPlayed}`;
}

function setupGame() {
    game = new TetrisGame();
    renderer = new Renderer(
        document.getElementById('game-canvas'),
        document.getElementById('next-canvas'),
        game
    );
    ai = new AIPlayer(game);
    document.getElementById('score').textContent = game.score;
    document.getElementById('lines').textContent = 'Lines: ' + game.lines;
    document.getElementById('level').textContent = 'Level: ' + game.level;
    document.getElementById('combo').textContent = game.comboCounter;
    document.getElementById('max-combo').textContent = 'Max Combo: ' + game.maxCombo;
    renderer.drawGrid();
    renderer.drawPiece();
}

function startGameLoop() {
    if (gameLoop) clearInterval(gameLoop);
    gameLoop = setInterval(function(){
        if (!game.paused && !game.gameOver) {
            game.step();
            renderer.drawGrid();
            renderer.drawPiece();
            document.getElementById('score').textContent = game.score;
            document.getElementById('lines').textContent = 'Lines: ' + game.lines;
            document.getElementById('level').textContent = 'Level: ' + game.level;
            document.getElementById('combo').textContent = game.comboCounter;
            document.getElementById('max-combo').textContent = 'Max Combo: ' + game.maxCombo;
        }
    }, 32);
}
function startAILoop() {
    if (aiLoop) clearInterval(aiLoop);
    aiLoop = setInterval(function(){
        if(ai && ai.enabled && !game.paused && !game.gameOver){
            ai.playMove();
        }
    }, 32);
}
function setupControls() {
    document.getElementById('start-btn').onclick = function() {
        ai.enable();
        startAILoop();
    };
    document.getElementById('pause-btn').onclick = function() {
        game.paused = !game.paused;
    };
    document.getElementById('reset-btn').onclick = function() {
        game.reset();
        renderer.drawGrid();
        renderer.drawPiece();
        document.getElementById('score').textContent = game.score;
        document.getElementById('lines').textContent = 'Lines: ' + game.lines;
        document.getElementById('max-combo').textContent = 'Max Combo: ' + game.maxCombo;
    };
}
function setupThemeSystem() {
    if (typeof setupThemePanel !== 'undefined') {
        setupThemePanel();
    }
    // Board bg sync
    if (typeof TetrisTheme !== 'undefined') {
        document.body.style.background = TetrisTheme.currentTheme().boardBg || '#000';
    }
}
window.onload = function() {
    setupPlayer();
    setupProfilePanel();
    setupGame();
    setupControls();
    startGameLoop();
    setupThemeSystem();
};
