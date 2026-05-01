let game;
let ai;
let renderer;
let gameLoop;
let aiLoop;
let garbageTestInterval = null;
// Matchmaking + ELO state
let player = null; // local player
let allPlayers = [];
let queue = null;
let leaderboard = null;

function setupPlayer() {
    // For demo, random name/id
    let name = localStorage.getItem('playerName');
    if (!name) {
        name = 'Player' + Math.floor(Math.random() * 10000);
        localStorage.setItem('playerName', name);
    }
    let id = localStorage.getItem('playerId');
    if (!id) {
        id = 'id' + Date.now() + Math.floor(Math.random() * 100000);
        localStorage.setItem('playerId', id);
    }
    player = new Player(id, name);
    allPlayers = [player]; // Demo only: single local player
    leaderboard = new Leaderboard();
    leaderboard.setPlayers(allPlayers);
}

function setupProfilePanel() {
    let profile = document.getElementById('profile-panel');
    if (!profile) {
        profile = document.createElement('div');
        profile.id = 'profile-panel';
        profile.className = 'profile-panel';
        document.body.appendChild(profile);
    }
    updateProfileUI();
}

function updateProfileUI() {
    const panel = document.getElementById('profile-panel');
    if (!panel) return;
    let history = '';
    if (player.ratingHistory.length > 1) {
        history = '<canvas id="rating-history-graph" width="240" height="70"></canvas>';
    }
    panel.innerHTML = `
        <div><b>Name:</b> <span id="profile-name">${player.name}</span></div>
        <div><b>Rating:</b> <span id="profile-rating">${player.rating}</span> ${player.isProvisional ? '<span style="font-size:0.85em;color:#ff0">(Provisional)</span>' : ''}</div>
        <div><b>Games Played:</b> <span id="profile-played">${player.gamesPlayed}</span></div>
        ${history}
    `;
    if (history) drawRatingHistoryGraph();
}

function drawRatingHistoryGraph() {
    const canvas = document.getElementById('rating-history-graph');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const hist = player.ratingHistory;
    if (hist.length < 2) return;
    const w = canvas.width, h = canvas.height;
    const minR = Math.min(...hist.map(h => h.rating));
    const maxR = Math.max(...hist.map(h => h.rating));
    const padding = 12;
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < hist.length; i++) {
        let x = padding + i * (w - 2*padding) / (hist.length-1);
        let y;
        if (maxR === minR) y = h/2;
        else y = h - padding - (hist[i].rating - minR) * (h - 2*padding) / (maxR - minR);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Draw points
    ctx.fillStyle = '#ffd700';
    for (let i = 0; i < hist.length; i++) {
        let x = padding + i * (w - 2*padding) / (hist.length-1);
        let y;
        if (maxR === minR) y = h/2;
        else y = h - padding - (hist[i].rating - minR) * (h - 2*padding) / (maxR - minR);
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI*2);
        ctx.fill();
    }
    // Y-axis labels
    ctx.font = '11px Arial';
    ctx.fillStyle = '#fff';
    ctx.fillText(maxR, 2, 13);
    ctx.fillText(minR, 2, h - 3);
}

function updateLeaderboardUI() {
    let lb = document.getElementById('leaderboard-panel');
    if (!lb) {
        lb = document.createElement('div');
        lb.id = 'leaderboard-panel';
        lb.className = 'profile-panel';
        document.body.appendChild(lb);
    }
    let rows = leaderboard.top(10).map((p, i) => `<tr><td>${i+1}</td><td>${p.name}</td><td>${p.rating}</td></tr>`).join('');
    lb.innerHTML = `
    <h3 style="margin-bottom:10px">Leaderboard (ELO)</h3>
    <table style="width:100%;font-size:1em;color:#fff;text-shadow:1px 1px 2px #222">
    <tr><th>#</th><th>Name</th><th>Rating</th></tr>
    ${rows}
    </table>
    `;
}

