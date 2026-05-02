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
    let top = this.getSorted().slice(0, 10);
    let html = '<h3>Leaderboard</h3>';
    html += '<table style="width:100%;color:#fff;background:rgba(0,0,0,0.2);border-radius:10px"><tr style="font-weight:bold;background:rgba(0,0,0,0.15)"><td>#</td><td>Name</td><td>ELO</td><td>Games</td></tr>';
    for (let i = 0; i < top.length; i++) {
        html += '<tr><td>' + (i+1) + '</td><td>' + top[i].name + '</td><td>' + top[i].rating + (top[i].isProvisional ? ' <span title="Provisional" style="color:#ffd700;font-size:0.95em">(P)</span>' : '') + '</td><td>' + (top[i].gamesPlayed||0) + '</td></tr>';
    }
    html += '</table>';
    board.innerHTML = html;
};

// --- NEW CODE: Connect matchmaking system ---
// Demo: simple local player pool, random AI matches
(function(){
    // Demo pool: simulate 20 bots
    function makeBot(i) {
        let p = new Player('bot_'+i, 'AI Bot '+i);
        p.rating = 1500 + Math.floor((Math.random()-0.5)*250);
        p.ratingHistory = [{rating:p.rating}];
        p.isProvisional = false;
        p.gamesPlayed = 20+Math.floor(Math.random()*60);
        return p;
    }
    if (!allPlayers || allPlayers.length<2) {
        allPlayers = [];
        for (let i=1; i<=20; ++i) allPlayers.push(makeBot(i));
    }
    // Local human demo
    if (!player) {
        const randId = 'user_' + Math.random().toString(36).slice(-6);
        player = new Player(randId, 'You');
        allPlayers.push(player);
    }
    if (!leaderboard) leaderboard = new Leaderboard();
    leaderboard.setPlayers(allPlayers);
    leaderboard.render();
    player.displayProfile();

    // MATCHMAKING: lets player search for a match when button pressed
    if (typeof document !== 'undefined') {
        let btn = document.createElement('button');
        btn.textContent = 'Find Match';
        btn.style = 'margin-top:18px;background:#3fa654;font-size:1.22em;';
        btn.id = 'find-match-btn';
        document.querySelector('.controls') && document.querySelector('.controls').appendChild(btn);
        let queueStatus = document.createElement('div');
        queueStatus.style = 'margin-top:6px;color:#fff;font-size:1em;';
        queueStatus.id = 'queue-status';
        document.querySelector('.controls') && document.querySelector('.controls').appendChild(queueStatus);
        btn.onclick = function() {
            btn.disabled = true;
            queueStatus.textContent = 'Searching for opponent...';
            Matchmaking.enqueue(player, function(opponent){
                if (!opponent) {
                    queueStatus.textContent = 'No match found. Try again.';
                    btn.disabled = false;
                    return;
                }
                queueStatus.textContent = 'Matched vs '+opponent.name+' (ELO: '+opponent.rating+')';
                setTimeout(function(){
                    startMatch(player, opponent, {
                        // Callback: onMatchEnd(winner, loser, draw)
                        onMatchEnd: function(winner, loser, draw) {
                            let resultA, resultB;
                            if (draw) resultA = resultB = 0.5;
                            else if (winner===player) { resultA=1; resultB=0; }
                            else { resultA=0; resultB=1; }
                            Matchmaking.updateRatings(player, opponent, resultA);
                            player.displayProfile();
                            leaderboard.render();
                            btn.disabled = false;
                            queueStatus.textContent = winner ? ('Winner: '+winner.name + '  |  +' + (winner===player? (player.rating-player.ratingHistory[player.ratingHistory.length-2].rating): (opponent.rating-opponent.ratingHistory[opponent.ratingHistory.length-2].rating))+ ' ELO') : 'Draw!';
                        }
                    });
                }, 700);
            });
        };
    }
    // Simple match simulation (AI vs AI for demo; replace with real battle logic)
    function startMatch(a, b, opts) {
        // For now, randomly decide winner based on ELO
        let pA = a.rating;
        let pB = b.rating;
        let expectedA = Matchmaking.expectedScore(pA, pB);
        let winProb = expectedA * 0.8 + 0.1; // fudge, reduce upsets
        let r = Math.random();
        let isDraw = Math.abs(a.rating - b.rating)<40 && Math.random()<0.13;
        let winner = null, loser = null;
        if (isDraw) {
            winner = null;
            loser = null;
        } else if (r <= winProb) {
            winner = a;
            loser = b;
        } else {
            winner = b;
            loser = a;
        }
        setTimeout(function(){
            if (opts && typeof opts.onMatchEnd==="function") opts.onMatchEnd(winner, loser, isDraw);
        }, 1100);
    }
})();
