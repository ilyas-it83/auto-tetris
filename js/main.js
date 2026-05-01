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

// --- MATCHMAKING SYSTEM ---
if (typeof window !== 'undefined') {
    window.Matchmaking = window.Matchmaking || {};
}
// Node.js/CommonJS compatibility
if (typeof global !== 'undefined' && !global.window) {
    global.Matchmaking = global.Matchmaking || {};
}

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
    // Load or simulate persistent data here
    allPlayers = [player];
    leaderboard = new Leaderboard();
    leaderboard.setPlayers(allPlayers);
    if (typeof Matchmaking !== 'undefined' && Matchmaking.MatchmakingQueue) {
        queue = new Matchmaking.MatchmakingQueue();
    } else if (typeof window !== 'undefined' && window.Matchmaking && window.Matchmaking.MatchmakingQueue) {
        queue = new window.Matchmaking.MatchmakingQueue();
    }
}

function runTetris() {
    // Initializes Tetris core
    setupPlayer();
    // Select main DOM elements
    let gameCanvas = document.getElementById('game-canvas');
    let nextCanvas = document.getElementById('next-canvas');
    game = new TetrisGame();
    renderer = new Renderer(gameCanvas, nextCanvas, game);
    ai = new AIPlayer(game);
    // Simple main loop
    function gameTick() {
        if (!game.paused && !game.gameOver) {
            game.step();
            renderer.drawGrid();
            renderer.drawPiece();
            renderer.drawNext();
            updateGameStatsDisplay();
        }
        gameLoop = setTimeout(gameTick, 50);
    }
    // Start/pause/reset buttons
    document.getElementById('start-btn').onclick = function() {
        ai.enable();
        game.paused = false;
    };
    document.getElementById('pause-btn').onclick = function() {
        game.paused = true;
        ai.disable();
    };
    document.getElementById('reset-btn').onclick = function() {
        game = new TetrisGame();
        renderer.game = game;
        ai = new AIPlayer(game);
        ai.disable();
        game.paused = false;
        renderer.drawGrid();
        renderer.drawNext();
        updateGameStatsDisplay();
    };
    // Render first frame
    renderer.drawGrid();
    renderer.drawNext();
    updateGameStatsDisplay();
    gameTick();
}

function updateGameStatsDisplay() {
    let stats = [
        { el: 'score', value: game.score },
        { el: 'lines', value: 'Lines: ' + game.lines },
        { el: 'level', value: 'Level: ' + game.level },
        { el: 'max-combo', value: 'Max Combo: ' + game.maxCombo },
        { el: 'combo', value: game.comboCounter },
    ];
    for (let stat of stats) {
        let el = document.getElementById(stat.el);
        if (el) el.innerHTML = stat.value;
    }
}

// ========== TOURNAMENT SYSTEM =========== //
function samplePlayers(count) {
    // Demo only: generate bots+players, seeded by random ELO
    let arr = [];
    for (let i = 0; i < count; i++) {
        arr.push({
            id: 'p' + i,
            name: (i === 0) ? player.name : 'Bot #' + i,
            rating: (i === 0) ? player.rating : Math.floor(1200 + Math.random()*800)
        });
    }
    return arr;
}
function initTournamentMode() {
    // Let players pick bracket size
    let panel = document.getElementById('tournament-panel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'tournament-panel';
        document.body.appendChild(panel);
    }
    let bracketOpts = [8, 16, 32];
    panel.innerHTML = '<h2>Tournament Mode</h2>' +
        '<label>Bracket Size: <select id="bracket-size-select">' +
            bracketOpts.map(s => `<option>${s}</option>`).join('') +
            '</select></label> ' +
        '<label>Best-of: <select id="tournament-bestof"><option>3</option><option>5</option></select></label> ' +
        '<button id="start-tournament-btn">Start Tournament</button>' +
        '<div id="bracket-view"></div>' +
        '<div id="tourn-admin-panel"></div>' +
        '<div id="tourn-history-panel"></div>';
    document.getElementById('start-tournament-btn').onclick = function() {
        let s = Number(document.getElementById('bracket-size-select').value);
        let b = Number(document.getElementById('tournament-bestof').value);
        let sp = samplePlayers(s);
        startTournamentWithPlayers(sp, b);
    };
    // Attempt to load last tournament
    if (window.Tournament && Tournament.active) {
        Tournament.active.renderBracket('bracket-view');
        Tournament.active.renderAdminControls('tourn-admin-panel');
        Tournament.active.renderHistory('tourn-history-panel');
    }
}
function startTournamentWithPlayers(seedPlayers, bestOf) {
    let t = new Tournament.Tournament({
        id: 'main',
        name: 'Auto-Playing Tetris',
        players: seedPlayers,
        bestOf: bestOf,
        adminMode: true,
        onUpdate: function(tourn) {
            tourn.renderBracket('bracket-view');
            tourn.renderAdminControls('tourn-admin-panel');
            tourn.renderHistory('tourn-history-panel');
        }
    });
    Tournament.active = t;
    t.renderBracket('bracket-view');
    t.renderAdminControls('tourn-admin-panel');
    t.renderHistory('tourn-history-panel');
}
// Allow manual champion celebration replay
function showChampionCelebration(championName) {
    if (!championName) return;
    let root = document.getElementById('champion-effect-root');
    if (!root) {
        root = document.createElement('div');
        root.id = 'champion-effect-root';
        document.body.appendChild(root);
    }
    root.innerHTML = '<div class="champion-celebration">🏆 Champion: <b>' + championName + '</b>!</div>';
    setTimeout(() => { root.innerHTML = ''; }, 4000);
}
// On startup, add Tournament tab
if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
        runTetris();
        // Tournament tab
        let tab = document.createElement('button');
        tab.id = 'tournament-tab-btn';
        tab.innerHTML = '🏆 Tournament';
        tab.style.position = 'fixed';
        tab.style.top = '18px';
        tab.style.right = '18px';
        tab.style.zIndex = 9999;
        tab.onclick = function() {
            initTournamentMode();
            tab.style.opacity = 0.65;
        };
        document.body.appendChild(tab);
    });
}
