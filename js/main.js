let game;
let ai;
let renderer;
let gameLoop;
let aiLoop;

function init() {
    const gameCanvas = document.getElementById('game-canvas');
    const nextCanvas = document.getElementById('next-canvas');
    const difficultySelect = document.getElementById('difficulty-select');

    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(gameCanvas, nextCanvas, game);

    setupControls();
    setupDifficulty(difficultySelect);
    renderer.render();
    renderer.updateStats();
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
    });
}

function setupDifficulty(difficultySelect) {
    difficultySelect.addEventListener('change', (event) => {
        ai.setDifficulty(event.target.value);
        if (aiLoop) {
            clearInterval(aiLoop);
            aiLoop = setInterval(() => {
                if (!game.paused && !game.gameOver) {
                    ai.makeMove();
                }
            }, ai.speed);
        }
    });
    // Set initial difficulty
    ai.setDifficulty(difficultySelect.value);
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
    }, ai.speed);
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
