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
            game.tick();
            renderer.render();
            renderer.updateStats();
            // Combo milestone sound/effect
            if (game.comboMilestone) {
                playComboSound();
                game.comboMilestone = false;
            }
            if (game.comboEffectTimer > 0) {
                game.comboEffectTimer--;
            } else {
                game.comboEffectType = '';
            }
        }
    }, 40);
    aiLoop = setInterval(() => {
        if (!game.paused && !game.gameOver) {
            if (ai.enabled) {
                const move = ai.findBestMove();
                if (move) {
                    ai.executeMove(move);
                }
            }
        }
    }, 12);
}

function stopGame() {
    if (gameLoop) clearInterval(gameLoop);
    if (aiLoop) clearInterval(aiLoop);
    gameLoop = null;
    aiLoop = null;
    ai.disable();
}

function playComboSound() {
    const snd = document.getElementById('combo-sound');
    if (snd) {
        snd.pause();
        snd.currentTime = 0;
        snd.play();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    init();
});
