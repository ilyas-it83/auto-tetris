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

// --- Player & Leaderboard code from matchmaking.js ---
function Player(id, name) {
    this.id = id;
    this.name = name;
    this.rating = 1500;
    this.isProvisional = true;
    this.gamesPlayed = 0;
    this.ratingHistory = [{rating: 1500}];
    this.matchHistory = [];
}
Player.prototype.updateRating = function(opponentElo, result) {
    var prev = this.rating;
    this.rating = Matchmaking.calculateElo(this.rating, opponentElo, result, this.gamesPlayed);
    this.gamesPlayed++;
    this.isProvisional = this.gamesPlayed < 10;
    this.ratingHistory.push({rating: this.rating});
};
Player.prototype.addMatch = function(match) {
    this.matchHistory.push(match);
};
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
    let svg = '';
    if (hist.length > 1) {
        let w = 200, h = 80, minR = Math.min(...hist.map(r=>r[1])), maxR = Math.max(...hist.map(r=>r[1]));
        minR = Math.min(minR, 1400); maxR = Math.max(maxR, 1600);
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
Leaderboard.prototype.getHTML = function() {
    let arr = this.getSorted();
    let html = '<h3>Leaderboard</h3>';
    html += '<table style="width:100%"><tr><th>#</th><th>Name</th><th>ELO</th></tr>';
    arr.forEach(function(p,i){
        html += '<tr><td>'+(i+1)+'</td><td>'+p.name+'</td><td>'+p.rating+'</td></tr>';
    });
    html += '</table>';
    return html;
};

// ========== Invisible Mode UI Integration ========== //
function createInvisibleModeUI() {
    if (typeof document === 'undefined') return;
    let panel = document.querySelector('.info-panel');
    if (!panel || document.getElementById('invisible-mode-panel')) return;
    let modeBox = document.createElement('div');
    modeBox.className = 'invisible-mode-box';
    modeBox.id = 'invisible-mode-panel';
    modeBox.style.background = 'rgba(0,0,0,0.3)';
    modeBox.style.padding = '10px';
    modeBox.style.borderRadius = '8px';
    modeBox.style.marginBottom = '10px';
    let modes = [
        { val: 'off',    name: 'Normal'},
        { val: 'easy',   name: 'Easy (Fade)'},
        { val: 'medium', name: 'Medium (Instant Invisible)'},
        { val: 'hard',   name: 'Hard (No Ghost)'},
        { val: 'memory', name: 'Memory' }
    ];
    let html = '<label style="color:#ffd700">Invisible Mode:</label> ';
    html += '<select id="invisible-mode-select">';
    for (let mode of modes) {
        html += '<option value="'+mode.val+'">'+mode.name+'</option>';
    }
    html += '</select>';
    html += '<div id="score-lines-memory" style="margin-top:10px;color:#ccc;font-size:0.95em">Score: <span id="score-val">0</span> | Lines: <span id="lines-val">0</span><br/>High Score: <span id="highscore-val">0</span></div>';
    modeBox.innerHTML = html;
    panel.prepend(modeBox);

    // On change: update game invisible mode
    document.getElementById('invisible-mode-select').addEventListener('change', function(e){
        if (game && game.setInvisibleMode) {
            game.setInvisibleMode(this.value);
            updateHighScoreDisplay();
        }
    });
}
function updateInvisibleStatsUI() {
    if (typeof document === 'undefined') return;
    let s = document.getElementById('score-val');
    let l = document.getElementById('lines-val');
    if (game && s && l) {
        s.textContent = game.score;
        l.textContent = game.lines;
    }
}
function updateHighScoreDisplay() {
    if (typeof document === 'undefined') return;
    let h = document.getElementById('highscore-val');
    if (game && h) {
        h.textContent = game.getHighScore();
    }
}

// Game initialization
window.onload = function () {
    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(document.getElementById('game-canvas'), document.getElementById('next-canvas'), game);

    createInvisibleModeUI();
    updateHighScoreDisplay();

    // --- Wire up controls ---
    document.getElementById('start-btn').onclick = function () {
        ai.enable();
    };
    document.getElementById('pause-btn').onclick = function () {
        ai.disable();
        game.paused = !game.paused;
    };
    document.getElementById('reset-btn').onclick = function () {
        game = new TetrisGame();
        ai = new AIPlayer(game);
        renderer = new Renderer(document.getElementById('game-canvas'), document.getElementById('next-canvas'), game);
        let select = document.getElementById('invisible-mode-select');
        if (select) game.setInvisibleMode(select.value);
        createInvisibleModeUI();
        updateHighScoreDisplay();
    };
    // --- Main game loop ---
    function gameTick() {
        if (!game.paused && !game.gameOver) {
            game.stepGameFrame();
            renderer.drawGrid();
            updateInvisibleStatsUI();
            // ----- High score update -----
            if (game.score > game.getHighScore()) {
                game.setHighScore(game.score);
                updateHighScoreDisplay();
            }
        }
        requestAnimationFrame(gameTick);
    }
    gameTick();
};
