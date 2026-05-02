// tests/test-tournament.js
(function(){
    function assert(cond, msg) {
        if (!cond) throw new Error('Assertion failed: ' + (msg||''));
    }
    // Minimal Player polyfill for test/browser environment
    if (typeof Player === 'undefined') {
        var _g = (typeof globalThis !== 'undefined') ? globalThis : (typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
        _g.Player = function(id, name) {
            this.id = id;this.name = name;this.rating = 1500;this.isProvisional=true; this.gamesPlayed=0; this.ratingHistory=[{rating:1500}];this.matchHistory=[];
        };
    }
    var players = [];
    for (var i=0;i<8;i++) {
        players.push(new Player('p'+i, 'Player'+(i+1)));
        players[i].rating = 1500+Math.floor(Math.random()*80-40);
    }
    var Tournament;
    if (typeof module !== 'undefined' && typeof require === 'function') {
        Tournament = require('../js/tournament.js');
    } else {
        Tournament = window.Tournament;
    }
    var t = new Tournament({players: players, bestOf: 3});
    assert(t.rounds.length === 3, 'Rounds count should be 3 for 8 players');
    assert(t.rounds[0].length === 4, 'First round has 4 matches');
    var mid = 0;
    t.rounds.forEach(function(round){
        round.forEach(function(match){
            if (match.playerA && match.playerB && !match.winner) {
                t.recordMatchResult(match.id, 'A', {A:2,B:0}, '#replay'+(mid++));
            }
        });
    });
    var finals = t.rounds[t.rounds.length-1][0];
    assert(finals.winner==='A', 'Final match winner should be A');
    assert(t.completed,'Tournament should be completed');
    assert(t.statistics.totalMatches===7, 'Should be 7 matches in 8-player bracket');
    assert(t.statistics.champion===finals.playerA.name, 'Champion stat matches final playerA');
    var htmlDiv = { innerHTML: '' };
    t.renderBracket(htmlDiv);
    assert(htmlDiv.innerHTML.includes('Champion'),'Bracket HTML should include champion celebration');
    if (typeof console !== 'undefined' && typeof console.log === 'function') {
        console.log('Tournament tests passed.');
    }
})();
