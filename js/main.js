// js/main.js
let game;
let ai;
let renderer;
let gameLoop;
let aiLoop;
let garbageTestInterval = null;

// ELO-related globals added
window.playerProfile = null;
window.profileUI = null;
window.leaderboardUI = null;
window.matchmakingUI = null;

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

    // ELO/Matchmaking/Profile/Leaderboard UI setup
    // Simulate a persistent profile using localStorage
    let pid = localStorage.getItem('tetrisPlayerID');
    if (!pid) {
        pid = 'player_' + (Math.random()*1e9|0);
        localStorage.setItem('tetrisPlayerID', pid);
    }
    let name = localStorage.getItem('tetrisPlayerName') || 'Guest';
    let savedProfile = localStorage.getItem('tetrisSavedProfile');
    if (savedProfile) {
        savedProfile = JSON.parse(savedProfile);
    }
    window.playerProfile = new PlayerProfile(pid, name);
    if (savedProfile) {
        window.playerProfile.rating = savedProfile.rating;
        window.playerProfile.gamesPlayed = savedProfile.gamesPlayed;
        window.playerProfile.ratingHistory = savedProfile.ratingHistory || [window.playerProfile.rating];
    }
    window.profileUI = new ProfileUI(window.playerProfile);
    window.leaderboardUI = new LeaderboardUI();
    window.matchmakingUI = new MatchmakingUI(window.playerProfile, window.MatchmakingQueue);

    // Render side panels
    const infoPanel = document.querySelector('.info-panel');
    window.profileUI.render(infoPanel);
    window.matchmakingUI.render(infoPanel);
    window.leaderboardUI.render(infoPanel);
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
    // Save profile permanently
    if (window.playerProfile) {
        localStorage.setItem('tetrisSavedProfile', JSON.stringify({
            rating: window.playerProfile.rating,
            gamesPlayed: window.playerProfile.gamesPlayed,
            ratingHistory: window.playerProfile.ratingHistory
        }));
    }
}

window.addEventListener('load', () => {
    // Ensure ELO modules loaded first
    if (!window.PlayerProfile) {
        // Load ELO via script
        let script1 = document.createElement('script');
        script1.src = 'js/elo.js';
        script1.onload = () => {
            let script2 = document.createElement('script');
            script2.src = 'js/profile.js';
            script2.onload = () => {
                let script3 = document.createElement('script');
                script3.src = 'js/leaderboard.js';
                script3.onload = () => {
                    let script4 = document.createElement('script');
                    script4.src = 'js/matchmaking.js';
                    script4.onload = init;
                };
                document.body.appendChild(script3);
            };
            document.body.appendChild(script2);
        };
        document.body.appendChild(script1);
    } else {
        init();
    }
});
