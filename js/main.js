let game;
let ai;
let renderer;
let gameLoop;
let aiLoop;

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

    startBtn.addEventListener('click', function() {
        if (!gameLoop) {
            startGame();
            startBtn.textContent = 'Stop AI';
        } else {
            stopGame();
            startBtn.textContent = 'Start AI';
        }
    });

    pauseBtn.addEventListener('click', function() {
        if (gameLoop) {
            game.paused = !game.paused;
            pauseBtn.textContent = game.paused ? 'Resume' : 'Pause';
        }
    });

    resetBtn.addEventListener('click', function() {
        stopGame();
        game.reset();
        renderer.render();
        renderer.updateStats();
        document.getElementById('start-btn').textContent = 'Start AI';
        pauseBtn.textContent = 'Pause';
    });
}

function startGame() {
    ai.enable();
    game.paused = false;

    gameLoop = setInterval(function() {
        if (!game.paused && !game.gameOver) {
            renderer.render();
            renderer.updateStats();

            // Reduce garbage animation lines gradually (simulate rising effect)
            if (game.garbageAnimation.active) {
                game.garbageAnimation.remaining--;
                if (game.garbageAnimation.remaining <= 0) {
                    game.garbageAnimation.active = false;
                    game.garbageAnimation.remaining = 0;
                }
            }
        }
        if (game.gameOver) {
            stopGame();
            alert('Game Over! Final Score: ' + game.score);
            document.getElementById('start-btn').textContent = 'Start AI';
        }
    }, 1000 / 60);

    aiLoop = setInterval(function() {
        if (!game.paused && !game.gameOver) {
            ai.makeMove();
            // After move, try to handle garbage sending: call sendGarbage()
            if (game.garbagePendingSend > 0) {
                // For solo mode, simulate instant send is no-op. In competitive mode, sendGarbage would call opponent.receiveGarbage()
                game.garbagePendingSend = 0;
            }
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
