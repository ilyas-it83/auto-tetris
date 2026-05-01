// matchmaking.js
// Provides ELO rating calculation, matchmaking, and leaderboard with rating history
(function(global){
  // ELO utilities
  function expectedScore(playerRating, opponentRating) {
    return 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
  }
  function getKFactor(gamesPlayed) {
    return gamesPlayed < 10 ? 32 : 16;
  }
  function computeElo(oldRating, opponentRating, score, gamesPlayed) {
    var expected = expectedScore(oldRating, opponentRating);
    var k = getKFactor(gamesPlayed);
    // Fix rounding: round k*(score-expected) to nearest integer, then add to oldRating
    var delta = Math.round(k * (score - expected));
    return oldRating + delta;
  }
  // Player rating history graph rendering (sparkline)
  function renderRatingHistory(history) {
    // tiny SVG line graph
    if (!history || history.length === 0) return '';
    const max = Math.max(...history.map(pt=>pt.rating));
    const min = Math.min(...history.map(pt=>pt.rating));
    const W = 120, H = 36, PAD = 4;
    if (history.length === 1) {
      return '<svg width="'+W+'" height="'+H+'"><line x1="0" y1="'+(H/2)+'" x2="'+W+'" y2="'+(H/2)+'" stroke="#888" stroke-width="2"/></svg>';
    }
    let points = '';
    for (let i=0; i < history.length; i++) {
      // scale[0, W], scale rating in [min,max] to [H-PAD, PAD]
      let x = PAD + (W-2*PAD) * (i/(history.length-1));
      let y = PAD + (H-2*PAD) * (1 - (history[i].rating-min)/(max-min||1));
      points += x+","+y+ (i<history.length-1 ? ' ':'');
    }
    return `<svg width="${W}" height="${H}"><polyline fill="none" stroke="#ffd700" stroke-width="2" points="${points}"/></svg>`;
  }

  // Matchmaking queue class
  function MatchmakingQueue() {
    this.waiting = [];
    this.matchInterval = null;
    this.lastMatchTime = 0;
  }
  MatchmakingQueue.prototype.join = function(player) {
    // Remove player if already in queue
    this.leave(player);
    player.queueJoined = Date.now();
    player.matchRange = 200;
    this.waiting.push(player);
    // Start interval if not started
    if (!this.matchInterval) {
      this.matchInterval = setInterval(this.processQueue.bind(this), 1000);
    }
  };
  MatchmakingQueue.prototype.leave = function(player) {
    this.waiting = this.waiting.filter(p => p.id !== player.id);
  };
  MatchmakingQueue.prototype.processQueue = function() {
    // Look for all pairs in the queue
    if (this.waiting.length < 2) return;
    // Sort by time joined
    this.waiting.sort((a, b) => (a.queueJoined||0)-(b.queueJoined||0));
    // Try to match all possible pairs
    let used = new Set();
    for(let i=0;i<this.waiting.length;i++){
      if(used.has(this.waiting[i].id)) continue;
      let p = this.waiting[i];
      let now = Date.now();
      let waitTime = Math.floor((now - p.queueJoined) / 1000);
      if (waitTime >= 60 && p.matchRange < 1000) {
        p.matchRange += 200; // expand after 60s
      }
      for(let j=i+1;j<this.waiting.length;j++){
        if(used.has(this.waiting[j].id)) continue;
        let q = this.waiting[j];
        // Only match if abs(elo diff) <= both players' matchRange
        let diff = Math.abs(p.rating - q.rating);
        let reqRange = Math.min(p.matchRange, q.matchRange);
        if(diff <= reqRange){
          // Matched!
          used.add(p.id); used.add(q.id);
          this.onMatch(p, q);
          break;
        }
      }
    }
    // Remove matched
    this.waiting = this.waiting.filter(p=>!used.has(p.id));
    // Cleanup interval if queue empty
    if(this.waiting.length<2 && this.matchInterval){
      clearInterval(this.matchInterval);
      this.matchInterval=null;
    }
  };
  MatchmakingQueue.prototype.onMatch = function(p1, p2) {
    // Trigger game start (stub: user should override)
    if(typeof this.matchCallback==='function') this.matchCallback(p1, p2);
  };
  MatchmakingQueue.prototype.setMatchCallback = function(fn) {
    this.matchCallback = fn;
  };

  // Export to global (browser or Node)
  if (typeof window !== 'undefined') {
    window.MatchmakingQueue = MatchmakingQueue;
    window.EloUtils = { expectedScore: expectedScore, computeElo: computeElo, getKFactor: getKFactor, renderRatingHistory: renderRatingHistory };
  } else if (typeof global !== 'undefined') {
    global.MatchmakingQueue = MatchmakingQueue;
    global.EloUtils = { expectedScore: expectedScore, computeElo: computeElo, getKFactor: getKFactor, renderRatingHistory: renderRatingHistory };
    if (typeof module !== 'undefined') module.exports = {
      MatchmakingQueue: MatchmakingQueue,
      EloUtils: { expectedScore: expectedScore, computeElo: computeElo, getKFactor: getKFactor, renderRatingHistory: renderRatingHistory }
    };
  }
})(typeof window !== 'undefined' ? window : global);
