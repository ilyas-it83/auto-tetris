let game;
let ai;
let renderer;
let gameLoop;
let aiLoop;
let garbageTestInterval = null;
let tournament;
let tournamentUI;

function init() {
    const gameCanvas = document.getElementById('game-canvas');
    const nextCanvas = document.getElementById('next-canvas');
    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(gameCanvas, nextCanvas, game);
    setupControls();
    renderer.render();
    renderer.updateStats();
    // Demonstration: periodically send incoming garbage (single-player, for testing visual queue)
    if (garbageTestInterval) clearInterval(garbageTestInterval);
    garbageTestInterval = setInterval(() => {
        if (!game.paused && !game.gameOver) {
            game.garbageQueue += Math.floor(Math.random() * 2);
        }
    }, 3000);

    // Tournament setup (sample players)
    let players = [];
    for (let i = 0; i < 8; i++) {
        players.push({
            id: 'p' + (i + 1),
            name: 'AI-' + (i + 1),
            elo: 1200 + i * 50 // sample ELOs
        });
    }
    tournament = new Tournament(players, { matchMode: 'best-of-3' });
    tournament.setAdminMode(true);
    tournamentUI = new TournamentUI(tournament, 'tournament-panel');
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
            alert(`Game Over! Final Score: ${game.score}`);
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

window.addEventListener('load', init);
