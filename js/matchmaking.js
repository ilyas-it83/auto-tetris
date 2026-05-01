// js/matchmaking.js
// Simple matchmaking demo (local emulation)

class MatchmakingUI {
    constructor(playerProfile, queue) {
        this.player = playerProfile;
        this.queue = queue;
        this.matchDiv = document.createElement('div');
        this.matchDiv.className = 'match-panel';
        this.matchDiv.innerHTML = `
            <h3>Matchmaking</h3>
            <div id="match-status">Status: <span>Idle</span></div>
            <button id="queue-btn">Queue for Match</button>
            <button id="cancel-btn" style="display: none">Cancel</button>
        `;
        this.statusSpan = this.matchDiv.querySelector('#match-status span');
        this.queueBtn = this.matchDiv.querySelector('#queue-btn');
        this.cancelBtn = this.matchDiv.querySelector('#cancel-btn');
        this.queued = false;
        this.matchTimer = null;
        this.maxWait = 60000;

        this.queueBtn.addEventListener('click', () => this.queuePlayer());
        this.cancelBtn.addEventListener('click', () => this.cancelQueue());
    }

    render(parent) {
        parent.appendChild(this.matchDiv);
    }

    queuePlayer() {
        if (this.queued) return;
        this.statusSpan.textContent = 'Searching...';
        this.queued = true;
        this.queueBtn.style.display = 'none';
        this.cancelBtn.style.display = '';
        this.player.joinedAt = Date.now();
        this.queue.join(this.player);
        let start = Date.now();
        this.matchTimer = setInterval(() => {
            const match = this.queue.findMatch(this.player);
            if (match) {
                this.queue.leave(match.id);
                this.queue.leave(this.player.id);
                clearInterval(this.matchTimer);
                this.statusSpan.textContent = `Matched with ${match.name} (ELO ${match.rating})`;
                this.queued = false;
                this.queueBtn.style.display = '';
                this.cancelBtn.style.display = 'none';
                // Demo: Simulate result after 3 seconds
                setTimeout(() => {
                    let result = Math.random() < 0.5 ? 1 : 0; // random win/loss
                    let myOldRating = this.player.rating;
                    let theirOldRating = match.rating;
                    this.player.recordResult(match.rating, result);
                    match.recordResult(this.player.rating, 1 - result);
                    this.statusSpan.textContent += `. Result: ${result === 1 ? 'Win' : 'Loss'}! ELO: ${myOldRating} → ${this.player.rating}`;
                    // Save both profiles to leaderboard
                    savePlayerToLeaderboard(this.player);
                    savePlayerToLeaderboard(match);
                    window.profileUI.update();
                    window.leaderboardUI.update();
                }, 3000);
            } else if (Date.now() - start > this.maxWait) {
                clearInterval(this.matchTimer);
                this.statusSpan.textContent = 'No match found.';
                this.queued = false;
                this.queue.leave(this.player.id);
                this.queueBtn.style.display = '';
                this.cancelBtn.style.display = 'none';
            }
        }, 800);
    }

    cancelQueue() {
        if (!this.queued) return;
        clearInterval(this.matchTimer);
        this.queue.leave(this.player.id);
        this.statusSpan.textContent = 'Cancelled.';
        this.queued = false;
        this.queueBtn.style.display = '';
        this.cancelBtn.style.display = 'none';
    }
}

function savePlayerToLeaderboard(player) {
    let allPlayers = JSON.parse(localStorage.getItem('tetrisAllPlayers') || '[]');
    let idx = allPlayers.findIndex(p => p.id === player.id);
    if (idx === -1) {
        allPlayers.push({id: player.id, name: player.name, rating: player.rating});
    } else {
        allPlayers[idx] = {id: player.id, name: player.name, rating: player.rating};
    }
    localStorage.setItem('tetrisAllPlayers', JSON.stringify(allPlayers));
}

window.MatchmakingUI = MatchmakingUI;
window.savePlayerToLeaderboard = savePlayerToLeaderboard;
