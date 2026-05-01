let game;
let ai;
let renderer;
let gameLoop;
let aiLoop;
let manualGravityLoop;

function init() {
    const gameCanvas = document.getElementById('game-canvas');
    const nextCanvas = document.getElementById('next-canvas');
    
    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(gameCanvas, nextCanvas, game);
    
    setupControls();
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

    document.addEventListener('keydown', (e) => {
        if (game.gameOver || game.paused) return;
        if (e.code === 'Space') {
            e.preventDefault();
            if (!ai.enabled) {
                game.hardDrop();
                renderer.render();
                renderer.updateStats();
            }
        } else if (e.code === 'ArrowDown') {
            e.preventDefault();
            if (!ai.enabled) {
                game.softDropping = true;
                game.softDrop();
                renderer.render();
                renderer.updateStats();
            }
        }
    });

    document.addEventListener('keyup', (e) => {
        if (e.code === 'ArrowDown') {
            game.softDropping = false;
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

function startManualGame() {
    game.paused = false;

    const gravityInterval = () => Math.max(100, 1000 - (game.level - 1) * 90);

    const tick = () => {
        if (!game.paused && !game.gameOver) {
            if (game.softDropping) {
                game.softDrop();
            } else {
                game.update();
            }
            renderer.render();
            renderer.updateStats();
        }
        if (game.gameOver) {
            stopManualGame();
            alert(`Game Over! Final Score: ${game.score}`);
            document.getElementById('start-btn').textContent = 'Start AI';
        } else {
            manualGravityLoop = setTimeout(tick, gravityInterval());
        }
    };

    if (!game.currentPiece) game.spawnPiece();
    manualGravityLoop = setTimeout(tick, gravityInterval());
}

function stopManualGame() {
    if (manualGravityLoop) {
        clearTimeout(manualGravityLoop);
        manualGravityLoop = null;
    }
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
    stopManualGame();
    ai.disable();
    game.paused = true;
    game.softDropping = false;
}

window.addEventListener('load', init);
