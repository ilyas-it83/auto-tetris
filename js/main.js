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

if (typeof window !== 'undefined') {
    window.Matchmaking = window.Matchmaking || {};
}
if (typeof global !== 'undefined' && !global.window) {
    global.Matchmaking = global.Matchmaking || {};
}

function Player(id, name) {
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
    let html = '<h3>Leaderboard (ELO)</h3><table class="lb-table"><tr><th>Rank</th><th>Name</th><th>Rating</th><th>Games</th></tr>';
    for (let i=0;i<sorted.length;i++) {
        let p = sorted[i];
        html += '<tr><td>' + (i+1) + '</td><td>' + p.name + '</td><td>' + p.rating + (p.isProvisional ? ' <span style="font-size:0.85em;color:#ff0">(P)</span>' : '') + '</td><td>' + p.gamesPlayed + '</td></tr>';
    }
    html += '</table>';
    board.innerHTML = html;
};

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
    if (typeof Matchmaking !== 'undefined' && Matchmaking.MatchmakingQueue) {
        queue = new Matchmaking.MatchmakingQueue();
    } else if (typeof window !== 'undefined' && window.Matchmaking && window.Matchmaking.MatchmakingQueue) {
        queue = new window.Matchmaking.MatchmakingQueue();
    }
}

function loop() {
    if (game && !game.gameOver && !game.paused) {
        game.step();
        renderer.drawGrid();
        renderer.drawPiece();
        renderer.drawNext();
        renderer.drawInfoPanel();
    }
    requestAnimationFrame(loop);
}

function startGame() {
    game.reset();
    renderer.drawGrid();
    renderer.drawPiece();
    renderer.drawNext();
    renderer.drawInfoPanel();
}
window.addEventListener('DOMContentLoaded', function() {
    if (!window.TetrisGame) return;
    setupPlayer();
    game = new window.TetrisGame.TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(document.getElementById('game-canvas'), document.getElementById('next-canvas'), game);
    renderer.drawGrid();
    renderer.drawNext();
    renderer.drawInfoPanel();
    // Buttons
    document.getElementById('start-btn').onclick = function() {
        ai.enable();
        game.paused = false;
    };
    document.getElementById('pause-btn').onclick = function() {
        ai.disable();
        game.paused = true;
    };
    document.getElementById('reset-btn').onclick = function() {
        ai.disable();
        startGame();
    };
    // Start main game loop
    requestAnimationFrame(loop);
});
