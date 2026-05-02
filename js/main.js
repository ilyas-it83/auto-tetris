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
let sprintModeActive = false;
let lastLines = 0;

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
// ---- SPRINT UI & INTEGRATION ----
function renderSprintPanel() {
    let panel = document.getElementById('leaderboard-panel');
    if (!panel) return;
    panel.innerHTML = '';

    // --- Timer display ---
    let timerBox = document.createElement('div');
    timerBox.id = 'sprint-timer-box';
    timerBox.style.fontSize = '2.2em';
    timerBox.style.fontWeight = 'bold';
    timerBox.style.padding = '10px';
    timerBox.style.marginBottom = '8px';
    timerBox.style.background = 'rgba(35,35,45,0.23)';
    timerBox.style.borderRadius = '10px';
    timerBox.style.color = '#e6ff00';
    timerBox.style.letterSpacing = '1px';
    timerBox.style.textShadow = '0 1px 8px #000';

    // --- Lines remaining ---
    let linesBox = document.createElement('div');
    linesBox.id = 'sprint-lines-box';
    linesBox.style.fontSize = '1.3em';
    linesBox.style.padding = '7px';
    linesBox.style.marginBottom = '9px';
    linesBox.style.background = 'rgba(35,35,45,0.09)';
    linesBox.style.borderRadius = '8px';

    // --- PPS ---
    let ppsBox = document.createElement('div');
    ppsBox.id = 'sprint-pps-box';
    ppsBox.style.fontSize = '1.1em';
    ppsBox.style.marginBottom = '9px';
    ppsBox.style.color = '#0ffff0';
    // --- Best time ---
    let bestBox = document.createElement('div');
    bestBox.id = 'sprint-best-box';
    bestBox.style.fontSize = '1.1em';
    bestBox.style.marginBottom = '7px';

    // --- Leaderboard ---
    let boardWrap = document.createElement('div');
    boardWrap.id = 'sprint-leaderboard-wrap';
    boardWrap.style.marginTop = '8px';
    boardWrap.style.fontSize = '0.99em';
    boardWrap.innerHTML = '<b>Top 10 Sprint Times</b><br><div id="sprint-leaderboard-table">Loading...</div>';

    panel.appendChild(timerBox);
    panel.appendChild(linesBox);
    panel.appendChild(ppsBox);
    panel.appendChild(bestBox);
    panel.appendChild(boardWrap);
}

function formatSprintTime(ms) {
    if (typeof ms !== 'number' || isNaN(ms)) return '--:--.---';
    let mm = Math.floor(ms / 60000), ss = Math.floor((ms % 60000) / 1000), mmm = ms % 1000;
    return `${mm.toString().padStart(2,'0')}:${ss.toString().padStart(2,'0')}.${mmm.toString().padStart(3,'0')}`;
}

function updateSprintPanel(forceEndStats) {
    if (!game || !game.isSprintMode()) return;
    let timerBox = document.getElementById('sprint-timer-box');
    let linesBox = document.getElementById('sprint-lines-box');
    let ppsBox = document.getElementById('sprint-pps-box');
    let bestBox = document.getElementById('sprint-best-box');
    let leaderboardTable = document.getElementById('sprint-leaderboard-table');

    if (timerBox) {
        // timer: live if running, or show final if finished
        let liveMs = game.sprintFinished ? game.sprintCurrentTime : (game.sprintStarted && game.sprintStartTime ? (Date.now() - game.sprintStartTime) : 0);
        timerBox.textContent = formatSprintTime(liveMs);
        if (game.sprintFinished) timerBox.style.color="#ffae42";
        else if (game.sprintStarted) timerBox.style.color="#e6ff00";
        else timerBox.style.color="#fff";
    }
    if (linesBox)
        linesBox.textContent = `Lines Left: ${game.sprintLinesRemaining}`;

    if (ppsBox)
        ppsBox.textContent = `PPS: ${game.getSprintPPS().toFixed(2)}`;

    if (bestBox && game.sprintPersonalBest)
        bestBox.textContent = `Personal Best: ${formatSprintTime(game.sprintPersonalBest)}`;

    // Leaderboard
    if (leaderboardTable) {
        let list = game.getSprintLeaderboard().slice(0,10);
        let html = '';
        if (list.length === 0) html = '<em>No records yet</em>';
        else {
            html += '<table style="width:100%"><tr><th>#</th><th>Name</th><th>Time</th><th>PPS</th></tr>';
            list.forEach((e,i)=>{
                html += `<tr><td>${i+1}</td><td>${e.name?e.name:'Anon'}</td><td>${formatSprintTime(e.time)}</td><td>${e.pps.toFixed(2)}</td></tr>`;
            });
            html += '</table>';
        }
        leaderboardTable.innerHTML = html;
    }
    // Post-game stats
    if (game.sprintFinished && (forceEndStats||!document.getElementById('sprint-end-stats'))) {
        setTimeout(()=>{
            if (!document.getElementById('sprint-end-stats')) {
                let statsPanel = document.createElement('div');
                statsPanel.id = 'sprint-end-stats';
                statsPanel.style.background = 'rgba(0,0,0,0.7)';
                statsPanel.style.borderRadius = '10px';
                statsPanel.style.padding = '15px';
                statsPanel.style.marginTop = '12px';
                statsPanel.style.boxShadow = '0 0 24px #0008';
                statsPanel.style.color = '#fff';
                statsPanel.style.fontSize = '1.13em';
                let stats = game.getSprintStats();
                let perf = (stats.time<=60000)?"Expert":
                    (stats.time<=90000)?"Advanced":
                    (stats.time<=120000)?"Intermediate":
                    (stats.time<=180000)?"Beginner":"Novice";
                statsPanel.innerHTML = `<h3>Sprint Complete!</h3>`+
                    `<b>Time:</b> ${formatSprintTime(stats.time)}<br>`+
                    `<b>Pieces used:</b> ${stats.pieceCount}<br>`+
                    `<b>PPS:</b> ${stats.pps.toFixed(2)}<br>`+
                    `<b>Rank:</b> <span style='color:#38fd79'>${perf}</span><br>`+
                    ((game.sprintPersonalBest && Math.abs(stats.time-game.sprintPersonalBest)<10)? '<b>🎉 New PB!</b> <br>':'')+
                    `<button id="sprint-newgame-btn" style='border:2px solid #ffd700;background:#222;color:#ffd700;padding:8px 18px;border-radius:8px;font-size:1.12em;cursor:pointer;margin-top:10px'>Play Again</button>`;
                let panel = document.getElementById('leaderboard-panel');
                panel.appendChild(statsPanel);
                document.getElementById('sprint-newgame-btn').onclick = ()=>{
                    startSprintModeGame();
                };
            }
        }, 150);
    }
}

