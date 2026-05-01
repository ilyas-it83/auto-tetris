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
// (new integration)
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
    } else if (typeof global !== 'undefined' && global.Matchmaking && global.Matchmaking.MatchmakingQueue) {
        queue = new global.Matchmaking.MatchmakingQueue();
    } else {
        // Fallback dummy for tests
        queue = { add: function(p, cb) { cb(null, null, p, {}); } };
    }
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
    if (!panel || !player) return;
    let historyPoints = player.ratingHistory.map(function(r,i){
        return '<div class="pt" style="bottom:' + (35 + (r.rating-1000)/8) + 'px;left:' + (8+(i*18)) + 'px;" title="Game ' + (i+1) + ': ' + r.rating + '"></div>';
    }).join('');
    // SVG graph for rating history
    let graph = '';
    if(player.ratingHistory.length > 1) {
        const w = 180, h = 60;
        let pts = player.ratingHistory.map(function(r, i) {
            let x = 18 + (i * ((w-36)/(player.ratingHistory.length-1)));
            let y = h-8 - Math.max(0, Math.min(h-16, (r.rating-1000)/10));
            return x+','+y;
        }).join(' ');
        graph = '<svg width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><polyline points="'+pts+'" fill="none" stroke="#ffd700" stroke-width="2"/><g>'+player.ratingHistory.map(function(r, i) {
            let x = 18 + (i * ((w-36)/(player.ratingHistory.length-1)));
            let y = h-8 - Math.max(0, Math.min(h-16, (r.rating-1000)/10));
            return '<circle cx="'+x+'" cy="'+y+'" r="3" fill="#ffd700"/>';
        }).join('')+'</g></svg>';
    }
    panel.innerHTML = '
    <h3>Your Profile</h3>
    <div><strong>Name:</strong> ' + player.name + '</div>
    <div><strong>ID:</strong> ' + player.id.slice(0,10) + '...</div>
    <div><strong>Rating:</strong> <span id="profile-rating">' + player.rating + ' ' + (player.isProvisional?'<span style="font-size:.9em;color:#ff0">(P)</span>':'') + '</span></div>
    <div><strong>Games played:</strong> ' + player.gamesPlayed + '</div>
    <div style="margin-top:8px"><strong>Rating History</strong> ' + graph + '</div>
    <div style="margin-top:7px;font-size: 0.95em;">(P) = Provisional (less than ' + ((typeof Matchmaking !== 'undefined' && Matchmaking.PROVISIONAL_GAMES) ? Matchmaking.PROVISIONAL_GAMES : 10) + ' games)</div>';
}

// --- MATCHMAKING UI LOGIC ---
function playMatchmakingGame() {
    // Simulate: Wait for match, then run games, update ELO
    if (!queue || !player) return;
    let searchBtn = typeof document !== 'undefined' ? document.getElementById('find-match-btn') : null;
    if(searchBtn) searchBtn.disabled = true;
    let mmPanel = typeof document !== 'undefined' ? document.getElementById('matchmaking-panel') : null;
    if (!mmPanel && typeof document !== 'undefined') {
        mmPanel = document.createElement('div');
        mmPanel.id = 'matchmaking-panel';
        mmPanel.className = 'matchmaking-panel';
        document.body.appendChild(mmPanel);
    }
    if (mmPanel) mmPanel.innerHTML = 'Searching for opponent (ELO ±200)...';
    // Simulate bot players locally
    let bot = generateBotPlayer();
    queue.add(player, function(opponent, oppCallback, p0, info) {
        let foundOpponent = opponent || bot;
        if (mmPanel) mmPanel.innerHTML = opponent ?
            'Found opponent: <b>' + foundOpponent.name + '</b> (Rating: ' + foundOpponent.rating + ')' :
            'No real player found. Matched to bot: <b>' + foundOpponent.name + '</b> (Rating: ' + foundOpponent.rating + ')';
        setTimeout(function() {
            simulateMatch(player, foundOpponent, function(win) {
                // Update ratings using ELO
                let yourResult = win ? 1 : 0;
                if(foundOpponent === bot && allPlayers.indexOf(bot) === -1) allPlayers.push(bot);
                if(typeof Matchmaking !== 'undefined' && typeof Matchmaking.updateRatings === 'function') {
                  Matchmaking.updateRatings(player, foundOpponent, yourResult);
                }
                player.matchHistory.push({ ts: Date.now(), opponent: foundOpponent.name, result: win?'Win':'Loss', rating: player.rating });
                foundOpponent.matchHistory.push({ ts: Date.now(), opponent: player.name, result: win?'Loss':'Win', rating: foundOpponent.rating });
                leaderboard.setPlayers(allPlayers);
                leaderboard.render();
                updateProfileUI();
                if (mmPanel) mmPanel.innerHTML += '<div>Game result: <b>'+(win?'Win':'Loss')+'</b>. <br>Your new rating: <b>' + player.rating + '</b></div>';
                if(searchBtn) searchBtn.disabled = false;
              });
        }, 650);
    });
}

function simulateMatch(p1, p2, callback) {
    // For demo: simple win/lose random, weight by ELO
    let p1Exp = (typeof Matchmaking !== 'undefined' && typeof Matchmaking.expectedScore === 'function') ? Matchmaking.expectedScore(p1.rating, p2.rating) : 0.5;
    let random = Math.random();
    let result = (random < p1Exp)?1:0;
    setTimeout(function(){
      callback(result === 1);
    }, 1200);
}
function generateBotPlayer() {
    let id = 'bot-' + Math.floor(Math.random()*99999);
    let n = 'Bot'+id.slice(-4);
    let rating = 1500 + Math.floor(Math.random()*700-350);
    let bot = new Player(id, n);
    bot.rating = rating;
    bot.gamesPlayed = 15 + Math.floor(Math.random()*100);
    bot.isProvisional = false;
    bot.ratingHistory = [{rating: bot.rating}];
    return bot;
}

function setupMatchmakingControls() {
    if (typeof document === 'undefined' || !document) return;
    let btn = document.getElementById('find-match-btn');
    if (!btn) {
        btn = document.createElement('button');
        btn.id = 'find-match-btn';
        btn.innerText = 'Find Match (ELO)';
        btn.className = 'match-btn';
        document.body.appendChild(btn);
    }
    btn.onclick = playMatchmakingGame;
}

// --- INIT ---
if (typeof window !== 'undefined' && window.document) {
    window.addEventListener('DOMContentLoaded', function() {
        setupPlayer();
        leaderboard.render();
        setupProfilePanel();
        setupMatchmakingControls();
    });
}

// For Node.js test compatibility
if (typeof module !== 'undefined' && module.exports) {
    module.exports.Player = Player;
    module.exports.Leaderboard = Leaderboard;
    module.exports.setupPlayer = setupPlayer;
    module.exports.simulateMatch = simulateMatch;
    module.exports.playMatchmakingGame = playMatchmakingGame;
    module.exports.updateProfileUI = updateProfileUI;
}
