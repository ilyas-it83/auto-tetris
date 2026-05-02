// tournament.js
(function(root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Tournament = factory();
  }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function() {
  // Utilities
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function sortByELO(arr) {
    return arr.slice().sort(function(a, b) {
      return b.rating - a.rating;
    });
  }

  // Bracket node
  function MatchNode(opts) {
    opts = opts || {};
    this.id = opts.id;
    this.round = opts.round;
    this.playerA = opts.playerA || null;
    this.playerB = opts.playerB || null;
    this.winner = null;
    this.bestOf = opts.bestOf || 3;
    this.scores = {A: 0, B: 0};
    this.finished = false;
    this.previousA = opts.previousA || null; // previous MatchNode producing playerA
    this.previousB = opts.previousB || null; // previous MatchNode producing playerB
    this.next = null;
    this.replayLink = null;
    this.stats = null;
  }

  // Main Tournament class
  function Tournament(options) {
    options = options || {};
    this.players = options.players || [];
    this.mode = options.mode || 'single'; // single-elim only
    this.bestOf = options.bestOf || 3;
    this.bracket = [];
    this.matches = [];
    this.matchMap = {}; // id => MatchNode
    this.currentRound = 1;
    this.history = options.history || [];
    this.advancementCb = options.advancementCb || function(){};
    this.completed = false;
    this.champion = null;
    this.stats = {};

    this.generateBracket();
    this._autoAdvanceByes(); // Always auto-advance BYEs on init
  }

  Tournament.prototype.generateBracket = function() {
    let numPlayers = this.players.length;
    let sizes = [8, 16, 32];
    let bracketSize = sizes.find(function(sz){ return sz >= numPlayers; }) || 8;
    // Seed by ELO rating
    let seeded = sortByELO(this.players);
    // Pad with BYEs
    while (seeded.length < bracketSize) {
      seeded.push({id: 'BYE', name: 'BYE', rating: 0});
    }
    let matches = [];
    let matchId = 1;
    let curPlayers = seeded;
    let round = 1;
    let roundMatches = [];
    // First round: build matches
    for (let i = 0; i < bracketSize; i += 2) {
      let m = new MatchNode({
        id: 'M' + (matchId++),
        round: round,
        playerA: curPlayers[i],
        playerB: curPlayers[i + 1],
        bestOf: this.bestOf
      });
      roundMatches.push(m);
    }
    matches.push(roundMatches);
    // Next rounds (build bracket tree)
    let prevMatches = roundMatches;
    while (prevMatches.length > 1) {
      let nextMatches = [];
      round++;
      for (let i = 0; i < prevMatches.length; i += 2) {
        let m = new MatchNode({
          id: 'M' + (matchId++),
          round: round,
          bestOf: this.bestOf,
          previousA: prevMatches[i],
          previousB: prevMatches[i + 1]
        });
        prevMatches[i].next = m;
        prevMatches[i + 1].next = m;
        nextMatches.push(m);
      }
      matches.push(nextMatches);
      prevMatches = nextMatches;
    }
    // Flatten to a list and id map
    this.bracket = matches;
    this.matches = [].concat.apply([], matches); // flatten
    this.matchMap = {};
    for (let m of this.matches) {
      this.matchMap[m.id] = m;
    }
    this.completed = false;
    this.champion = null;
  };

  // Auto-advance all matches in the bracket where BYEs are present as a player slot.
  Tournament.prototype._autoAdvanceByes = function() {
    let changed = true;
    while (changed) {
      changed = false;
      for (let r = 0; r < this.bracket.length; ++r) {
        let roundMatches = this.bracket[r];
        for (let m of roundMatches) {
          if (!m.finished) {
            // If one player is BYE and the other is not, auto-advance
            let playerAisBye = m.playerA && m.playerA.id === 'BYE';
            let playerBisBye = m.playerB && m.playerB.id === 'BYE';
            let onlyA = (!playerAisBye && playerBisBye);
            let onlyB = (playerAisBye && !playerBisBye);
            if (onlyA || onlyB) {
              // Pick the side with a real player
              let winnerSide = onlyA ? 'A' : 'B';
              // Use advanceMatch (marks match finished, sets winner, propagates up)
              this.advanceMatch(m.id, winnerSide);
              changed = true;
            }
          }
        }
      }
    }
    // If last match is an artificial BYE (which can happen with power-of-2 minus 1 players), auto-complete
    for (let r = 0; r < this.bracket.length; ++r) {
      for (let m of this.bracket[r]) {
        if (!m.finished && m.playerA && m.playerB && m.playerA.id === 'BYE' && m.playerB.id === 'BYE') {
          // No actual participants, just mark as finished with no winner
          m.finished = true;
          m.winner = null;
        }
      }
    }
    // If with all BYEs advanced the bracket is finished, set champion
    let lastMatches = this.bracket[this.bracket.length - 1];
    if (lastMatches && lastMatches.length === 1 && lastMatches[0].finished && lastMatches[0].winner && !this.completed) {
      this.completed = true;
      this.champion = lastMatches[0].winner;
      this.history.push(this.toSummary());
    }
  };

  // Find next match ready to play (must have 2 non-BYE players and not finished)
  Tournament.prototype.getNextPendingMatch = function() {
    for (let r = 0; r < this.bracket.length; ++r) {
      let roundMatches = this.bracket[r];
      for (let m of roundMatches) {
        if (!m.finished && m.playerA && m.playerB && m.playerA.id !== 'BYE' && m.playerB.id !== 'BYE') {
          return m;
        }
      }
    }
    return null;
  };

  Tournament.prototype.isFinalMatch = function(match) {
    return this.bracket.length && this.bracket[this.bracket.length - 1].indexOf(match) >= 0;
  };

  // winnerSide: 'A' or 'B'
  Tournament.prototype.advanceMatch = function(matchId, winnerSide, replayUrl, stats) {
    var match = this.matchMap[matchId];
    if (!match || match.finished) return;
    if (winnerSide !== 'A' && winnerSide !== 'B') return;
    match.scores[winnerSide]++;
    // Best-of logic (e.g., best of 3): when one side reaches required number, mark finished
    if (match.scores[winnerSide] >= Math.ceil(match.bestOf / 2)) {
      let winner = winnerSide === 'A' ? match.playerA : match.playerB;
      match.winner = winner;
      match.finished = true;
      match.replayLink = replayUrl || null;
      match.stats = stats || null;
      // Propagate winner to next match node
      if (match.next) {
        if (!match.next.playerA) {
          match.next.playerA = winner;
        } else if (!match.next.playerB) {
          match.next.playerB = winner;
        }
      } else {
        // Tournament winner
        this.completed = true;
        this.champion = winner;
        this.history.push(this.toSummary());
      }
      this.advancementCb(match, winner);
      // If the winner was advanced and the next match is now a BYE, auto-advance recursively
      this._autoAdvanceByes();
    }
  };

  Tournament.prototype.setAdvancementCallback = function(cb) {
    this.advancementCb = cb || function(){};
  };

  Tournament.prototype.reset = function() {
    this.generateBracket();
    this._autoAdvanceByes();
  };

  Tournament.prototype.toSummary = function() {
    return {
      date: new Date().toISOString(),
      bracket: this.matches.map(function(m){
        return {
          id: m.id,
          round: m.round,
          playerA: m.playerA ? m.playerA.name : '',
          playerB: m.playerB ? m.playerB.name : '',
          winner: m.winner ? m.winner.name : '',
          bestOf: m.bestOf,
          scores: m.scores,
          replay: m.replayLink
        };
      }),
      champion: this.champion ? this.champion.name : null
    };
  };

  Tournament.prototype.visualizeBracket = function(domId) {
    if (typeof document === 'undefined') return;
    const dom = document.getElementById(domId);
    if (!dom) return;
    const rounds = this.bracket.length;
    let html = '<div class="tournament-bracket rounds-' + rounds + '">';
    for (let r = 0; r < rounds; ++r) {
      html += '<div class="tb-round"><div class="tb-round-title">Round ' + (r + 1) + '</div>';
      let roundMatches = this.bracket[r];
      for (let mi = 0; mi < roundMatches.length; ++mi) {
        let m = roundMatches[mi];
        let labelA = m.playerA ? m.playerA.name : 'TBD';
        let labelB = m.playerB ? m.playerB.name : 'TBD';
        let status = m.finished ? (m.winner ? m.winner.name + ' wins' : 'Done') : '';
        let scoresA = m.scores.A, scoresB = m.scores.B;
        let replayBtn = m.finished && m.replayLink ? ('<a class="tb-replay" href="' + m.replayLink + '" target="_blank">Replay</a>') : '';
        let isFinal = this.isFinalMatch(m);
        html += '<div class="tb-match' + (isFinal ? ' tb-finals' : '') + '">';
        html += '<div class="tb-player' + (m.winner === m.playerA ? ' tb-winner' : '') + '"><span>' + labelA + '</span><span class="tb-score">' + scoresA + '</span></div>';
        html += '<div class="tb-connector"></div>';
        html += '<div class="tb-player' + (m.winner === m.playerB ? ' tb-winner' : '') + '"><span>' + labelB + '</span><span class="tb-score">' + scoresB + '</span></div>';
        if (status) html += '<div class="tb-status">' + status + '</div>';
        if (replayBtn) html += replayBtn;
        html += '</div>';
      }
      html += '</div>';
    }
    html += '</div>';
    if(this.completed && this.champion){
      html += '<div class="tb-champion"><span>'
        + '\ud83c\udfc6 Champion: <b>'+this.champion.name+'</b> \ud83c\udfc6'
        + '</span></div>';
    }
    dom.innerHTML = html;
  };

  Tournament.prototype.renderAdminPanel = function(domId) {
    if (typeof document === 'undefined') return;
    const dom = document.getElementById(domId);
    if (!dom) return;
    let html = '';
    if (!this.completed) {
      let pending = this.getNextPendingMatch();
      if (pending) {
        html += '<h3>Admin - Resolve Match</h3>';
        html += 'Match: <b>' + pending.playerA.name + '</b> vs <b>' + pending.playerB.name + '</b> (Best of ' + pending.bestOf + ')<br>';
        html += 'Score: <b>' + pending.scores.A + '</b> - <b>' + pending.scores.B + '</b><br>';
        html += '<button onclick="TournamentAdmin_win(\'' + pending.id + '\',\'A\')">A wins</button> ';
        html += '<button onclick="TournamentAdmin_win(\'' + pending.id + '\',\'B\')">B wins</button>';
        html += '<br><small>You can supply replay/stat links after match.</small>';
      } else {
        html += '<div>Waiting for all matches to finish...</div>';
      }
    } else {
      html += '<div>Tournament completed! <b>Champion: ' + (this.champion ? this.champion.name : '') + '</b></div>';
    }
    dom.innerHTML = html;
  };

  Tournament.prototype.showStats = function(domId){
    if (typeof document === 'undefined') return;
    const dom = document.getElementById(domId);
    if (!dom) return;
    let html = '<h3>Tournament History</h3>';
    if (!this.history.length) {
      html += '<div>No past tournaments yet.</div>';
    } else {
      for (let i=0; i<this.history.length; ++i) {
        const h = this.history[i];
        html += '<div class="tb-history-entry"><b>'
          + (h.champion ? ('\ud83c\udfc6 ' + h.champion) : 'Unknown') + '</b>'
          + ', ' + (new Date(h.date)).toLocaleString() + '<br/>';
        html += '<ul>'; 
        for (let j = 0; j < h.bracket.length; ++j) {
          html += '<li>' + h.bracket[j].playerA + ' vs ' + h.bracket[j].playerB + ' | Winner: ' + h.bracket[j].winner + '</li>';
        }
        html += '</ul></div>';
      }
    }
    dom.innerHTML = html;
  };

  // Expose globals for admin controls (for HTML button onclicks)
  if (typeof window !== 'undefined') {
    window.TournamentAdmin_win = function(matchId, winnerSide) {
      if (!window.tournament) return;
      window.tournament.advanceMatch(matchId, winnerSide);
      window.tournament.visualizeBracket('tournament-bracket');
      window.tournament.renderAdminPanel('tournament-admin');
      window.tournament.showStats('tournament-stats');
    };
  }

  return Tournament;
}));
