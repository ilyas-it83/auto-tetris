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
Player.prototype.displayProfile = function() {
    if (typeof document === 'undefined') return;
    let pf = document.getElementById('player-profile');
    if (!pf) {
        pf = document.createElement('div');
        pf.id = 'player-profile';
        pf.className = 'player-profile';
        document.body.insertBefore(pf, document.body.firstChild);
    }
    let hist = this.ratingHistory.map(function(entry,i){
        return [i, entry.rating];
    });
    // Generate SVG graph points
    let svg = '';
    if (hist.length > 1) {
        let w = 200, h = 80, minR = Math.min(...hist.map(r=>r[1])), maxR = Math.max(...hist.map(r=>r[1]));
        minR = Math.min(minR, 1400); maxR = Math.max(maxR, 1600); // Clamp for more readable graph
        let pts = hist.map(function(r,i){
            let x = Math.round(i / (hist.length-1) * (w-8)) + 4;
            let y = Math.round(h-4 - (r[1]-minR)/(maxR-minR)*(h-8)) + 4;
            return x+','+y;
        }).join(' ');
        svg = '<svg width="'+w+'" height="'+h+'" style="vertical-align:middle;display:block;margin:auto"><polyline fill="none" stroke="#02f" stroke-width="2" points="'+pts+'" /><circle r="3" cx="'+(Math.round((hist.length-1)/(hist.length-1)*(w-8))+4)+'" cy="'+(Math.round(h-4 - (hist[hist.length-1][1]-minR)/(maxR-minR)*(h-8))+4)+'" fill="#4fc3f7" /></svg>';
    }
    pf.innerHTML =
        '<h3>Profile</h3>' +
        '<b>'+this.name+'</b><br>' +
        'ELO: <span id="player-rating">'+this.rating+'</span>' + (this.isProvisional ? ' <span style="color:#ffd700;font-size:0.9em" title="Provisional">(P)</span>': '') + '<br>' +
        'Games: '+this.gamesPlayed + '<br>' +
        svg + '<div style="margin-top:8px;color:#aaa;font-size:0.9em">ELO rating history</div>';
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
    // ... omitted for brevity ...
};

// Main game initialization logic
function initGame() {
    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(
        document.getElementById('game-canvas'),
        document.getElementById('next-canvas'),
        game
    );
    // Start game loop
    startGameLoop();
}

function startGameLoop() {
    if (gameLoop) clearInterval(gameLoop);
    gameLoop = setInterval(function() {
        if (game && !game.gameOver) {
            // Processing garbage system
            game.processGarbageQueue();
            game.updateGarbageVisuals();
            renderer.drawGrid(); // always keeps visual bar up to date
        }
    }, 1000/60);
}

window.addEventListener('DOMContentLoaded', function() {
    initGame();
});
