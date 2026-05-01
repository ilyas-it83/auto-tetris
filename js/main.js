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
    // Theme panel
    if (window.TetrisTheme) {
        document.addEventListener('tetris-theme-change', e => {
            renderer.setBoardColor(e.detail.board);
            renderer.render();
        });
    }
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
            // ...
        } else if (game.gameOver) {
            stopGame();
        }
    }, 62);
    aiLoop = setInterval(() => {
        if (ai.enabled && !game.paused && !game.gameOver) {
            // ...
        }
    }, 31);
}
function stopGame() {
    ai.disable();
    clearInterval(gameLoop);
    clearInterval(aiLoop);
    gameLoop = null;
    aiLoop = null;
}
