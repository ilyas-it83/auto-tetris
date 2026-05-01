// tournament.test.js
// Simple assert-based tests for Tournament system
const assert = typeof require !== 'undefined' ? require('assert') : function(cond, msg) { if (!cond) throw new Error(msg); };

function testTournamentBracket() {
  let Tournament = (typeof window !== 'undefined' ? window.Tournament : require('../js/tournament.js'));
  let players = [];
  for (let i=0;i<8;i++) {
    players.push({id:'p'+i, name:'Tester'+i, rating:1600-i*10});
  }
  let t = new Tournament.Tournament({id:'t1', name:'Test', players:players, bestOf:3});
  assert(t.bracket.length === 4, 'Bracket round1 length (should be 4 matches)');
  assert(t.matches.length >= 7, 'Total matches should be >=7 (single-elim for 8)').
  // Advance all round 1
  for (let m of t.getCurrentRoundMatches(1)) {
    // Simulate Tester0 always wins
    m.addWin(1); m.addWin(1);
    if (!m.isComplete()) m.addWin(1);
    assert(m.isComplete(),'Should be marked complete');
  }
  t.advanceBracket();
  let semis = t.getCurrentRoundMatches(2);
  assert(Array.isArray(semis) && semis.length,'Semifinals generated');
  // Simulate Tester0 always wins
  for (let m of semis) {
    m.addWin(1); m.addWin(1);
    if (!m.isComplete()) m.addWin(1);
    assert(m.isComplete(),'Semifinals advance');
  }
  t.advanceBracket();
  let finals = t.matches.filter(m=>!m.parentMatch);
  assert(finals.length === 1, 'There is finals match');
  let f = finals[0];
  f.addWin(1); f.addWin(1); f.addWin(1);
  assert(f.isComplete(),'Final match is marked complete');
  t.advanceBracket();
  assert(t.getChampion() && t.getChampion().name==='Tester0', 'Champion is the right player');
  console.log('All Tournament Bracket tests passed.');
}
if (typeof module !== 'undefined' && require.main === module) {
  testTournamentBracket();
}
