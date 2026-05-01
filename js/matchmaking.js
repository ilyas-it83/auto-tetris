// matchmaking.js
// Implements ELO matchmaking, rating history, leaderboards, queue
(function(global){
// ELO Calculation
function calculateExpected(playerELO, opponentELO) {
    return 1 / (1 + Math.pow(10, (opponentELO - playerELO) / 400));
}
function getKFactor(gamesPlayed) {
    return gamesPlayed < 10 ? 32 : 16;
}
function updateELO(player, opponent, playerWin) {
    var expected = calculateExpected(player.rating, opponent.rating);
    var actual = playerWin ? 1 : 0;
    var k = getKFactor(player.gamesPlayed);
    var prevRating = player.rating;
    // Defensive: parseInt to avoid NaN propagation
    if (typeof player.rating !== 'number') player.rating = parseInt(player.rating)||1500;
    if (typeof opponent.rating !== 'number') opponent.rating = parseInt(opponent.rating)||1500;
    if (typeof player.gamesPlayed !== 'number') player.gamesPlayed = parseInt(player.gamesPlayed)||0;
    var newRating = Math.round(player.rating + k * (actual - expected));
    var provisional = player.gamesPlayed < 10;
    player.rating = newRating;
    player.gamesPlayed++;
    player.isProvisional = player.gamesPlayed < 10;
    if (!player.ratingHistory) player.ratingHistory = [];
    player.ratingHistory.push({rating: player.rating, time: Date.now()});
    if (!player.matchHistory) player.matchHistory = [];
    player.matchHistory.push({
        opponentName: opponent.name,
        opponentId: opponent.id,
        previousRating: prevRating,
        win: playerWin,
        opponentRating: opponent.rating,
        time: Date.now()
    });
    return newRating;
}
// Players are matched within a given ELO range
function MatchmakingQueue() {
    this.players = [];
    this.waiting = [];
}
MatchmakingQueue.prototype.joinQueue = function(player) {
    // Remove if already in queue
    this.waiting = this.waiting.filter(function(p){ return p.id!==player.id; });
    player.queueStart = Date.now();
    this.waiting.push(player);
};
MatchmakingQueue.prototype.leaveQueue = function(player) {
    this.waiting = this.waiting.filter(function(p){ return p.id !== player.id; });
};
MatchmakingQueue.prototype.findMatch = function(player) {
    var now = Date.now();
    var waitTime = Math.max(0, Math.min((now - (player.queueStart||now))/1000, 60));
    var eloRange = 200 + Math.floor((waitTime / 60) * 400); // Expand up to 600 max; starts at 200
    for(var i=0;i<this.waiting.length;i++){
        var other = this.waiting[i];
        if(!other || !other.id || other.id===player.id) continue;
        // Defensive: parseInt for ratings
        var pr = typeof player.rating==='number' ? player.rating : parseInt(player.rating)||1500;
        var or = typeof other.rating==='number' ? other.rating : parseInt(other.rating)||1500;
        var diff = Math.abs(pr - or);
        if(diff <= eloRange) {
            // Found match
            this.leaveQueue(player);
            this.leaveQueue(other);
            return [player, other];
        }
    }
    return null;
};
MatchmakingQueue.prototype.tickQueue = function() {
    var waitingSnapshot = this.waiting.slice();
    for(var i=0;i<waitingSnapshot.length;i++){
        var p = waitingSnapshot[i];
        var match = this.findMatch(p);
        if(match) {
            // signal game start
            if(typeof window !== 'undefined' && window.startMatchGame) {
                window.startMatchGame(match[0], match[1]);
            } else if (typeof global !== 'undefined' && global.startMatchGame) {
                global.startMatchGame(match[0], match[1]);
            }
        }
    }
};
global.calculateExpected = calculateExpected;
global.updateELO = updateELO;
global.MatchmakingQueue = MatchmakingQueue;
global.getKFactor = getKFactor;
// Leaderboard logic is already in main.js
// Utility for rating graph
function renderRatingGraph(player) {
    if(typeof document==='undefined') return;
    var div = document.getElementById('rating-graph-panel');
    if (!div) {
        div = document.createElement('div');
        div.id = 'rating-graph-panel';
        div.className = 'rating-graph-panel';
        document.body.appendChild(div);
    }
    var w = 350, h = 120;
    var canvas = div.querySelector('canvas');
    if (!canvas) {
        canvas = document.createElement('canvas');
        div.appendChild(canvas);
    }
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle = '#222';
    ctx.fillRect(0,0,w,h);
    if (!player.ratingHistory || player.ratingHistory.length < 1) return;
    var ratings = player.ratingHistory.map(function(r){ return typeof r.rating === 'number' ? r.rating : parseInt(r.rating)||1500; });
    var minR = Math.min.apply(null, ratings);
    var maxR = Math.max.apply(null, ratings);
    var yMin = Math.max(1000,minR-100);
    var yMax = Math.min(2400,maxR+100);
    ctx.strokeStyle = '#ff0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    var step = ratings.length > 1 ? w/(ratings.length-1) : w;
    for(var i=0;i<ratings.length;i++) {
        var x = i*step;
        var y = h - ((ratings[i]-yMin)/(yMax-yMin))*h;
        if(i===0)ctx.moveTo(x,y);
        else ctx.lineTo(x,y);
    }
    ctx.stroke();
    ctx.fillStyle='#fff';
    ctx.font='12px Arial';
    ctx.fillText('Rating history',5,15);
    ctx.fillText('Current: '+ratings[ratings.length-1],5,h-5);
}
global.renderRatingGraph = renderRatingGraph;
})(typeof window!=='undefined'?window:(typeof global!=='undefined'?global:this));
