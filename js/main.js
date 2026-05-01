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
    }
    window.requestAnimationFrame(loop);
}

function renderPanels() {
    player.displayProfile && player.displayProfile();
    leaderboard.render && leaderboard.render();
}

// ---- ELO MATCH AFTER A GAME ---- //
function finishMatch(playerA, playerB, scoreA, scoreB) {
    let resultA, resultB;
    if (scoreA > scoreB) {
        resultA = 1; resultB = 0;
    } else if (scoreA < scoreB) {
        resultA = 0; resultB = 1;
    } else {
        resultA = 0.5; resultB = 0.5;
    }
    if (typeof Matchmaking !== 'undefined' && Matchmaking.updateElo) {
        Matchmaking.updateElo(playerA, playerB, resultA);
        Matchmaking.updateElo(playerB, playerA, resultB);
    }
    playerA.matchHistory.push({opponent: playerB.name, result: resultA, rating: playerA.rating});
    playerB.matchHistory.push({opponent: playerA.name, result: resultB, rating: playerB.rating});
    leaderboard && leaderboard.render();
    playerA.displayProfile && playerA.displayProfile();
    playerB.displayProfile && playerB.displayProfile();
}

// --- STARTUP --- //
if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', function() {
        setupPlayer();
        // Create basic panels for ELO and leaderboard
        renderPanels();
        // Insert leaderboard below info panel
        let infoPanel = document.querySelector('.info-panel');
        if (infoPanel && !document.getElementById('leaderboard-panel')) {
            let lb = document.getElementById('leaderboard-panel');
            if (!lb) {
                lb = document.createElement('div');
                lb.id = 'leaderboard-panel';
                lb.className = 'leaderboard-panel';
            }
            infoPanel.appendChild(lb);
        }
        // Insert player profile
        if (!document.getElementById('player-profile')) {
            let pf = document.createElement('div');
            pf.id = 'player-profile';
            pf.className = 'player-profile';
            document.body.insertBefore(pf, document.body.firstChild);
        }
        // Render on demand
        leaderRenderInt = setInterval(renderPanels, 1000);
    });
}
