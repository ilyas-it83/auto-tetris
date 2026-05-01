// ── Single game state ────────────────────────────────────────────────────────
let game, ai, renderer;
let gameLoop, aiLoop;
let gravityInterval;
let lockBarAnim;

// ── Battle state ──────────────────────────────────────────────────────────────
let battleGames = [], battleAIs = [], battleRenderers = [];
let battleLoops = [], battleAILoops = [], battleGravityLoops = [];
let battleActive = false;

// ── Helpers ───────────────────────────────────────────────────────────────────
function gravityMs(level) {
    return Math.max(50, 1000 - (level - 1) * 90);
}

function getHighScore() {
    return parseInt(localStorage.getItem('tetris-high') || '0', 10);
}

function saveHighScore(score) {
    if (score > getHighScore()) localStorage.setItem('tetris-high', score);
}

// ── Leaderboard ───────────────────────────────────────────────────────────────
function getLeaderboard() {
    try { return JSON.parse(localStorage.getItem('tetris-lb') || '[]'); } catch { return []; }
}

function saveLeaderboard(lb) {
    localStorage.setItem('tetris-lb', JSON.stringify(lb));
}

function maybeAddToLeaderboard(score, lines) {
    const lb = getLeaderboard();
    const isTop10 = lb.length < 10 || score > lb[lb.length - 1].score;
    if (!isTop10) return;
    const name = prompt(`🏆 New high score! Enter your name:`, 'Player') || 'Anon';
    lb.push({ name: name.slice(0, 12), score, lines, date: new Date().toLocaleDateString() });
    lb.sort((a, b) => b.score - a.score);
    saveLeaderboard(lb.slice(0, 10));
    renderLeaderboard();
}

function renderLeaderboard() {
    const ol = document.getElementById('leaderboard-list');
    if (!ol) return;
    const lb = getLeaderboard();
    ol.innerHTML = lb.length
        ? lb.map(e => `<li>${e.name} — ${e.score.toLocaleString()}</li>`).join('')
        : '<li style="opacity:.6">No scores yet</li>';
}

// ── Lock-bar animation ────────────────────────────────────────────────────────
function startLockBar() {
    const bar = document.getElementById('lock-bar');
    if (!bar) return;
    const start = Date.now();
    const dur = game.lockDelayMs;
    cancelAnimationFrame(lockBarAnim);
    function tick() {
        const pct = Math.min(100, ((Date.now() - start) / dur) * 100);
        bar.style.width = pct + '%';
        if (pct < 100) lockBarAnim = requestAnimationFrame(tick);
    }
    tick();
}

function clearLockBar() {
    const bar = document.getElementById('lock-bar');
    if (bar) bar.style.width = '0%';
    cancelAnimationFrame(lockBarAnim);
}

// ── Game loop ─────────────────────────────────────────────────────────────────
function startGame() {
    if (!game.startTime) game.startTime = Date.now();
    ai.setDifficulty(document.getElementById('difficulty-select').value);
    ai.enable();
    game.paused = false;

    clearGravityLoop();

    gravityInterval = setInterval(() => {
        if (game.paused || game.gameOver) return;
        if (game.isGrounded()) {
            if (!game._lockPending) {
                game._lockPending = true;
                game._lockStart = Date.now();
                startLockBar();
                game._lockTimeout = setTimeout(() => {
                    game._lockPending = false;
                    clearLockBar();
                    if (!game.paused && !game.gameOver) game.lock();
                }, game.lockDelayMs);
            }
        } else {
            if (game._lockPending) {
                clearTimeout(game._lockTimeout);
                game._lockPending = false;
                clearLockBar();
            }
            game.move(0, 1);
        }
        // Respawn if no currentPiece
        if (!game.currentPiece && !game.gameOver) game.spawnPiece();
    }, gravityMs(game.level));

    gameLoop = setInterval(() => {
        if (!game.paused && !game.gameOver) {
            // Adjust gravity to current level
            const needed = gravityMs(game.level);
            if (Math.abs(gravityInterval._delay - needed) > 10) restartGravity();
            renderer.render();
            renderer.updateStats();
            document.getElementById('high-score').textContent =
                'Best: ' + Math.max(game.score, getHighScore()).toLocaleString();
        }
        if (game.gameOver) handleGameOver();
    }, 1000 / 60);

    aiLoop = setInterval(() => {
        if (!game.paused && !game.gameOver) ai.makeMove();
    }, getAIInterval());
}

function getAIInterval() {
    const d = (document.getElementById('difficulty-select') || {}).value || 'intermediate';
    return d === 'expert' ? 150 : d === 'beginner' ? 700 : 350;
}

function restartGravity() {
    clearInterval(gravityInterval);
    gravityInterval = setInterval(() => {}, gravityMs(game.level)); // placeholder refresh
}

