// tests/test-matchmaking.js
(function(){
  function assert(cond, msg) {
    if (!cond) throw new Error(msg||'Assertion failed');
  }
  var MM = (typeof window !== 'undefined' ? (window.Matchmaking||window.parent.Matchmaking) : require('../js/matchmaking.js'));
  // ELO basic win
  var p1 = {rating:1500, gamesPlayed:0, ratingHistory:[{rating:1500}]};
  var p2 = {rating:1500, gamesPlayed:0, ratingHistory:[{rating:1500}]};
  MM.updateElo(p1, p2, 1); // p1 wins
  MM.updateElo(p2, p1, 0); // p2 loses
  assert(p1.rating > 1500, 'Winner ELO did not increase');
  assert(p2.rating < 1500, 'Loser ELO did not decrease');
  // Draw leaves minimal change
  var p3 = {rating:1600, gamesPlayed:15, ratingHistory:[{rating:1600}]};
  var p4 = {rating:1400, gamesPlayed:15, ratingHistory:[{rating:1400}]};
  MM.updateElo(p3, p4, 0.5);
  MM.updateElo(p4, p3, 0.5);
  assert(Math.abs(p3.rating-1600) < 15, 'Draw ELO excessive drift');
  assert(Math.abs(p4.rating-1400) < 15, 'Draw ELO excessive drift');
  // K-factor switches
  var pN = {rating:1500,gamesPlayed:0,ratingHistory:[{rating:1500}]};
  for(let i=0;i<11;i++) MM.updateElo(pN, p2, 1);
  assert(MM.kFactor(pN) === 16, 'K-factor not switching to established');
  // Matchmaking
  var mq = new MM.MatchmakingQueue();
  var matchPairs = [];
  var p5 = {id:'p5', rating:1521}, p6 = {id:'p6', rating:1575};
  mq.joinQueue(p5, function(self, opp) {
    if(opp) matchPairs.push([self.id, opp.id]);
  }, 3);
  mq.joinQueue(p6, function(self, opp) {
    if(opp) matchPairs.push([self.id, opp.id]);
  }, 3);
  setTimeout(function(){
    assert(matchPairs.length > 0, 'No match made');
    mq.clear();
    console.log('All matchmaking tests passed.');
  }, 500);
})();
