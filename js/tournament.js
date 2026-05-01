// tournament.js
function Tournament(players) {
    this.players = players || [];
    this.round = 1;
    this.pairings = [];
}
Tournament.prototype.start = function() {
    this.pairings = [];
    let shuffled = [...this.players].sort(()=>Math.random() - 0.5);
    for (let i=0; i<shuffled.length; i+=2) {
        if (shuffled[i+1]) {
            this.pairings.push([shuffled[i], shuffled[i+1]]);
        }
    }
};
Tournament.prototype.nextRound = function() {
    // Winner advance (not implemented for this minimal example)
    this.round++;
    this.start();
};
if (typeof window !== 'undefined') window.Tournament = Tournament;
if (typeof module !== 'undefined' && module.exports) module.exports = Tournament;
