/* tournament.js - Pure JS Tournament Bracket System (single-elim, best-of-N, ELO seeding, visual tree, admin controls) */
(function(global){
// --- Tournament Data Structures ---
function Tournament(opts) {
    opts = opts || {};
    this.id = 't' + (Date.now() + Math.floor(Math.random()*100000));
    this.name = opts.name || 'Tetris Tournament';
    this.players = opts.players || [];
    this.maxPlayers = opts.maxPlayers || 8; // 8, 16, 32
    this.type = 'single';
    this.matchType = opts.matchType || 3; // best-of-3 (default) or 5
    this.rounds = [];
    this.state = 'open'; // open, seeded, active, completed
    this.winner = null;
    this.history = opts.history || [];
    this.adminMode = false;
    this.matches = [];
    this.stats = {}; // champion, games played etc
    this.createdAt = new Date();
    this.eloSeeding = typeof opts.eloSeeding === 'boolean' ? opts.eloSeeding : true;
}
// --- Player Sorting for Seeding (ELO high first) ---
Tournament.prototype.getSeedOrder = function() {
    // Copy
    var arr = this.players.slice();
    arr.sort(function(a,b){
        return (b.rating||0) - (a.rating||0);
    });
    return arr;
};
// --- Bracket Generation ---
Tournament.prototype.generateBracket = function(){
    var n = this.maxPlayers;
    var seeds = this.getSeedOrder();
    // Fill with BYE if needed
    while(seeds.length < n) seeds.push(null);
    // Generate pairings (Swiss single-elim)
    this.rounds = [];
    var firstRound = [];
    for(var i=0;i<n;i+=2){
        firstRound.push({p1: seeds[i], p2: seeds[i+1],
            matchId:'m1_'+(i/2+1), result: null,
            games: [], round:1, status:'pending', bestOf: this.matchType,
            winner: null, report: null });
    }
    this.rounds.push(firstRound);
    // Generate empty future rounds
    var numRounds = Math.ceil(Math.log2(n));
    var prev = firstRound;
    for(var r=2;r<=numRounds;r++){
        var cr=[];
        for(var j=0;j<prev.length/2;j++){
            cr.push({p1:null,p2:null,matchId:'m'+r+'_'+(j+1),result:null,games:[],round:r,status:'pending',bestOf:this.matchType,winner:null,report:null});
        }
        this.rounds.push(cr);
        prev=cr;
    }
    this.state='seeded';
    this.matches=[];
    for(var k=0;k<this.rounds.length;k++){
      for(var m=0;m<this.rounds[k].length;m++){
        this.matches.push(this.rounds[k][m]);
      }
    }
}
Tournament.prototype.isReady = function(){
    // Can only start with full player slots
    return this.players.length === this.maxPlayers && this.state==='open';
};
Tournament.prototype.start = function() {
    if(!this.rounds.length) this.generateBracket();
    this.state = 'active';
};
Tournament.prototype.getMatch = function(matchId){
    return this.matches.find(function(m){return m.matchId===matchId;});
};
Tournament.prototype.findNextMatchSlot = function(round, idx){
    // Find the slot in next round for this match
    if (round >= this.rounds.length-1) return null;
    return this.rounds[round+1][Math.floor(idx/2)];
};
Tournament.prototype.submitResult = function(matchId, winner, report){
    var match = this.getMatch(matchId);
    if(!match)return;
    match.result = winner.id;
    match.winner = winner;
    match.report = report||null;
    match.status = 'complete';
    // Advance winner to next round
    var idx = this.rounds[match.round-1].indexOf(match);
    var nextSlot = this.findNextMatchSlot(match.round-1, idx);
    if(nextSlot){
        if(idx%2===0) nextSlot.p1 = winner;
        else nextSlot.p2 = winner;
    } else {
      // Winner is champion
      this.winner = winner;
      this.state='completed';
      this.stats.champion = winner.name;
      this.stats.completedAt = new Date();
    }
};
Tournament.prototype.nextPendingMatches = function(){
    // First unresolved from current round
    for(var r=0;r<this.rounds.length;r++){
      var round=this.rounds[r];
      for(var i=0;i<round.length;i++){
        var m=round[i];
        if(!m.result && m.p1 && m.p2) return m;
      }
    }
    return null;
};
Tournament.prototype.saveToStorage = function(){
    if(typeof localStorage==='object'){
        localStorage.setItem('tournament_'+this.id, JSON.stringify(this));
    }
};
Tournament.prototype.replayLinkForMatch = function(match){
    if(!match || !match.games) return '';
    var lastGame = match.games[match.games.length-1];
    if(!lastGame||!lastGame.replayId) return '';
    return 'javascript:viewReplay("'+lastGame.replayId+'")';
};
Tournament.prototype.statsSummary = function(){
    var played = this.matches.filter(function(m){return m.result}).length;
    var total = this.matches.length;
    return 'Matches: '+played+'/'+total + (this.state==='completed' ? ' | Champion: '+this.winner.name : '');
};
Tournament.prototype.reset = function(){
    this.state='open';
    this.rounds=[];
    this.matches=[];
    this.winner=null;
    this.stats={};
};
Tournament.prototype.playerList = function(){
    return this.players.slice();
};
Tournament.prototype.addPlayer = function(player) {
    if(this.players.length < this.maxPlayers && !this.players.find(function(p){return p.id===player.id;})){
        this.players.push(player);
        return true;
    }
    return false;
};
Tournament.prototype.removePlayer = function(playerId) {
    this.players = this.players.filter(function(p){return p.id!==playerId;});
};
// --- Visual Bracket Rendering ---
function renderBracket(treeId,tournament){
    if(typeof document==='undefined') return;
    var container = document.getElementById(treeId) || document.createElement('div');
    container.id = treeId;
    container.className = 'tournament-bracket-panel';
    document.body.appendChild(container);
    var html = '';
    var numRounds = tournament.rounds.length;
    html += '<h3>' + tournament.name + ' Bracket</h3>';
    html += '<div class="tournament-stats">'+tournament.statsSummary()+'</div>';
    html += '<div class="bracket-tree">';
    for(var r=0;r<numRounds;r++){
      html += '<div class="round round'+(r+1)+'">';
      html += '<div class="round-title">'+((r+1<numRounds)?('Round '+(r+1)):'Final')+'</div>';
      for(var m=0;m<tournament.rounds[r].length;m++){
        var match = tournament.rounds[r][m];
        var p1 = match.p1 ? match.p1.name : 'BYE';
        var p2 = match.p2 ? match.p2.name : 'BYE';
        var winner = match.winner ? match.winner.name : null;
        var matchLabel = 'Match '+match.matchId.split('_').join('-');
        html += '<div class="bracket-match '+(winner?'match-complete':'match-pending')+'">';
        html += '<div class="player p1"'+(winner===p1?' style="font-weight:bold;color:#0fa;"':'')+'>'+p1+'</div>';
        html += '<div class="vs">vs</div>';
        html += '<div class="player p2"'+(winner===p2?' style="font-weight:bold;color:#0fa;"':'')+'>'+p2+'</div>';
        html += '<div class="bestof">(Bo'+match.bestOf+')</div>';
        if(match.result){
          html += '<div class="match-winner">Winner: '+winner+'</div>';
          if(tournament.replayLinkForMatch(match))
            html += '<div class="match-replay"><a href='+tournament.replayLinkForMatch(match)+'>Replay</a></div>';
        }
        html += '</div>';
      }
      html += '</div>';
    }
    html += '</div>';
    // Champion celebration
    if(tournament.state==='completed' && tournament.winner){
      html += '<div class="champion-panel">🏆 <b>Champion:</b> <span class="champion-name">'+tournament.winner.name+'</span> 🏆</div>';
    }
    // Tournament history
    html += '<div class="tournament-history">';
    html+='<h4>Tournament Results History</h4>';
    var prev = getTournamentHistory();
    html+='<ul>';
    for(var i=0;i<prev.length;i++){
      var t=prev[i];
      html+='<li>'+t.name+' ('+t.maxPlayers+'P): <b>'+ (t.winner?t.winner.name:'in progress')+'</b> <span style="font-size:0.85em;color:#ccc">['+(new Date(t.createdAt)).toLocaleDateString()+']</span></li>';
    }
    html+='</ul>';
    html+='</div>';
    // Admin/host controls
    if(tournament.adminMode && tournament.state!=='completed'){
      html += '<div class="admin-controls">';
      if(tournament.state==='open'){
        html+='<button id="bracket-generate-btn">Generate Bracket</button>';
        html+='<button id="bracket-start-btn">Start Tournament</button>';
      }
      if(tournament.state==='active'){
        html+='<button id="bracket-reset-btn">Reset Tournament</button>';
      }
      html += '</div>';
    }
    container.innerHTML = html;
    // Attach admin button events
    setTimeout(function(){ // after HTML attached
      var bgen=document.getElementById('bracket-generate-btn');
      var bstart=document.getElementById('bracket-start-btn');
      var breset=document.getElementById('bracket-reset-btn');
      if(bgen) bgen.onclick=function(){tournament.generateBracket(); renderBracket(treeId,tournament);};
      if(bstart) bstart.onclick=function(){tournament.start(); renderBracket(treeId,tournament);};
      if(breset) breset.onclick=function(){tournament.reset(); renderBracket(treeId,tournament);};
    },10);
}
// --- Match Result Simulation/Reporting for AI games ---
function runAutoMatch(tournament,match,cb){
    // For two AI players, they play best of N (e.g., 2 win first, then 3rd if tied)
    var p1=match.p1,p2=match.p2;
    if(!p1 || !p2) { match.status='bye'; return cb && cb(match); }
    var wins = {p1:0,p2:0}, games=[];
    for(var g=0;g<match.bestOf;g++){
      // Each game, call tetrisAutoPlayMatch (simulate & return winner id)
      var winnerId = tetrisAutoPlayMatch(p1,p2); // must be implemented in main/game engine
      games.push({replayId: createReplayId(p1,p2,match.matchId,g), winnerId:winnerId});
      if(winnerId===p1.id) wins.p1++; else wins.p2++;
      if(wins.p1>=Math.ceil(match.bestOf/2)||wins.p2>=Math.ceil(match.bestOf/2)) break;
    }
    match.games = games;
    var winner = (wins.p1>wins.p2)?p1:p2;
    match.winner = winner;
    match.result = winner.id;
    match.status = 'complete';
    if(cb) cb(match);
}
function runTournament(tournament){
  // Called after start, step through all matches automatically (AI).
  // Only proceeds if tournament.state==='active'
  if(tournament.state!=='active') return;
  var advance=function(){
    var pendingMatch=null;
    for(var r=0;r<tournament.rounds.length;r++){
      var round=tournament.rounds[r];
      for(var i=0;i<round.length;i++){
        var m=round[i];
        if(!m.result && m.p1 && m.p2) { pendingMatch=m; break; }
      }
      if(pendingMatch) break;
    }
    if(pendingMatch){
      runAutoMatch(tournament,pendingMatch,function(match){
        tournament.submitResult(match.matchId, match.winner);
        tournament.saveToStorage();
        renderBracket('tournament-bracket',tournament);
        setTimeout(function(){advance();},500);
      });
    } else {
        // No matches left in active round, tournament may be over
        tournament.state='completed';
        addTournamentToHistory(tournament);
        renderBracket('tournament-bracket',tournament);
    }
  }
  advance();
}
// --- Storage for Tournament History ---
function getTournamentHistory(){
    var arr=[];
    if(typeof localStorage==='object'){
      try{ for(var k in localStorage) {
        if(k.indexOf('tournament_')===0){
          var obj=JSON.parse(localStorage.getItem(k));
          if(obj && obj.state==='completed') arr.push(obj);
        }
      } } catch(e){}
    }
    // Newest first
    arr.sort(function(a,b){return b.createdAt-a.createdAt;});
    return arr.slice(0,10);
}
function addTournamentToHistory(tourn){
    if(typeof localStorage==='object'){
      let arr = getTournamentHistory();
      tourn.history = arr;
      localStorage.setItem('tournament_'+tourn.id, JSON.stringify(tourn));
    }
}
// --- Simple Admin Controls (attach to window for demo) ---
global.Tournament = Tournament;
global.renderBracket = renderBracket;
global.runTournament = runTournament;
global.getTournamentHistory = getTournamentHistory;
// Dummy replay support/AI-vs-AI wrapper for demo
function createReplayId(p1,p2,mid,g){
  return 'r_'+p1.id+'_'+p2.id+'_'+mid+'_'+g+'_'+(Math.random()*1e8|0);
}
global.tetrisAutoPlayMatch = function(p1,p2){
    // This should run two AIs and declare winner (simulate fairness, random for now)
    return Math.random() < 0.5 ? p1.id : p2.id;
};
global.createReplayId=createReplayId;
global.viewReplay=function(id){alert('Replay feature: '+id+' (not implemented)');};
})(typeof window !== 'undefined' ? window : globalThis);