function clearGravityLoop() {
    clearInterval(gravityInterval);
    gravityInterval = null;
    if (game._lockTimeout) { clearTimeout(game._lockTimeout); game._lockTimeout = null; }
    game._lockPending = false;
    clearLockBar();
}

function stopGame() {
    clearInterval(gameLoop); gameLoop = null;
    clearInterval(aiLoop); aiLoop = null;
    clearGravityLoop();
    ai.disable();
    game.paused = true;
}

function handleGameOver() {
    stopGame();
    saveHighScore(game.score);
    maybeAddToLeaderboard(game.score, game.lines);
    document.getElementById('start-btn').textContent = '▶ Start AI';
    const overlay = document.getElementById('game-over-overlay');
    if (overlay) {
        overlay.textContent = `Game Over!\nScore: ${game.score.toLocaleString()}`;
        overlay.classList.remove('hidden');
    }
    renderer.render();
}

// ── Controls setup ────────────────────────────────────────────────────────────
function setupControls() {
    document.getElementById('start-btn').addEventListener('click', () => {
        if (!gameLoop) {
            document.getElementById('game-over-overlay')?.classList.add('hidden');
            if (game.gameOver) { game.reset(); renderer.render(); renderer.updateStats(); }
            startGame();
            document.getElementById('start-btn').textContent = '⏹ Stop AI';
        } else {
            stopGame();
            document.getElementById('start-btn').textContent = '▶ Start AI';
        }
    });

    document.getElementById('pause-btn').addEventListener('click', () => {
        if (!gameLoop) return;
        game.paused = !game.paused;
        document.getElementById('pause-btn').textContent = game.paused ? '▶ Resume' : '⏸ Pause';
    });

    document.getElementById('reset-btn').addEventListener('click', () => {
        stopGame();
        game.reset();
        renderer.render();
        renderer.updateStats();
        document.getElementById('start-btn').textContent = '▶ Start AI';
        document.getElementById('pause-btn').textContent = '⏸ Pause';
        document.getElementById('game-over-overlay')?.classList.add('hidden');
        document.getElementById('high-score').textContent = 'Best: ' + getHighScore().toLocaleString();
    });

    // Keyboard controls
    document.addEventListener('keydown', e => {
        if (!gameLoop || game.paused || game.gameOver) return;
        switch (e.code) {
            case 'ArrowLeft':  game.move(-1, 0); e.preventDefault(); break;
            case 'ArrowRight': game.move(1, 0);  e.preventDefault(); break;
            case 'ArrowDown':  game.softDrop();   e.preventDefault(); break;
            case 'ArrowUp':    game.rotate();     e.preventDefault(); break;
            case 'Space':      game.hardDrop();   e.preventDefault(); break;
        }
    });

    // Touch controls
    const bindTouch = (id, fn) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('click', () => { if (gameLoop && !game.paused && !game.gameOver) fn(); });
    };
    bindTouch('touch-left',   () => game.move(-1, 0));
    bindTouch('touch-right',  () => game.move(1, 0));
    bindTouch('touch-rotate', () => game.rotate());
    bindTouch('touch-soft',   () => game.softDrop());
    bindTouch('touch-hard',   () => game.hardDrop());

    // Swipe gesture on canvas
    let touchStartX = 0, touchStartY = 0;
    const canvas = document.getElementById('game-canvas');
    canvas.addEventListener('touchstart', e => {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
    }, { passive: true });
    canvas.addEventListener('touchend', e => {
        if (!gameLoop || game.paused || game.gameOver) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) { game.rotate(); return; }
        if (Math.abs(dx) > Math.abs(dy)) {
            game.move(dx > 0 ? 1 : -1, 0);
        } else if (dy > 0) {
            if (dy > 80) game.hardDrop(); else game.softDrop();
        }
    }, { passive: true });

    // Dark/light mode
    const themeBtn = document.getElementById('theme-btn');
    const savedTheme = localStorage.getItem('tetris-theme') || 'dark';
    applyTheme(savedTheme);
    themeBtn.addEventListener('click', () => {
        const current = document.body.classList.contains('light-mode') ? 'light' : 'dark';
        applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    // Battle mode toggle
    document.getElementById('battle-btn').addEventListener('click', () => {
        document.getElementById('single-mode').style.display = 'none';
        document.getElementById('battle-mode').style.display = '';
    });
    document.getElementById('battle-back-btn').addEventListener('click', () => {
        stopBattle();
        document.getElementById('battle-mode').style.display = 'none';
        document.getElementById('single-mode').style.display = '';
    });
    document.getElementById('battle-start-btn').addEventListener('click', startBattle);
    document.getElementById('battle-reset-btn').addEventListener('click', () => {
        stopBattle();
        initBattle();
    });

    // Difficulty change
    document.getElementById('difficulty-select').addEventListener('change', e => {
        if (ai) ai.setDifficulty(e.target.value);
    });
}

function applyTheme(theme) {
    if (theme === 'light') {
        document.body.classList.add('light-mode');
        document.getElementById('theme-btn').textContent = '☀️ Light Mode';
    } else {
        document.body.classList.remove('light-mode');
        document.getElementById('theme-btn').textContent = '🌙 Dark Mode';
    }
    localStorage.setItem('tetris-theme', theme);
}

// ── Battle Mode ───────────────────────────────────────────────────────────────
function initBattle() {
    battleGames = [new TetrisGame(), new TetrisGame()];
    battleGames[0].blockSize = 24;
    battleGames[1].blockSize = 24;

    const diff1 = document.getElementById('b-diff-1').value;
    const diff2 = document.getElementById('b-diff-2').value;

    battleAIs = battleGames.map(g => { const a = new AIPlayer(g); return a; });
    battleAIs[0].setDifficulty(diff1);
    battleAIs[1].setDifficulty(diff2);

    const c1 = document.getElementById('battle-canvas-1');
    const c2 = document.getElementById('battle-canvas-2');
    battleRenderers = [
        new Renderer(c1, [], battleGames[0]),
        new Renderer(c2, [], battleGames[1])
    ];
    battleRenderers.forEach(r => { r.render(); });
    document.getElementById('b-score-1').textContent = '0';
    document.getElementById('b-score-2').textContent = '0';
    document.getElementById('b-lines-1').textContent = '0';
    document.getElementById('b-lines-2').textContent = '0';
}

function startBattle() {
    if (!battleGames.length) initBattle();
    battleActive = true;
    battleAIs.forEach(a => a.enable());
    battleGames.forEach(g => { g.paused = false; if (!g.startTime) g.startTime = Date.now(); });

    // Gravity loops for both boards
    battleGravityLoops = battleGames.map((g, i) => setInterval(() => {
        if (!battleActive || g.paused || g.gameOver) return;
        if (g.isGrounded()) {
            if (!g._lockPending) {
                g._lockPending = true;
                g._lockTimeout = setTimeout(() => {
                    g._lockPending = false;
                    if (!g.paused && !g.gameOver) g.lock();
                }, g.lockDelayMs);
            }
        } else {
            if (g._lockPending) { clearTimeout(g._lockTimeout); g._lockPending = false; }
            g.move(0, 1);
        }
        if (!g.currentPiece && !g.gameOver) g.spawnPiece();
    }, gravityMs(1)));

    // AI loops
    battleAILoops = battleAIs.map((a, i) => setInterval(() => {
        if (!battleActive || battleGames[i].paused || battleGames[i].gameOver) return;
        a.makeMove();
    }, i === 0 ? 300 : 200));

    // Render loop
    const bl = setInterval(() => {
        if (!battleActive) { clearInterval(bl); return; }
        battleRenderers.forEach(r => r.render());
        document.getElementById('b-score-1').textContent = battleGames[0].score.toLocaleString();
        document.getElementById('b-score-2').textContent = battleGames[1].score.toLocaleString();
        document.getElementById('b-lines-1').textContent = battleGames[0].lines;
        document.getElementById('b-lines-2').textContent = battleGames[1].lines;

        if (battleGames[0].gameOver || battleGames[1].gameOver) {
            clearInterval(bl);
            stopBattle();
            const winner = battleGames[0].gameOver
                ? (battleGames[1].gameOver ? 'Draw!' : 'AI 2 Wins! 🏆')
                : 'AI 1 Wins! 🏆';
            setTimeout(() => alert(winner), 50);
        }
    }, 1000 / 60);
    battleLoops = [bl];
}

function stopBattle() {
    battleActive = false;
    battleAIs.forEach(a => a.disable());
    battleLoops.forEach(clearInterval);
    battleAILoops.forEach(clearInterval);
    battleGravityLoops.forEach(clearInterval);
    battleLoops = []; battleAILoops = []; battleGravityLoops = [];
    battleGames.forEach(g => {
        if (g._lockTimeout) clearTimeout(g._lockTimeout);
        g._lockPending = false;
    });
}

// ── Init ──────────────────────────────────────────────────────────────────────
function init() {
    const gameCanvas = document.getElementById('game-canvas');
    const nextCanvases = [0, 1, 2].map(i => document.getElementById(`next-canvas-${i}`));

    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(gameCanvas, nextCanvases, game);

    // Patch game.update to not call move(0,1) — gravity is handled by our loop
    // We keep game.update() but won't use it; gravity is explicit above.

    document.getElementById('high-score').textContent = 'Best: ' + getHighScore().toLocaleString();
    renderLeaderboard();
    setupControls();
    renderer.render();
    renderer.updateStats();
    initBattle();
}

window.addEventListener('load', init);

