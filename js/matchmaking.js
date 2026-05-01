// matchmaking.js
function MatchmakingQueue() {
    this.players = [];
}
MatchmakingQueue.prototype.addPlayer = function(player) {
    if (!this.players.includes(player)) {
        this.players.push(player);
    }
};
MatchmakingQueue.prototype.removePlayer = function(player) {
    this.players = this.players.filter(p => p !== player);
};
MatchmakingQueue.prototype.nextMatch = function() {
    if (this.players.length >= 2) {
        let a = this.players.shift();
        let b = this.players.shift();
        return [a, b];
    }
    return null;
};
if (typeof window !== 'undefined') window.MatchmakingQueue = MatchmakingQueue;
if (typeof module !== 'undefined' && module.exports) module.exports = MatchmakingQueue;
