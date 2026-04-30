let game;
let ai;
let renderer;
let gameLoop;
let aiLoop;
let debugMode = false;

function init() {
    const gameCanvas = document.getElementById('game-canvas');
    const nextCanvas = document.getElementById('next-canvas');
    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(gameCanvas, nextCanvas, game, ai);
    setupControls();
    renderer.render();
    renderer.updateStats();
    setupDebugToggle();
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

function setupDebugToggle() {
    // Toggle debug mode with keyboard D
    window.addEventListener('keydown', (e) => {
        if (e.key.toLowerCase() === 'd') {
            debugMode = !debugMode;
            ai.setDebug(debugMode);
            renderer.render();
        }
        // Quick bumpiness weight tune: [ and ]
        if (e.key === '[') {
            ai.setBumpinessWeight(Math.max(-2, ai.bumpinessWeight - 0.05));
            renderer.render();
        }
        if (e.key === ']') {
            ai.setBumpinessWeight(Math.min(0, ai.bumpinessWeight + 0.05));
            renderer.render();
        }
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
