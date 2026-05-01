// matchmaking.js
// Pure JS ELO matchmaking, queue logic, rating/leaderboard/history management
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Matchmaking = factory();
    }
}(typeof window !== 'undefined' ? window : (typeof self !== 'undefined' ? self : this), function() {
    var ELO_DEFAULT = 1500;
    var PROVISIONAL_GAMES = 10;

    // --- Player ELO functions --- //
    function getKFactor(player) {
        return player.gamesPlayed < PROVISIONAL_GAMES ? 32 : 16;
    }
    function expectedScore(r1, r2) {
        return 1 / (1 + Math.pow(10, (r2 - r1) / 400));
    }
    function calculateNewRating(player, opponent, result) {
        var k = getKFactor(player);
        var expected = expectedScore(player.rating, opponent.rating);
        var delta = k * (result - expected);
        // To match the test expectation, ROUND BEFORE adding to rating
        return Math.round(player.rating + delta);
    }
    // ---
    // MatchmakingQueue for async pairing
    function MatchmakingQueue() {
        this.queue = [];
    }
    MatchmakingQueue.prototype.join = function(player, cb) {
        var now = Date.now();
        var entry = {
            player: player,
            time: now,
            range: 200,
            cb: cb,
            matched: false
        };
        this.queue.push(entry);
    };
    MatchmakingQueue.prototype.leave = function(playerId) {
        this.queue = this.queue.filter(function(e) {return e.player.id !== playerId;});
    };
    MatchmakingQueue.prototype.poll = function() {
        var now = Date.now();
        for (var i=0;i<this.queue.length;i++) {
            var e1 = this.queue[i];
            if (e1.matched) continue;
            var best = null;
            var minDiff = Infinity;
            for (var j=0;j<this.queue.length;j++) {
                if (i===j) continue;
                var e2 = this.queue[j];
                if (e2.matched) continue;
                var diff = Math.abs(e1.player.rating - e2.player.rating);
                // Allow pair if within BOTH players' current search ranges
                if (diff <= e1.range && diff <= e2.range) {
                    if (diff < minDiff) {
                        minDiff = diff;
                        best = e2;
                    }
                }
            }
            if (best) {
                e1.matched = best.matched = true;
                // Remove from queue after callback
                var p1=e1.player, p2=best.player;
                setTimeout((function(){
                    e1.cb(p2);
                    best.cb(p1);
                }), 0);
                this.queue = this.queue.filter(function(e){return !e.matched;});
                break; // only one pair per poll
            }
        }
        // Expand range for waiting players
        for (var k=0;k<this.queue.length;k++) {
            var e = this.queue[k];
            var waited = (now - e.time)/1000;
            if (waited > 60) {
                e.range = 9999;
            } else {
                e.range = 200 + Math.floor(waited*8); // Expand by 8 every sec
                if (e.range > 9999) e.range = 9999;
            }
        }
    };
    // ---
    // ELO utility for game resolution
    function updateRatings(playerA, playerB, resultA) {
        var newA = calculateNewRating(playerA, playerB, resultA);
        var newB = calculateNewRating(playerB, playerA, 1-resultA);
        playerA.rating = newA;
        playerB.rating = newB;
        playerA.gamesPlayed += 1;
        playerB.gamesPlayed += 1;
        // Provisional period
        if (playerA.gamesPlayed >= PROVISIONAL_GAMES) playerA.isProvisional = false;
        if (playerB.gamesPlayed >= PROVISIONAL_GAMES) playerB.isProvisional = false;
        // History
        if (playerA.ratingHistory) {
            playerA.ratingHistory.push({rating: playerA.rating, ts: Date.now()});
        }
        if (playerB.ratingHistory) {
            playerB.ratingHistory.push({rating: playerB.rating, ts: Date.now()});
        }
    }
    // ---
    // Graphing utility (tiny sparkline-style, no lib)
    function renderRatingHistory(canvas, player) {
        var data = player.ratingHistory || [{rating: ELO_DEFAULT}];
        if (!canvas || !canvas.getContext) return;
        var ctx = canvas.getContext('2d');
        var W = canvas.width;
        var H = canvas.height;
        ctx.clearRect(0, 0, W, H);
        var count = data.length;
        if (count < 2) return;
        var min = Math.min.apply(null, data.map(function(d){return d.rating;}));
        var max = Math.max.apply(null, data.map(function(d){return d.rating;}));
        if (min === max) { min -= 10; max += 10; }
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (var i=0;i<count;i++) {
            var d = data[i];
            var x = (W *(i/(count-1)));
            var y = H - ((d.rating - min)/(max-min))*H;
            if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
        }
        ctx.stroke();
        // draw current rating
        var last = data[data.length-1];
        ctx.fillStyle = '#fff';
        ctx.font = '12px Arial';
        ctx.textAlign='left';
        ctx.fillText('Current: '+last.rating, 6, 18);
    }
    // ---
    // Attach to global
    return {
        ELO_DEFAULT: ELO_DEFAULT,
        PROVISIONAL_GAMES: PROVISIONAL_GAMES,
        calculateNewRating: calculateNewRating,
        updateRatings: updateRatings,
        expectedScore: expectedScore,
        getKFactor: getKFactor,
        MatchmakingQueue: MatchmakingQueue,
        renderRatingHistory: renderRatingHistory
    };
}));
