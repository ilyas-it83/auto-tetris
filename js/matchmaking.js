// matchmaking.js
// ELO skill-based matchmaking and player rating system
// Vanilla JS, self-contained

class Player {
    constructor(id, name) {
        this.id = id;
        this.name = name;
        this.rating = 1500; // starting elo
        this.gamesPlayed = 0;
        this.ratingHistory = [1500];
        this.provisional = true;
    }

    getKFactor() {
        return this.gamesPlayed < 10 ? 32 : 16;
    }

    updateRating(opponentELO, result) {
        // result: 1=win, 0=loss, 0.5=draw
        let expected = 1 / (1 + Math.pow(10, (opponentELO - this.rating) / 400));
        let k = this.getKFactor();
        let newRating = this.rating + k * (result - expected);
        this.rating = Math.round(newRating);
        this.gamesPlayed++;
        this.ratingHistory.push(this.rating);
        this.provisional = this.gamesPlayed < 10;
    }

    getRatingHistory() {
        return this.ratingHistory;
    }
}

class MatchmakingQueue {
    constructor() {
        this.queue = [];
        this.matches = [];
        this.maxWait = 60 * 1000; // 60 sec
    }

    join(player) {
        let entry = {
            player,
            time: Date.now(),
            minELO: player.rating - 200,
            maxELO: player.rating + 200,
            expanded: false
        };
        this.queue.push(entry);
    }

    tick() {
        // Try to match players in queue each tick
        this.queue.sort((a, b) => a.time - b.time); // oldest first
        let matched = new Set();
        for (let i = 0; i < this.queue.length; i++) {
            let pA = this.queue[i];
            if (matched.has(i)) continue;
            for (let j = i + 1; j < this.queue.length; j++) {
                let pB = this.queue[j];
                if (matched.has(j)) continue;
                if (
                    pA.player.id !== pB.player.id &&
                    pA.player.rating >= pB.minELO && pA.player.rating <= pB.maxELO &&
                    pB.player.rating >= pA.minELO && pB.player.rating <= pA.maxELO
                ) {
                    // Matched
                    this.matches.push([pA.player, pB.player]);
                    matched.add(i); matched.add(j);
                    break;
                }
            }
        }
        // Remove matched from queue
        this.queue = this.queue.filter((_, idx) => !matched.has(idx));
        // Expand range if wait time exceeded
        let now = Date.now();
        this.queue.forEach(entry => {
            if (!entry.expanded && now - entry.time > this.maxWait) {
                entry.minELO -= 200;
                entry.maxELO += 200;
                entry.expanded = true;
            }
        });
    }

    popMatch() {
        if (this.matches.length) {
            return this.matches.shift();
        }
        return null;
    }

    getQueueSize() {
        return this.queue.length;
    }
}

class Leaderboard {
    constructor() {
        this.players = [];
    }

    setPlayers(playerList) {
        this.players = playerList.slice();
    }

    getTop(n=10) {
        return this.players.slice().sort((a, b) => b.rating - a.rating).slice(0, n);
    }
}

// Graph: Tiny vanilla JS rating graph
function drawRatingGraph(canvas, history) {
    const ctx = canvas.getContext('2d');
    canvas.width = 220;
    canvas.height = 100;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#00ffa0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (!history.length) return;
    const min = Math.min(...history);
    const max = Math.max(...history);
    for (let i = 0; i < history.length; i++) {
        let x = (i / (history.length - 1)) * (canvas.width - 10) + 5;
        let y = canvas.height - 10 - ((history[i] - min) / (max - min || 1)) * (canvas.height - 20);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Axes
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(5, canvas.height - 10);
    ctx.lineTo(canvas.width - 5, canvas.height - 10);
    ctx.moveTo(5, 10);
    ctx.lineTo(5, canvas.height - 10);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '11px Arial';
    ctx.fillText('ELO', 8, 17);
    ctx.fillText(max, canvas.width - 48, 17);
    ctx.fillText(min, canvas.width - 48, canvas.height - 12);
}

// Export for use in main.js
window.Player = Player;
window.MatchmakingQueue = MatchmakingQueue;
window.Leaderboard = Leaderboard;
window.drawRatingGraph = drawRatingGraph;
