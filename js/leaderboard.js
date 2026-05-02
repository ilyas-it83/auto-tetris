// js/leaderboard.js
// Leaderboard UI management

class LeaderboardUI {
    constructor() {
        this.leaderboardDiv = document.createElement('div');
        this.leaderboardDiv.className = 'leaderboard-panel';
        this.leaderboardDiv.innerHTML = `
            <h3>Leaderboard</h3>
            <table id="leaderboard-table">
                <thead><tr><th>Rank</th><th>Name</th><th>ELO</th></tr></thead>
                <tbody></tbody>
            </table>
        `;
        this.tbody = this.leaderboardDiv.querySelector('tbody');
    }

    render(parent) {
        parent.appendChild(this.leaderboardDiv);
        this.update();
    }

    update() {
        // Fetch leaderboard from localStorage for demo
        let players = JSON.parse(localStorage.getItem('tetrisAllPlayers') || '[]');
        // Sort by ELO desc, filter reasonable ratings
        players = players.filter(p => typeof p.rating === 'number').sort((a, b) => b.rating - a.rating).slice(0, 10);
        this.tbody.innerHTML = players.map((p, idx) => `<tr><td>${idx + 1}</td><td>${p.name}</td><td>${p.rating}</td></tr>`).join('');
    }
}

window.LeaderboardUI = LeaderboardUI;
