let game;
let ai;
let renderer;
let gameLoop;
let aiLoop;
let garbageTestInterval = null;
let player = null;
let allPlayers = [];
let queue = null;
let leaderboard = null;

function setupPlayer() {
    let name = (typeof localStorage !== 'undefined' && localStorage) ? localStorage.getItem('playerName') : null;
    if (!name) {
        name = 'Player' + Math.floor(Math.random() * 10000);
        if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem('playerName', name);
    }
    let id = (typeof localStorage !== 'undefined' && localStorage) ? localStorage.getItem('playerId') : null;
    if (!id) {
        id = 'id' + Date.now() + Math.floor(Math.random() * 100000);
        if (typeof localStorage !== 'undefined' && localStorage) localStorage.setItem('playerId', id);
    }
    player = new Player(id, name);
    allPlayers = [player];
    leaderboard = new Leaderboard();
    leaderboard.setPlayers(allPlayers);
    queue = new MatchmakingQueue();
}

function setupProfilePanel() {
    let profile = (typeof document !== 'undefined' && document) ? document.getElementById('profile-panel') : null;
    if (!profile && typeof document !== 'undefined' && document) {
        profile = document.createElement('div');
        profile.id = 'profile-panel';
        profile.className = 'profile-panel';
        document.body.appendChild(profile);
    }
    updateProfileUI();
}

function updateProfileUI() {
    if (typeof document === 'undefined' || !document) return;
    const panel = document.getElementById('profile-panel');
    if (!panel) return;
    let history = '';
    if (player && player.ratingHistory && player.ratingHistory.length > 1) {
        history = '<canvas id="rating-history-graph" width="240" height="70"></canvas>';
    }
    panel.innerHTML = `
        <div><b>Name:</b> <span id="profile-name">${player ? player.name : ''}</span></div>
        <div><b>Rating:</b> <span id="profile-rating">${player ? player.rating : ''}</span> ${player && player.isProvisional ? '<span style="font-size:0.85em;color:#ff0">(Provisional)</span>' : ''}</div>
        <div><b>Games Played:</b> <span id="profile-played">${player ? player.gamesPlayed : ''}</span></div>
        ${history}
    `;
    if (history) drawRatingHistoryGraph();
}

function drawRatingHistoryGraph() {
    if (typeof document === 'undefined' || !document) return;
    const canvas = document.getElementById('rating-history-graph');
    if (!canvas || !player || !player.ratingHistory) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const hist = player.ratingHistory;
    if (hist.length < 2) return;
    const w = canvas.width, h = canvas.height;
    const minR = Math.min.apply(null, hist.map(h => h.rating));
    const maxR = Math.max.apply(null, hist.map(h => h.rating));
    const padding = 12;
    ctx.strokeStyle = '#00ffa0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < hist.length; i++) {
        ctx.lineTo(
            padding + (w-padding*2) * i/(hist.length-1),
            h-padding - (h-padding*2) * (hist[i].rating-minR)/(maxR-minR)
        );
    }
    ctx.stroke();
}

// Theme system
if (!window.TetrisTheme) {
    // Just in case theme.js isn't loaded yet, delay setup
    var themeSetupInterval = setInterval(() => {
        if (window.TetrisTheme) {
            window.TetrisTheme.loadSavedTheme();
            clearInterval(themeSetupInterval);
        }
    }, 50);
} else {
    window.TetrisTheme.loadSavedTheme();
}

// Inject theme control button
if (typeof document !== 'undefined' && document) {
    let themeBtn = document.createElement('button');
    themeBtn.id = 'open-theme-btn';
    themeBtn.innerText = 'Theme Settings';
    themeBtn.style.position = 'fixed';
    themeBtn.style.top = '15px';
    themeBtn.style.right = '12px';
    themeBtn.style.zIndex = '150';
    themeBtn.style.background = '#222';
    themeBtn.style.color = '#FFD600';
    themeBtn.style.fontSize = '1em';
    themeBtn.style.borderRadius = '6px';
    themeBtn.style.fontWeight = 'bold';
    themeBtn.style.padding = '9px 16px';
    themeBtn.style.boxShadow = '0 4px 16px rgba(0,0,0,0.25)';
    themeBtn.onclick = function(){ window.openThemePanel(); window.setupThemePanelEventHandlers(); };
    document.body.appendChild(themeBtn);
}

// Listen for theme changes and update renderer
if (typeof document !== 'undefined' && document) {
    document.addEventListener('theme-changed', evt => {
        if (renderer) {
            renderer.drawGrid();
            renderer.drawPiece();
            renderer.drawGhost();
            renderer.drawNext();
        }
        // Optionally update page background
        const theme = window.TetrisTheme.currentTheme();
        document.body.style.background = theme && theme.boardBg ? theme.boardBg : '';
    });
}
