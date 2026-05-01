// main.js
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
let tournament = null;

function Player(id, name) {
    // See matchmaking.js for ELO logic
    this.id = id;
    this.name = name;
    this.rating = 1500;
    this.isProvisional = true;
    this.gamesPlayed = 0;
    this.ratingHistory = [{rating: 1500}];
    this.matchHistory = [];
}
function Leaderboard() {
    this.players = [];
}
Leaderboard.prototype.setPlayers = function(players) {
    this.players = players;
};
Leaderboard.prototype.getSorted = function() {
    return this.players.slice().sort(function(a,b){
        return b.rating - a.rating;
    });
};
Leaderboard.prototype.render = function() {
    if (typeof document === 'undefined') return;
    let board = document.getElementById('leaderboard-panel');
    if (!board) {
        board = document.createElement('div');
        board.id = 'leaderboard-panel';
        board.className = 'leaderboard-panel';
        document.body.appendChild(board);
    }
    let sorted = this.getSorted();
    let html = `<h3>Leaderboard (ELO)</h3><table class="lb-table"><tr><th>Rank</th><th>Name</th><th>Rating</th><th>Games</th></tr>`;
    for (let i=0;i<sorted.length;i++) {
        let p = sorted[i];
        html += `<tr><td>${i+1}</td><td>${p.name}</td><td>${p.rating} ${p.isProvisional ? '<span style="font-size:0.85em;color:#ff0">(P)</span>' : ''}</td><td>${p.gamesPlayed}</td></tr>`;
    }
    html += `</table>`;
    board.innerHTML = html;
};
// Setup functions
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
    if (!panel || !player) return;
    let html = `<h3>Profile</h3>`;
    html += `<div><b>Name:</b> <span id='profile-name'>${player.name}</span></div>`;
    html += `<div><b>Rating:</b> <span id='profile-rating'>${player.rating}</span> ${player.isProvisional ? '<span style="font-size:0.9em;color:#ff0' + '">(P)</span>' : ''}</div>`;
    html += `<div><b>Games:</b> ${player.gamesPlayed}</div>`;
    panel.innerHTML = html;
}

// --- TOURNAMENT MODE ---
function setupTournamentPanel() {
    if (typeof document === 'undefined') return;
    let trPanel = document.getElementById('tournament-panel');
    if (!trPanel) {
        trPanel = document.createElement('div');
        trPanel.id = 'tournament-panel';
        trPanel.className = 'tournament-panel';
        document.body.appendChild(trPanel);
    }
    trPanel.innerHTML = `
        <h2>Tournament Mode</h2>
        <div id="tr-config">
            <label>Bracket Size:
                <select id="tr-size">
                    <option>8</option><option>16</option><option>32</option>
                </select>
            </label>
            <label>Best-of:
                <select id="tr-bestof">
                    <option value="3">3</option>
                    <option value="5">5</option>
                </select>
            </label>
            <label>Seeding:
                <select id="tr-seed">
                    <option value="elo">By ELO</option>
                    <option value="random">Random</option>
                </select>
            </label>
            <button id="tr-generate">Generate Tournament</button>
            <button id="tr-clear">Clear</button>
        </div>
        <div id="tr-bracket-view"></div>
        <div id="tr-stats-view"></div>
        <div id="tr-history-view"></div>
    `;
    // Attach event listeners
    document.getElementById('tr-generate').onclick = function() {
        let size = parseInt(document.getElementById('tr-size').value);
        let bestOf = parseInt(document.getElementById('tr-bestof').value);
        let seedBy = document.getElementById('tr-seed').value;
        // Use AI players for all slots
        let seedPlayers = [];
        for (let i=0;i<size;++i) {
            let p = allPlayers[i] || new Player('ai'+i, 'AI-'+(i+1));
            p.isProvisional = false; // make them look like real
            p.rating = 1500 + Math.floor(Math.random()*600-300); // randomish for demo
            seedPlayers.push(p);
        }
        tournament = new Tournament({
            size: size,
            bestOf: bestOf,
            players: seedPlayers,
            seedBy: seedBy,
            admin: player
        });
        tournament.generateBracket();
        tournament.renderBracket('tr-bracket-view');
        tournament.renderStats('tr-stats-view');
        tournament.renderHistory('tr-history-view');
        setupChampionCelebration();
    };
    document.getElementById('tr-clear').onclick = function() {
        if (window.confirm('Clear current tournament?')) {
            tournament = null;
            document.getElementById('tr-bracket-view').innerHTML = '';
            document.getElementById('tr-stats-view').innerHTML = '';
        }
    };
}
// Small champion celebration
function setupChampionCelebration() {
    if (!tournament || tournament.status !== 'finished' || !tournament.champion) return;
    let champEl = document.querySelector('.tr-champion');
    if (!champEl) return;
    champEl.style.animation = 'champFlash 1.5s infinite';
    // Optional: Add confetti or sound here
}

// ON PAGE LOAD
if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', function() {
        setupPlayer();
        setupProfilePanel();
        leaderboard.render(); // ELO panel
        setupTournamentPanel(); // Injects tournament panel UI
    });
}
