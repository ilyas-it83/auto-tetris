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
    panel.innerHTML = `<div><strong>${player.name}</strong></div><div>ID: ${player.id}</div><div>Rating: ${player.rating}</div>`;
}
// main entry point
window.addEventListener('DOMContentLoaded', function() {
    setupPlayer();
    setupProfilePanel();
    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(document.getElementById('game-canvas'), document.getElementById('next-canvas'), game);
    window.game = game;
    window.ai = ai;
    window.renderer = renderer;
    // Theme system attaches itself
    // Theme system: update board when theme changes
    if (window.TetrisTheme && window.TetrisTheme.mount && typeof window.TetrisTheme.mount === 'function') {
        window.TetrisTheme.mount();
    }
    // Save theme to localStorage and use background color
    if (window.TetrisTheme && window.TetrisTheme.currentTheme) {
        document.body.style.background = window.TetrisTheme.currentTheme().boardBg || document.body.style.background;
    }
    // Render initial board and next piece
    renderer.drawGrid();
    renderer.drawPiece();
    renderer.drawNextPiece();
    // Start/pause/reset controls
    document.getElementById('start-btn').onclick = function() {
        ai.enable();
        runGame();
    };
    document.getElementById('pause-btn').onclick = function() {
        ai.disable();
        clearInterval(gameLoop);
        clearInterval(aiLoop);
    };
    document.getElementById('reset-btn').onclick = function() {
        game.reset();
        renderer.drawGrid();
        renderer.drawPiece();
        renderer.drawNextPiece();
    };
    // Theme gallery show/hide
    document.body.addEventListener('keydown', function(e) {
        if (e.key === 't') {
            let panel = document.getElementById('theme-panel');
            if (panel) {
                panel.style.display = (panel.style.display === 'none' ? 'block' : 'none');
            }
        }
    });
    // Theme preview updates
    if (window.TetrisTheme && window.TetrisTheme.updatePreview) {
        window.TetrisTheme.updatePreview();
    }
});
function runGame() {
    clearInterval(gameLoop);
    clearInterval(aiLoop);
    gameLoop = setInterval(function() {
        if (!game.paused && !game.gameOver) {
            game.tick();
            renderer.drawGrid();
            renderer.drawPiece();
            renderer.drawNextPiece();
            // update score/lines/level/combo UI
            document.getElementById('score').innerText = game.score;
            document.getElementById('lines').innerText = 'Lines: ' + game.lines;
            document.getElementById('level').innerText = 'Level: ' + game.level;
            document.getElementById('combo').innerText = game.comboCounter;
            document.getElementById('max-combo').innerText = 'Max Combo: ' + game.maxCombo;
        }
    }, 48);
    aiLoop = setInterval(function() {
        if (ai.enabled && !game.gameOver && !game.paused) {
            ai.makeMove();
        }
    }, 52);
}