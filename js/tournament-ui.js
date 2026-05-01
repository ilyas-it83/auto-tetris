/*
tournament-ui.js
Bracket Visualization, Admin Controls, Results Display
*/

class TournamentUI {
    constructor(tournament, containerId) {
        this.tournament = tournament;
        this.container = document.getElementById(containerId);
        this.initUI();
    }

    initUI() {
        this.container.innerHTML = '';
        // Title & Controls
        let title = document.createElement('h2');
        title.textContent = 'Tournament Bracket';
        this.container.appendChild(title);

        let statsBtn = document.createElement('button');
        statsBtn.textContent = 'Show Tournament Stats';
        statsBtn.onclick = () => this.showStats();
        this.container.appendChild(statsBtn);

        if (this.tournament.isAdminMode()) {
            let resetBtn = document.createElement('button');
            resetBtn.textContent = 'Reset Tournament';
            resetBtn.onclick = () => this.resetTournament();
            this.container.appendChild(resetBtn);
        }

        this.bracketDiv = document.createElement('div');
        this.bracketDiv.className = 'bracket-tree';
        this.container.appendChild(this.bracketDiv);
        this.renderBracketTree();

        // Champion celebration
        let champ = this.tournament.getChampionCelebration();
        if (champ) {
            let champDiv = document.createElement('div');
            champDiv.className = 'champion-celebration';
            champDiv.innerHTML = `<h3>${champ.message}</h3><p>Wins: ${champ.stats.wins || 0} Games: ${champ.stats.games || 0}</p>`;
            this.container.appendChild(champDiv);
        }
    }

    renderBracketTree() {
        this.bracketDiv.innerHTML = '';
        let bracketData = this.tournament.getBracketTreeData();
        bracketData.forEach((round, roundIdx) => {
            let roundDiv = document.createElement('div');
            roundDiv.className = 'bracket-round';
            roundDiv.innerHTML = `<h4>Round ${roundIdx + 1}</h4>`;
            round.forEach((match, matchIdx) => {
                let matchDiv = document.createElement('div');
                matchDiv.className = 'bracket-match';
                matchDiv.innerHTML = `
                    <span>${match.p1 ? match.p1.name : 'Bye'} (${match.score[0]}) vs ${match.p2 ? match.p2.name : 'Bye'} (${match.score[1]})</span>
                    <span>${match.winner ? ('Winner: ' + match.winner.name) : ''}</span>
                `;
                // Replay links
                if (match.replayLinks && match.replayLinks.length > 0) {
                    match.replayLinks.forEach(url => {
                        let replayLink = document.createElement('a');
                        replayLink.href = url;
                        replayLink.target = '_blank';
                        replayLink.textContent = 'Replay';
                        matchDiv.appendChild(replayLink);
                    });
                }
                roundDiv.appendChild(matchDiv);
            });
            this.bracketDiv.appendChild(roundDiv);
        });
    }

    showStats() {
        let stats = this.tournament.stats;
        let statsDiv = document.createElement('div');
        statsDiv.className = 'tournament-stats';
        statsDiv.innerHTML = `<h4>Tournament Statistics</h4>`;
        Object.entries(stats).forEach(([pid, stat]) => {
            statsDiv.innerHTML += `<div>Player ID: ${pid} - Wins: ${stat.wins}, Losses: ${stat.losses}, Games: ${stat.games}</div>`;
        });
        this.container.appendChild(statsDiv);
    }

    resetTournament() {
        if (!confirm('Reset Tournament and brackets?')) return;
        this.tournament.resetTournament();
        this.initUI();
    }
}

// Expose globally
window.TournamentUI = TournamentUI;