function startSprintModeGame() {
    if (game && typeof game.stopSprintMode==='function') game.stopSprintMode();
    sprintModeActive = true;
    lastLines = 0;
    game = new TetrisGame();
    game.startSprintMode();
    ai = new AIPlayer(game);
    ai.enable();
    renderer = new Renderer(document.getElementById('game-canvas'), document.getElementById('next-canvas'), game);
    renderSprintPanel();
    updateSprintPanel();
    // Start main game loop
    if (gameLoop) clearInterval(gameLoop);
    gameLoop = setInterval(mainSprintGameTick, 14); // 70+ fps, AI controls fall
    // Start AI loop (extremely fast for sprint mode)
    if (aiLoop) clearInterval(aiLoop);
    aiLoop = setInterval(mainSprintAILoop, 5); // tight
}

function mainSprintGameTick() {
    if (!game.isSprintMode() || game.sprintFinished) return;
    // update timer
    updateSprintPanel();
    renderer.drawGrid();
}

function mainSprintAILoop() {
    if (!game.isSprintMode() || game.sprintFinished) return;
    // First move = start the timer
    if (!game.sprintStarted && game.currentPiece) {
        game.sprintTimerStart();
    }
    // AI moves/drops piece, triggers piece count + line clear accounting
    // The precise hooks depend on AI/game.js logic. For demo, we simulate:
    if (typeof ai.makeMove === 'function') ai.makeMove();
    // After piece lock in, increment count, process lines cleared, check goal
    // These hooks would normally be in game.js step logic.
    // Here, as AI is automatic, we poll lines from game.lines
    if (typeof game.lines === 'number') {
        let linesCleared = game.lines - lastLines;
        if (linesCleared > 0) {
            game.addLinesSprintMode(linesCleared);
            lastLines = game.lines;
        }
    }
    // For each piece locked, increment piece count
    // For demo (update with your actual piece lock logic):
    if (typeof game.currentPiece !== 'undefined' && typeof game.pieceJustLocked !== 'undefined' && game.pieceJustLocked) {
        game.addPieceCount();
        game.pieceJustLocked = false;
    }
    // Check for sprint goal reached
    game.sprintModeGameOverCheck();
    if (game.sprintFinished) updateSprintPanel(true);
}

function setupSprintButton() {
    // Add Sprint button to controls
    let controls = document.querySelector('.controls');
    if (!document.getElementById('start-sprint-btn')) {
        let btn = document.createElement('button');
        btn.id = 'start-sprint-btn';
        btn.textContent = 'Sprint 40L Mode';
        btn.style.background = 'linear-gradient(135deg,#fdcf6a 0%,#f1666a 100%)';
        btn.style.color = '#232'; btn.style.fontWeight = 'bold';
        btn.style.marginTop = '14px';
        btn.onclick = function() { 
            startSprintModeGame();
        };
        controls.appendChild(btn);
    }
}

if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', ()=>{
        setupSprintButton();
    });
}
