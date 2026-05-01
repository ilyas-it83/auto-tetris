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
    let history = '';
    if (player && player.ratingHistory && player.ratingHistory.length > 1) {
        history = '<canvas id="rating-history-graph" width="240" height="70"></canvas>';
    }
    panel.innerHTML = `
        <div><b>Name:</b> <span id="profile-name">${player ? player.name : ''}</span></div>
        <div><b>Rating:</b> <span id="profile-rating">${player ? player.rating : ''}</span> ${player && player.isProvisional ? '<span style="font-size:0.85em;color:#ff0">(Provisional)</span>' : ''}</div>
        <div><b>Games Played:</b> <span id="profile-played">${player ? player.gamesPlayed : ''}</span></div>
        ${history}
    `;
    if (history) drawRatingHistoryGraph();
}
function drawRatingHistoryGraph() {
    if (typeof document === 'undefined' || !document) return;
    const canvas = document.getElementById('rating-history-graph');
    if (!canvas || !player || !player.ratingHistory) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const hist = player.ratingHistory;
    let min = Math.min(...hist.map(h=>h.rating)), max = Math.max(...hist.map(h=>h.rating)),
        margin = 10, h = canvas.height, w = canvas.width;
    let scaleY = (max - min) > 0 ? (h-2*margin)/(max-min) : 1;
    let scaleX = (w-2*margin)/Math.max(1,hist.length-1);
    ctx.strokeStyle = '#00ffa0'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i=0;i<hist.length;i++) {
        let x = margin + i*scaleX;
        let y = h-margin - ((hist[i].rating-min)*scaleY);
        if (i==0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.stroke();
    ctx.fillStyle = '#ffd700'; ctx.fillText('ELO', 6, 14);
    ctx.font = 'bold 12px Arial';
    ctx.fillStyle = '#fff'; ctx.fillText('Games', w-44, h-6);
    ctx.fillStyle = '#aaa'; ctx.font = '10px Arial';
    ctx.fillText('Min '+min, 6, h-2);
    ctx.fillText('Max '+max, w-60, 14);
}
// Matchmaking UI control:
function setupMatchmakingPanel() {
    if (typeof document === 'undefined') return;
    let panel = document.getElementById('matchmaking-panel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'matchmaking-panel';
        panel.className = 'matchmaking-panel';
        document.body.appendChild(panel);
    }
    panel.innerHTML = `<button id="match-btn">Find Match</button><span id="match-status"></span>`;
    const btn = document.getElementById('match-btn');
    btn.onclick = function() {
        matchMake();
    }
}
function matchMake() {
    if (!queue) return;
    queue.enqueue(player);
    displayMatchStatus('Searching for opponent...');
    let timeWaited = 0;
    let searchInterval = setInterval(function() {
        queue.matchTick();
        // Try to match
        let match = null;
        for (let m of queue.activeMatches) {
            if ((m.p1 === player || m.p2 === player) && !m.startedNotified) {
                match = m;
                m.startedNotified = true;
                break;
            }
        }
        if (match) {
            clearInterval(searchInterval);
            let opponent = (match.p1 === player) ? match.p2 : match.p1;
            displayMatchStatus('Matched vs ' + opponent.name + ' (' + opponent.rating + ')! Game starting...');
            // Simulate result (AI vs AI)
            setTimeout(function() {
                let winner = Math.random() < 0.5 ? player : opponent; // Pure random, replace with proper Tetris battle
                queue.endMatch(match, winner.id);
                displayMatchStatus('Match ended. ' + (winner === player ? 'You win!' : 'You lose.') + ' Rating updated.');
                leaderboard.render();
                updateProfileUI();
            }, 3000);
        }
        timeWaited += 500;
        if (!match && timeWaited >= 60000) {
            clearInterval(searchInterval);
            queue.dequeue(player);
            displayMatchStatus('No opponent found after 60s. Try again later.');
        }
    }, 500);
}
function displayMatchStatus(msg) {
    if (typeof document !== 'undefined') {
        let status = document.getElementById('match-status');
        if (status) status.innerHTML = msg;
    }
}
// App initialization
function mainInit() {
    setupPlayer();
    setupProfilePanel();
    setupMatchmakingPanel();
    leaderboard.render();
}
if (typeof window !== 'undefined') {
    window.onload = function() {
        mainInit();
    };
    window.Player = Player;
}
