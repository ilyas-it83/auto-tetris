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

// --- TOURNAMENT INTEGRATION ---
function setupTournamentSystem() {
    // Tournament UI
    var tourDiv = document.getElementById('tournament-panel');
    if (!tourDiv) {
        tourDiv = document.createElement('div');
        tourDiv.id = 'tournament-panel';
        tourDiv.className = 'tournament-panel';
        document.body.appendChild(tourDiv);
    }
    tourDiv.innerHTML = '<h2>Tournament Bracket</h2>' +
        '<div id="tournament-bracket-panel"></div>' +
        '<div id="tournament-controls"></div>' +
        '<div id="tournament-history-panel"></div>';
    // Controls
    setTimeout(function() {
        if (typeof Tournament !== 'undefined') {
            // Set up admin controls
            if (!window.tournament) {
                var TournamentClass = Tournament;
            } else {
                TournamentClass = window.tournament.constructor;
            }
            var tInstance = window.activeTournament || null;
            if (!tInstance && typeof Leaderboard !== 'undefined' && leaderboard) {
                var options = {
                    players: leaderboard.getSorted().slice(0, 8),
                    matchLength: 3,
                    bracketSize: 8,
                    admin: player
                };
                tInstance = new TournamentClass(options);
                window.activeTournament = tInstance;
            }
            tInstance.renderBracket('tournament-bracket-panel');
            tInstance.renderAdminControls('tournament-controls');
            tInstance.renderTournamentHistory('tournament-history-panel');
            window.tournament = tInstance;
        }
    }, 90);
}

// Tournament match simulation
function simulateTournamentMatch(match, callback) {
    // Simulate games for match (AI vs AI)
    var games = [];
    var winP1 = 0, winP2 = 0;
    var winRequired = match.options && match.options.winRequired ? match.options.winRequired : 2;
    var p1Id = match.p1.id, p2Id = match.p2.id;
    for (var i = 0; i < winRequired * 2 - 1; i++) {
        // Simple random AI winner for demo, replace with real game later
        var winnerId = Math.random() < 0.5 ? p1Id : p2Id;
        var replay = '';
        games.push({ winnerId: winnerId, replay: replay });
        if (winnerId === p1Id) winP1++; else winP2++;
        if (winP1 === winRequired || winP2 === winRequired) break;
    }
    var seriesWinner = winP1 > winP2 ? p1Id : p2Id;
    setTimeout(function() {
        if (callback) callback(seriesWinner, games);
    }, 150);
    return { games: games, winner: seriesWinner };
}

// Listen for admin simulation clicks for matches
if (typeof window !== 'undefined') {
    document.addEventListener('click', function(e) {
        var t = window.tournament || window.activeTournament;
        if (t) {
            // Click on match to simulate (admin only)
            if (e.target && e.target.classList && e.target.classList.contains('match')) {
                var matchDiv = e.target;
                var roundIdx = parseInt(matchDiv.parentElement.className.match(/round-(\d+)/)[1], 10) - 1;
                var matchIdx = Array.prototype.indexOf.call(matchDiv.parentElement.children, matchDiv);
                var match = t.rounds[roundIdx][matchIdx];
                if (match && match.status === 'scheduled' && match.p1 && match.p2 && !match.winner) {
                    simulateTournamentMatch(match, function(winner, games) {
                        t.advanceMatch(match.id, winner, games);
                        t.renderBracket('tournament-bracket-panel');
                        if (t.completed && t.getChampion()) {
                            showChampionEffect(t.getChampion().name);
                        }
                    });
                }
            }
        }
    });
}

function showChampionEffect(name) {
    var div = document.createElement('div');
    div.className = 'champion-celebration';
    div.innerHTML = '🏆 <span class="champion-anim-name">' + name + '</span> wins the Tournament! 🏆';
    Object.assign(div.style, {
        position: 'fixed',
        top: '30%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        background: 'rgba(40,19,100,0.9)',
        color: '#ffd700',
        fontSize: '2.5em',
        fontWeight: 'bold',
        padding: '24px 40px',
        boxShadow: '0 0 44px #000',
        borderRadius: '17px',
        zIndex: 10000,
        animation: 'champ-glow 1.4s infinite alternate'
    });
    document.body.appendChild(div);
    setTimeout(function() {
        document.body.removeChild(div);
    }, 3800);
}

function mainInit() {
    setupPlayer();
    leaderboard.render();
    setupTournamentSystem();
}

if (typeof window !== 'undefined') {
    window.onload = function() {
        mainInit();
        // ... rest of game initialization ...
    };
}