function init() {
    const gameCanvas = document.getElementById('game-canvas');
    const nextCanvas = document.getElementById('next-canvas');
    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(gameCanvas, nextCanvas, game);
    setupControls();
    setupPlayer();
    setupProfilePanel();
    renderer.render();
    renderer.updateStats();
    // Demonstration: periodically send incoming garbage (single-player, for testing visual queue)
    if (garbageTestInterval) clearInterval(garbageTestInterval);
    garbageTestInterval = setInterval(() => {
        if (!game.paused && !game.gameOver) {
            // For garbage queue, send 1 or 2 lines every 3 seconds
            game.garbageQueue += Math.floor(Math.random() * 2);
        }
    }, 3000);
    // Matchmaking
    queue = new MatchmakingQueue();
    setInterval(() => {
        queue.tick();
        let match = queue.popMatch();
        if (match) {
            // For online: trigger match start
            startMatch(match[0], match[1]);
        }
    }, 1000);
    updateLeaderboardUI();
}

function setupControls() {
    const startBtn = document.getElementById('start-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const resetBtn = document.getElementById('reset-btn');
    startBtn.addEventListener('click', () => {
        if (!gameLoop) {
            startGame();
            startBtn.textContent = 'Stop AI';
        } else {
            stopGame();
            startBtn.textContent = 'Start AI';
        }
    });
    pauseBtn.addEventListener('click', () => {
        if (gameLoop) {
            game.paused = !game.paused;
            pauseBtn.textContent = game.paused ? 'Resume' : 'Pause';
        }
    });
    resetBtn.addEventListener('click', () => {
        stopGame();
        game.reset();
        renderer.render();
        renderer.updateStats();
        document.getElementById('start-btn').textContent = 'Start AI';
        pauseBtn.textContent = 'Pause';
        if (garbageTestInterval) clearInterval(garbageTestInterval);
    });
}

function startGame() {
    ai.enable();
    game.paused = false;
    gameLoop = setInterval(() => {
        if (!game.paused && !game.gameOver) {
            game.update();
            renderer.render();
            renderer.updateStats();
        }
    }, Math.max(60, 500 - game.level * 30));
    aiLoop = setInterval(() => {
        if (ai.enabled && !game.paused && !game.gameOver) {
            let move = ai.findBestMove();
            if (move) {
                ai.makeMove(move);
            }
        }
    }, 25);
}

function stopGame() {
    ai.disable();
    if (gameLoop) clearInterval(gameLoop);
    if (aiLoop) clearInterval(aiLoop);
    gameLoop = null;
    aiLoop = null;
}

function startMatch(p1, p2) {
    // For this demo, simulate a game and update ELO for both
    // In real, launch 2 Tetris boards and pit them
    let result = simulateMatch(p1, p2);
    let r1 = Elo.newRating(p1, p2, result[0]);
    let r2 = Elo.newRating(p2, p1, result[1]);
    p1.updateRating(r1);
    p2.updateRating(r2);
    updateProfileUI();
    updateLeaderboardUI();
}
// Simulate match result: return [score1, score2], 1=win 0=lose 0.5=draw
function simulateMatch(p1, p2) {
    // For pure demo, winner is random but ELO-biased
    const delta = p1.rating - p2.rating;
    let exp1 = Elo.expected(p1.rating, p2.rating);
    let winProb1 = exp1;
    let rand = Math.random();
    if (rand < winProb1 - 0.01) return [1,0];
    if (rand > winProb1 + 0.01) return [0,1];
    return [0.5,0.5]; // draw
}

// Add join/leave matchmaking demo buttons
document.addEventListener('DOMContentLoaded', () => {
    init();
    // Demo: allow local player to join matchmaking queue
    let joinBtn = document.createElement('button');
    joinBtn.textContent = 'Enter Matchmaking';
    joinBtn.style = 'margin:12px 4px 0 4px;';
    joinBtn.id = 'join-matchmaking-btn';
    document.body.appendChild(joinBtn);
    joinBtn.onclick = () => {
        if (queue.waitingPlayers.includes(player)) {
            queue.leave(player);
            joinBtn.textContent = 'Enter Matchmaking';
        } else {
            queue.join(player);
            joinBtn.textContent = 'Leave Matchmaking';
        }
    };
    // Show leaderboard always
    updateLeaderboardUI();
});
