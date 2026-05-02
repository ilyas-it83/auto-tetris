// tournament.test.js
// Simple assert-based tests for Tournament bracket logic
if (typeof require === 'function') {
    var Tournament = require('../js/tournament.js');
    var Player = function(id, name) {
        this.id = id; this.name = name; this.rating = 1500;
    };
}
else {
    var Tournament = window.Tournament;
    var Player = window.Player;
}

function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'Assertion failed');
}

// Setup players
var players = [];
for (var i = 0; i < 8; i++) {
    players.push(new Player('p'+i, 'Player'+i));
}

var options = {
    players: players,
    size: 8,
    bestOf: 3,
    name: 'TestCup',
    seedByElo: false
};
var tourn = new Tournament(options);

// Bracket should have correct rounds
assert(tourn.bracket.length === 3, 'Rounds should be log2(size)');
assert(tourn.bracket[0].length === 4, 'First round should have 4 matches');

// Each match should have playerA and playerB
for (var m = 0; m < tourn.bracket[0].length; m++) {
    assert(tourn.bracket[0][m].playerA, 'playerA exists');
    assert(tourn.bracket[0][m].playerB, 'playerB exists');
}

// Advance champion
for (var r = 0; r < tourn.bracket.length; r++) {
    var matches = tourn.getMatches(r+1);
    for (var i = 0; i < matches.length; i++) {
        var node = matches[i];
        if (node.playerA && node.playerB) {
            var scores = [node.playerA.id, node.playerB.id, node.playerA.id];
            tourn.recordResult(node.matchId, scores, '#');
        }
    }
}
assert(tourn.finished, 'Tournament should be finished');
assert(tourn.getChampion(), 'Champion should be set');
console.log('Tournament tests passed!');
