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
            renderer.render();
            renderer.updateStats();
        }
        if (game.gameOver) {
            stopGame();
            handleGameOver();
            document.getElementById('start-btn').textContent = 'Start AI';
        }
    }, 1000 / 60);
    aiLoop = setInterval(() => {
        if (!game.paused && !game.gameOver) {
            ai.makeMove();
        }
    }, 500);
}

function stopGame() {
    if (gameLoop) {
        clearInterval(gameLoop);
        gameLoop = null;
    }
    if (aiLoop) {
        clearInterval(aiLoop);
        aiLoop = null;
    }
    ai.disable();
    game.paused = true;
}

function handleGameOver() {
    // Demo: simulate match against random rating
    let opponentELO = 1500 + Math.floor(Math.random() * 400 - 200); // [1300..1700]
    let result = Math.random() > 0.5 ? 1 : 0; // win/loss, since it's AI self-play
    // For user: win if score > threshold?
    player.updateRating(opponentELO, result);
    updateProfileUI();
    updateLeaderboardUI();
    alert(`Game Over! Final Score: ${game.score}\nELO: ${player.rating}${player.provisional ? ' (provisional)' : ''}`);
}

function setupProfilePanel() {
    let panel = document.getElementById('profile-panel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'profile-panel';
        panel.className = 'profile-panel';
        panel.innerHTML = `
            <h3>Your Profile</h3>
            <div id="profile-name">Name: </div>
            <div id="profile-elo">ELO: </div>
            <div id="profile-provisional">Provisional: </div>
            <canvas id="rating-history-canvas" width="220" height="100"></canvas>
        `;
        document.querySelector('.container').appendChild(panel);
    }
    updateProfileUI();
}

function updateProfileUI() {
    if (!player) return;
    document.getElementById('profile-name').textContent = 'Name: ' + player.name;
    document.getElementById('profile-elo').textContent = 'ELO: ' + player.rating;
    document.getElementById('profile-provisional').textContent = 'Provisional: ' + (player.provisional ? 'Yes' : 'No');
    let canvas = document.getElementById('rating-history-canvas');
    drawRatingGraph(canvas, player.getRatingHistory());
}

function updateLeaderboardUI() {
    let panel = document.getElementById('leaderboard-panel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'leaderboard-panel';
        panel.className = 'leaderboard-panel';
        panel.innerHTML = `
            <h3>Leaderboard</h3>
            <table id="leaderboard-table">
                <thead><tr><th>Rank</th><th>Name</th><th>ELO</th></tr></thead>
                <tbody></tbody>
            </table>
        `;
        document.querySelector('.container').appendChild(panel);
    }
    let tbody = panel.querySelector('tbody');
    tbody.innerHTML = '';
    let topPlayers = leaderboard.getTop(10);
    topPlayers.forEach((p, idx) => {
        let tr = document.createElement('tr');
        tr.innerHTML = `<td>${idx + 1}</td><td>${p.name}</td><td>${p.rating}</td>`;
        tbody.appendChild(tr);
    });
}

// Demo: simulate online matchmaking button
function setupMatchmakingDemo() {
    let btn = document.getElementById('match-btn');
    if (!btn) {
        btn = document.createElement('button');
        btn.id = 'match-btn';
        btn.textContent = 'Join Matchmaking';
        document.querySelector('.container').appendChild(btn);
    }
    btn.onclick = () => {
        queue.join(player);
        btn.disabled = true;
        btn.textContent = 'Searching...';
        setTimeout(() => {
            btn.disabled = false;
            btn.textContent = 'Join Matchmaking';
        }, 61000);
    };
}

function startMatch(pA, pB) {
    // For demo, just alert and update ratings
    let winPlayer = Math.random() > 0.5 ? pA : pB;
    let losePlayer = winPlayer === pA ? pB : pA;
    winPlayer.updateRating(losePlayer.rating, 1);
    losePlayer.updateRating(winPlayer.rating, 0);
    updateLeaderboardUI();
    if (winPlayer.id === player.id || losePlayer.id === player.id) {
        updateProfileUI();
    }
    alert(`Match Result: ${winPlayer.name} wins!`);
}

window.addEventListener('load', () => {
    init();
    setupMatchmakingDemo();
});
