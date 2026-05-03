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
    let html = '<h3>Leaderboard</h3><table style="width:100%;margin:auto"><tr><th>Rank</th><th>Name</th><th>ELO</th>';
    html += '</tr>';
    sorted.forEach(function(p, i) {
        html += '<tr>'+
            '<td>'+(i+1)+'</td>'+
            '<td>'+p.name+'</td>'+
            '<td>'+p.rating+(p.isProvisional?' <span style="color:#ffd700;font-size:0.9em" title="Provisional">(P)</span>':'')+'</td>'+
            '</tr>';
    });
    html += '</table>';
    board.innerHTML = html;
};

// --- End Player & Leaderboard code ---

// Simulated online matchmaking for demo purposes
function startMatchmaking(player) {
    if (!queue) queue = new Matchmaking.MatchQueue();
    queue.joinQueue(player, function(opponent) {
        // Matched with opponent, simulate a game
        let result = Math.random()<0.5 ? 1 : 0; // Random win/loss
        player.updateRating(opponent.rating, result);
        opponent.updateRating(player.rating, 1-result);
        player.addMatch({opponent: opponent.name, result: result, newRating: player.rating});
        opponent.addMatch({opponent: player.name, result: 1-result, newRating: opponent.rating});
        leaderboard.setPlayers(allPlayers);
        leaderboard.render();
        player.displayProfile();
    });
}

if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', function() {
        // Initialize demo players
        allPlayers = [
            new Player('1','Alice'),
            new Player('2','Bob'),
            new Player('3','Carol'),
            new Player('4','Dave'),
            new Player('5','Eve')
        ];
        player = allPlayers[0]; // Alice as current
        leaderboard = new Leaderboard();
        leaderboard.setPlayers(allPlayers);
        leaderboard.render();
        player.displayProfile();
        // Demo: match button
        let matchBtn = document.createElement('button');
        matchBtn.innerText = 'Find Match';
        matchBtn.style.margin = '15px';
        matchBtn.onclick = function() {
            startMatchmaking(player);
        };
        document.body.appendChild(matchBtn);
    });
}
