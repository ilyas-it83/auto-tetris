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
    if (hist.length < 2) return;
    const w = canvas.width, h = canvas.height;
    const minR = Math.min.apply(null, hist.map(h => h.rating));
    const maxR = Math.max.apply(null, hist.map(h => h.rating));
    const padding = 12;
    ctx.strokeStyle = '#00ffa0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < hist.length; i++) {
        const x = padding + (w - 2 * padding) * (i / (hist.length - 1));
        const y = h - padding - (h - 2 * padding) * ((hist[i].rating - minR) / (maxR === minR ? 1 : maxR - minR));
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#aaa';
    ctx.font = '11px monospace';
    ctx.fillText('Rating', 2, 12);
    ctx.fillText(maxR, w - padding - 32, padding + 10);
    ctx.fillText(minR, w - padding - 32, h - padding);
}

// --- Leaderboard UI ---
function setupLeaderboardPanel() {
    if (typeof document === 'undefined' || !document) return;
    let board = document.getElementById('leaderboard-panel');
    if (!board) {
        board = document.createElement('div');
        board.id = 'leaderboard-panel';
        board.className = 'leaderboard-panel';
        document.body.appendChild(board);
    }
    updateLeaderboardUI();
}
function updateLeaderboardUI() {
    if (typeof document === 'undefined' || !document) return;
    const board = document.getElementById('leaderboard-panel');
    if (!board || !leaderboard) return;
    const top = leaderboard.getTop(10);
    let html = '<h3>Leaderboard (ELO)</h3><table class="leaderboard-table"><tr><th>Rank</th><th>Name</th><th>Rating</th><th>Games</th></tr>';
    for (let i=0; i<top.length; i++) {
        html += `<tr${(player && player.id === top[i].id) ? ' style="font-weight:bold;background:rgba(0,255,171,0.07)"' : ''}><td>${i + 1}</td><td>${top[i].name}</td><td>${top[i].rating}</td><td>${top[i].gamesPlayed}</td></tr>`;
    }
    html += '</table>';
    board.innerHTML = html;
}

// --- Matchmaking Flow Example ---
function findMatch() {
    if (!queue || !player) return;
    if (typeof document !== 'undefined') {
        let finding = document.getElementById('finding-match');
        if (!finding) {
            finding = document.createElement('div');
            finding.id = 'finding-match';
            finding.className = 'finding-match';
            document.body.appendChild(finding);
        }
        finding.innerHTML = `<b>Searching for match...</b> <span id="match-timer">0</span> sec`;
        let startTime = Date.now();
        let matchTimer = setInterval(function(){
            if (!finding) return clearInterval(matchTimer);
            let t = Math.round((Date.now()-startTime)/1000);
            document.getElementById('match-timer').textContent = t;
        }, 400);
    }
    queue.join(player, function(opponent) {
        if (typeof document !== 'undefined') {
            let finding = document.getElementById('finding-match');
            if (finding) finding.parentNode.removeChild(finding);
        }
        startMatch(player, opponent);
    }, function() {
        if (typeof document !== 'undefined') {
            let finding = document.getElementById('finding-match');
            if (finding) finding.innerHTML = '<b>No match found after 60s.</b>';
            setTimeout(function(){ if (finding) finding.parentNode.removeChild(finding); }, 2600);
        }
    });
}

function startMatch(p1, p2) {
    if (typeof document !== 'undefined') {
        let resultPanel = document.getElementById('match-result-panel');
        if (!resultPanel) {
            resultPanel = document.createElement('div');
            resultPanel.id = 'match-result-panel';
            document.body.appendChild(resultPanel);
        }
        resultPanel.innerHTML = `<b>${p1.name} vs ${p2.name}</b><br>Match in progress...`;
    }
    // Simulate a quick AI vs AI match (demo): each one gets random score (+luck to higher ELO)
    setTimeout(function () {
        var winChance = 1 / (1 + Math.pow(10, (p2.rating-p1.rating)/400));
        var rnd = Math.random();
        var p1Result = (rnd < winChance) ? 1 : 0; // no draw for demo
        var p2Result = 1-p1Result;
        p1.recordGame(p2.rating, p1Result);
        p2.recordGame(p1.rating, p2Result);
        leaderboard.addPlayer(p2);
        updateProfileUI();
        updateLeaderboardUI();
        if (typeof document !== 'undefined') {
            let resultPanel = document.getElementById('match-result-panel');
            if (resultPanel) {
                resultPanel.innerHTML = `<b>${p1.name} vs ${p2.name}</b><br>${p1Result ? p1.name + ' wins!' : p2.name + ' wins!'}<br>
                <span style='font-size:0.95em;'>${p1.name} ELO: ${p1.rating} &mdash; ${p2.name} ELO: ${p2.rating}</span><br><small>(ELO updated)</small>`;
                setTimeout(function(){ resultPanel.parentNode.removeChild(resultPanel); }, 3400);
            }
        }
    }, 1200);
}

// UI hook for profile and leaderboard
if (typeof window !== 'undefined') {
    window.setupPlayer = setupPlayer;
    window.updateProfileUI = updateProfileUI;
    window.setupProfilePanel = setupProfilePanel;
    window.setupLeaderboardPanel = setupLeaderboardPanel;
    window.updateLeaderboardUI = updateLeaderboardUI;
    window.findMatch = findMatch;
}
// Auto-initialize if browser
if (typeof window !== 'undefined') {
    setupPlayer();
    setupProfilePanel();
    setupLeaderboardPanel();
    updateLeaderboardUI();
}
