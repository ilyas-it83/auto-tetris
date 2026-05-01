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
    let html = `<h3>Player Profile</h3><div>Name: ${player.name}</div><div>Rating: ${player.rating} ${player.isProvisional?'<span style="font-size:0.85em;color:#ff0">(P)</span>':''}</div><div>Games Played: ${player.gamesPlayed}</div>`;
    panel.innerHTML = html;
}
function setupGame() {
    game = new TetrisGame();
    ai = new AIPlayer(game);
    let gameCanvas = document.getElementById('game-canvas');
    let nextCanvas = document.getElementById('next-canvas');
    renderer = new Renderer(gameCanvas, nextCanvas, game);
}
function mainLoop() {
    renderer.drawGrid();
    renderer.drawPiece();
    renderer.drawNext();
    renderer.drawScore();
    renderer.drawCombo();
    renderer.drawStats();
    if (!game.gameOver && !game.paused) {
        game.step();
    }
    gameLoop = requestAnimationFrame(mainLoop);
}
function aiStep() {
    if (!game.gameOver && !game.paused && ai && ai.enabled) {
        let move = ai.findBestMove();
        if (move) ai.makeMove(move);
    }
    aiLoop = setTimeout(aiStep, 40);
}
function setupTournamentUI() {
    // Add a panel in DOM for tournament bracket system
    if(typeof document==='undefined') return;
    let brPanel = document.getElementById('tournament-bracket');
    if(!brPanel){
        brPanel = document.createElement('div');
        brPanel.id = 'tournament-bracket';
        document.body.appendChild(brPanel);
    }
}
function showTournamentCreateForm() {
    if(typeof document==='undefined') return;
    let form = document.getElementById('tournament-create-form');
    if(!form){
        form = document.createElement('div');
        form.id = 'tournament-create-form';
        form.style = 'margin:22px auto 10px auto;padding:14px 0;width:325px;max-width:99vw;text-align:left;background:rgba(0,0,0,.13);border-radius:7px;box-shadow:0 2px 8px #0005;';
        document.body.insertBefore(form, document.body.firstChild.nextSibling);
    }
    let presetPlayers = Array.from({length: 8}, (_, i) => ({ id: 'ai'+i, name: 'AI'+(i+1), rating: 1200 + Math.floor(Math.random()*900) }));
    let opt = `<h3>Create Tournament</h3>`;
    opt += `<label for="tmaxp">Number of players:</label><select id="tmaxp"><option>8</option><option>16</option><option>32</option></select><br><br>`;
    opt += `<label for="tmatchtype">Match type:</label><select id="tmatchtype"><option value="3">Best of 3</option><option value="5">Best of 5</option></select><br><br>`;
    opt += `<label><input type="checkbox" id="tseedbyelo" checked> Seed by ELO</label><br><br>`;
    opt += `<button id="t-create-btn">Create Tournament</button>`;
    form.innerHTML = opt;
    setTimeout(()=>{
      let btn=document.getElementById('t-create-btn');
      btn.onclick=function(){
        let mpx=parseInt(document.getElementById('tmaxp').value,10);
        let matchType=parseInt(document.getElementById('tmatchtype').value,10);
        let doSeedByELO=document.getElementById('tseedbyelo').checked;
        // Use demo AIs for pop (replace with real players for online/human case)
        let players=[];
        for(var i=0;i<mpx;i++){
          let pl=presetPlayers[i] || { id:'ai'+i, name:'AI'+(i+1), rating: 1200 + Math.floor(Math.random()*1000) };
          players.push(pl);
        }
        tournament = new Tournament({
          name: 'Tetris AI-VS-AI',
          players: players,
          maxPlayers: mpx,
          matchType: matchType,
          eloSeeding: doSeedByELO,
        });
        tournament.adminMode = true;
        renderBracket('tournament-bracket',tournament);
        form.style.display='none';
        // Start
        tournament.generateBracket();
        tournament.start();
        renderBracket('tournament-bracket',tournament);
        setTimeout(function(){ runTournament(tournament); }, 400);
      }
    },20);
}
function setupTournamentSystem() {
    setupTournamentUI();
    showTournamentCreateForm();
}
window.onload = function() {
    setupPlayer();
    setupProfilePanel();
    setupGame();
    leaderboard.render();
    setupTournamentSystem();
    // Only start main loop if not in tournament match (can be customized)
    mainLoop();
    aiLoop = setTimeout(aiStep, 40);
    // Button events
    if(typeof document !== 'undefined'){
        document.getElementById('start-btn').onclick = function(){ ai.enable(); };
        document.getElementById('pause-btn').onclick = function(){ game.paused = !game.paused; };
        document.getElementById('reset-btn').onclick = function(){ game.reset(); renderer.drawGrid(); };
    }
};
