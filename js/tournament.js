// tournament.js
// Pure vanilla JS, all in-browser, no dependencies

(function(global) {

// Utilities
function shuffle(array) {
    // Fisher-Yates shuffle
    let arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function generateSeededOrder(players, getEloFn) {
    // Descending ELO order
    return players.slice().sort(function(a, b) { return getEloFn(b) - getEloFn(a); });
}

function nextPowerOfTwo(n) {
    if (n <= 8) return 8;
    if (n <= 16) return 16;
    if (n <= 32) return 32;
    return Math.pow(2, Math.ceil(Math.log2(n)));
}

function formatDate(date) {
    // Returns YYYY-MM-DD HH:MM
    var d = new Date(date);
    return d.getFullYear() + '-' +
        String(d.getMonth()+1).padStart(2,'0') + '-' +
        String(d.getDate()).padStart(2,'0') + ' ' +
        String(d.getHours()).padStart(2,'0') + ':' +
        String(d.getMinutes()).padStart(2,'0');
}

/*
Bracket node:
{
    round: 1,
    matchIdx: 0,
    players: [Player, Player],
    scheduledAt: Date,
    bestOf: 3,
    scores: [0, 0],
    winnerIdx: null,
    state: 'pending'|'active'|'done',
    id: matchId,
    parent: null | BracketNode,
    children: [BracketNode] (for tree)
}
*/

function BracketNode(round, matchIdx, players, options) {
    this.round = round;
    this.matchIdx = matchIdx;
    this.players = players.slice();
    this.scheduledAt = options && options.scheduledAt ? options.scheduledAt : null;
    this.bestOf = options && options.bestOf ? options.bestOf : 3;
    this.scores = [0,0];
    this.winnerIdx = null; // 0 or 1
    this.state = 'pending';
    this.id = 'r'+round+'m'+matchIdx+'_'+Date.now()+Math.floor(Math.random()*10000);
    this.parent = null;
    this.children = [];
    this.replayLinks = ['', '']; // Default
}

BracketNode.prototype.setScore = function(playerIdx, score) {
    this.scores[playerIdx] = score;
};
BracketNode.prototype.setReplayLink = function(playerIdx, url) {
    this.replayLinks[playerIdx] = url;
};
BracketNode.prototype.declareWinner = function(winnerIdx) {
    this.winnerIdx = winnerIdx;
    this.state = 'done';
};
BracketNode.prototype.getWinner = function() {
    if (this.winnerIdx === null) return null;
    // If a player is BYE, treat the non-BYE as the winner even if scores weren't set.
    if (this.players[this.winnerIdx] && this.players[this.winnerIdx].id && String(this.players[this.winnerIdx].id).indexOf('bye_') === 0) {
        // BYE can't win, so give point to other player if possible
        let otherIdx = this.winnerIdx === 0 ? 1 : 0;
        if (this.players[otherIdx] && this.players[otherIdx].id && String(this.players[otherIdx].id).indexOf('bye_') !== 0) {
            return this.players[otherIdx];
        }
    }
    return this.players[this.winnerIdx];
};
BracketNode.prototype.isFinished = function() {
    // If any player is BYE, match is finished automatically (other player wins)
    if (this.players[0] && this.players[0].id && String(this.players[0].id).indexOf('bye_') === 0 && this.players[1] && this.players[1].id && String(this.players[1].id).indexOf('bye_') !== 0) {
        return true;
    }
    if (this.players[1] && this.players[1].id && String(this.players[1].id).indexOf('bye_') === 0 && this.players[0] && this.players[0].id && String(this.players[0].id).indexOf('bye_') !== 0) {
        return true;
    }
    return this.state === 'done' && this.winnerIdx !== null;
};

function Tournament(options) {
    // Options: {players: [Player], bestOf: 3|5, admin: Player}
    this.players = options.players.slice();
    this.bestOf = options.bestOf || 3;
    this.admin = options.admin;
    this.name = options.name || ('Tetris Tournament '+formatDate(Date.now()));
    this.stats = {
        startedAt: Date.now(),
        completedAt: null,
        champion: null,
        championsCelebrated: false
    };
    this.bracket = [];
    this.activeMatches = [];
    this.rounds = [];
    this.state = 'pending'; // 'pending', 'active', 'done'
    this.matchSchedule = [];
    this.resultsHistory = [];
    this.seededOrder = generateSeededOrder(this.players, function(p){return p.rating || 1200;});
    this.visualTree = null; // For renderer

    this.initBracket();
}

Tournament.prototype.initBracket = function() {
    // Single-elimination
    var size = nextPowerOfTwo(this.players.length);
    var numPlayers = this.players.length;
    var byes = size - numPlayers;
    var seeds = this.seededOrder.slice(0, numPlayers);
    // Fill up bracket with byes
    while (seeds.length < size) {
        seeds.push({name: 'BYE', rating: 0, id: 'bye_'+(seeds.length+1)});
    }
    // First round matches
    this.rounds = [];
    var round1 = [];
    var idx = 0;
    for(var i=0;i<size;i+=2) {
        var pA = seeds[i];
        var pB = seeds[i+1];
        var node = new BracketNode(1, idx, [pA,pB], {bestOf: this.bestOf });

        // Handle BYE: if one is BYE, set winnerIdx and state immediately
        if (pA.id && String(pA.id).indexOf('bye_') === 0 && (!pB.id || String(pB.id).indexOf('bye_') !== 0)) {
            node.winnerIdx = 1;
            node.state = 'done';
        }
        if (pB.id && String(pB.id).indexOf('bye_') === 0 && (!pA.id || String(pA.id).indexOf('bye_') !== 0)) {
            node.winnerIdx = 0;
            node.state = 'done';
        }
        if (pA.id && String(pA.id).indexOf('bye_') === 0 && pB.id && String(pB.id).indexOf('bye_') === 0) {
            // Two byes, should not happen, but avoid crash
            node.winnerIdx = 0; // arbitrary
            node.state = 'done';
        }
        round1.push(node);
        idx++;
    }
    this.rounds.push(round1);

    // Build bracket tree
    var prevRound = round1;
    var roundNum = 2;
    while(prevRound.length > 1) {
        var nextRound = [];
        for(var i=0;i<prevRound.length;i+=2) {
            var node = new BracketNode(roundNum, Math.floor(i/2), [null, null], {bestOf: this.bestOf });
            // Parent links
            prevRound[i].parent = node;
            if((i+1)<prevRound.length) prevRound[i+1].parent = node;
            node.children = [prevRound[i]];
            if ((i+1) < prevRound.length) node.children.push(prevRound[i+1]);
            nextRound.push(node);
        }
        this.rounds.push(nextRound);
        prevRound = nextRound;
        roundNum++;
    }
    this.bracket = this.rounds[0];
    this.state = 'active';
};

Tournament.prototype.scheduleMatches = function() {
    // Schedule: for each match, set scheduledAt
    for (var r = 0; r < this.rounds.length; r++) {
        for (var m = 0; m < this.rounds[r].length; m++) {
            var node = this.rounds[r][m];
            node.scheduledAt = Date.now() + (r * 60 * 60 * 1000) + (m * 10 * 60 * 1000); // staggered
            node.state = (r === 0 && (!node.winnerIdx || node.state !== 'done')) ? 'active' : node.state; // Do not overwrite finished BYE matches
        }
    }
};

Tournament.prototype.getCurrentRound = function() {
    for(var r=0;r<this.rounds.length;r++) {
        var unfinished = this.rounds[r].filter(function(n){return !n.isFinished();});
        if (unfinished.length > 0) return r+1;
    }
    return this.rounds.length;
};

Tournament.prototype.advanceBracket = function() {
    // Advance BYE matches automatically in next rounds
    var madeProgress = false;
    for (var round = 0; round < this.rounds.length; round++) {
        for (var i = 0; i < this.rounds[round].length; i++) {
            var node = this.rounds[round][i];
            if (node.state !== 'done') {
                if (node.players[0] && node.players[0].id && String(node.players[0].id).indexOf('bye_') === 0 && node.players[1] && node.players[1].id && String(node.players[1].id).indexOf('bye_') !== 0) {
                    node.winnerIdx = 1;
                    node.state = 'done';
                    madeProgress = true;
                } else if (node.players[1] && node.players[1].id && String(node.players[1].id).indexOf('bye_') === 0 && node.players[0] && node.players[0].id && String(node.players[0].id).indexOf('bye_') !== 0) {
                    node.winnerIdx = 0;
                    node.state = 'done';
                    madeProgress = true;
                } else if (node.players[0] && node.players[0].id && String(node.players[0].id).indexOf('bye_') === 0 && node.players[1] && node.players[1].id && String(node.players[1].id).indexOf('bye_') === 0) {
                    node.winnerIdx = 0;
                    node.state = 'done';
                    madeProgress = true;
                }
            }
        }
    }
    // After BYEs, propagate normal wins
    for(var round=0;round<this.rounds.length-1;round++) {
        for(var i=0;i<this.rounds[round].length;i++) {
            var node = this.rounds[round][i];

            if(node.isFinished() && node.parent) {
                var winner = node.getWinner();
                if(!winner) continue;

                if(!node.parent.players[0]) {
                    node.parent.players[0] = winner;
                } else if(!node.parent.players[1]) {
                    node.parent.players[1] = winner;
                }
                // If both players filled, parent match can be activated and scheduled if not done
                if(node.parent.players[0] && node.parent.players[1] && node.parent.state === 'pending') {
                    node.parent.state = 'active';
                    node.parent.scheduledAt = Date.now();
                }
            }
        }
    }
    // Check if tournament finished
    var finalRound = this.rounds[this.rounds.length-1];
    if(finalRound.length === 1 && finalRound[0].isFinished()) {
        this.state = 'done';
        this.stats.completedAt = Date.now();
        this.stats.champion = finalRound[0].getWinner();
        this.resultsHistory.push({
            champion: this.stats.champion,
            name: this.name,
            completedAt: this.stats.completedAt,
            startedAt: this.stats.startedAt
        });
    }
};

Tournament.prototype.visualizeBracket = function(containerId) {
    // Visual bracket display as SVG tree
    if(typeof document === 'undefined') return;
    var container = document.getElementById(containerId);
    if(!container) return;
    // Clear
    container.innerHTML = '';
    // Compute SVG size
    var rounds = this.rounds.length;
    var matchesPerRound = this.rounds[0].length;
    var width = 240 + (rounds * 140);
    var height = Math.max(matchesPerRound * 70, 300);
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.style.background='rgba(0,0,0,0.04)';
    svg.style.borderRadius='7px';
    svg.style.boxShadow='0 2px 12px rgba(0,0,0,0.14)';
    var nodeY = {};
    // Draw bracket
    for(var r=0;r<rounds;r++) {
        for(var m=0;m<this.rounds[r].length;m++) {
            var node = this.rounds[r][m];
            var x = r*140 + 60;
            var y = m*(height/(this.rounds[r].length))+35;
            nodeY[node.id] = y;
            // Rectangle
            var rect = document.createElementNS('http://www.w3.org/2000/svg','rect');
            rect.setAttribute('x', x);
            rect.setAttribute('y', y);
            rect.setAttribute('width', 120);
            rect.setAttribute('height',35);
            rect.setAttribute('rx',7);
            rect.setAttribute('fill', node.state==='done'?'#71fca3': node.state==='active'?'#fffdd0':'#eee');
            rect.setAttribute('stroke', '#764ba2');
            svg.appendChild(rect);
            // Text players
            var text = document.createElementNS('http://www.w3.org/2000/svg','text');
            text.setAttribute('x', x+12);
            text.setAttribute('y', y+15);
            text.setAttribute('font-size', '14');
            text.setAttribute('fill', '#333');
            text.setAttribute('font-family', 'Arial');
            text.textContent = (node.players[0] ? node.players[0].name : '--');
            svg.appendChild(text);
            var text2 = document.createElementNS('http://www.w3.org/2000/svg','text');
            text2.setAttribute('x', x+12);
            text2.setAttribute('y', y+33);
            text2.setAttribute('font-size', '14');
            text2.setAttribute('fill', '#333');
            text2.setAttribute('font-family', 'Arial');
            text2.textContent = (node.players[1] ? node.players[1].name : '--');
            svg.appendChild(text2);

            // Champion celebration
            if(this.state==='done' && r===rounds-1 && m===0 && this.stats.champion && !this.stats.championsCelebrated) {
                var crown = document.createElementNS('http://www.w3.org/2000/svg','text');
                crown.setAttribute('x', x+100);
                crown.setAttribute('y', y+20);
                crown.setAttribute('font-size','22');
                crown.setAttribute('fill','#ffd700');
                crown.setAttribute('font-family','Arial');
                crown.textContent='\ud83d\udc51';
                svg.appendChild(crown);
                this.stats.championsCelebrated=true;
            }
        }
    }
    // Draw connect lines
    for(var r=1; r<rounds; r++) {
        for(var m=0;m<this.rounds[r].length;m++) {
            var parent = this.rounds[r][m];
            for(var c=0; c<parent.children.length; c++) {
                var child = parent.children[c];
                var x1 = (r-1)*140 + 180;
                var y1 = nodeY[child.id] + 17;
                var x2 = r*140 + 60;
                var y2 = nodeY[parent.id]+18;
                var line = document.createElementNS('http://www.w3.org/2000/svg','line');
                line.setAttribute('x1', x1);
                line.setAttribute('y1', y1);
                line.setAttribute('x2', x2);
                line.setAttribute('y2', y2);
                line.setAttribute('stroke','#764ba2');
                line.setAttribute('stroke-width','3');
                svg.appendChild(line);
            }
        }
    }
    container.appendChild(svg);
    this.visualTree = svg;
};

Tournament.prototype.showAdminControls = function(containerId) {
    if(typeof document === 'undefined') return;
    var container = document.getElementById(containerId);
    if(!container) return;
    container.innerHTML = '';
    var panel = document.createElement('div');
    panel.className = 'tournament-admin-panel';
    panel.style.padding='10px';
    panel.innerHTML = '
        <b>Admin Controls</b><br><br>
        <button id="tourney-advance-btn">Advance Bracket</button>
        <button id="tourney-reset-btn">Reset Tournament</button>
        <button id="tourney-history-btn">View Results History</button>
    ';
    container.appendChild(panel);
    document.getElementById('tourney-advance-btn').onclick = ()=>{this.advanceBracket(); this.visualizeBracket('bracket-panel');};
    document.getElementById('tourney-reset-btn').onclick = ()=>{this.resetTournament();};
    document.getElementById('tourney-history-btn').onclick = ()=>{this.showResultsHistory('bracket-panel');};
};

Tournament.prototype.showResultsHistory = function(containerId) {
    if(typeof document === 'undefined') return;
    var container = document.getElementById(containerId);
    if(!container) return;
    container.innerHTML = '<b>Tournament Results History</b><br>';
    if(this.resultsHistory.length === 0) {
        container.innerHTML += '<div>No tournaments completed yet.</div>';
        return;
    }
    var tbl = '<table style="width:100%;margin-top:8px;font-size:15px;background:#fffdd0;color:#333"><tr><th>Name</th><th>Champion</th><th>Completed</th></tr>';
    for(var i=0;i<this.resultsHistory.length;i++) {
        var h = this.resultsHistory[i];
        tbl += '<tr><td>' + h.name + '</td><td>' + (h.champion && h.champion.name ? h.champion.name : '--') + '</td><td>' + formatDate(h.completedAt) + '</td></tr>';
    }
    tbl += '</table>';
    container.innerHTML += tbl;
};

Tournament.prototype.resetTournament = function() {
    this.state = 'pending';
    this.stats.championsCelebrated = false;
    this.initBracket();
    this.scheduleMatches();
    this.visualizeBracket('bracket-panel');
};

Tournament.prototype.showStatistics = function(containerId) {
    if(typeof document === 'undefined') return;
    var container = document.getElementById(containerId);
    if(!container) return;
    container.innerHTML = '<b>Tournament Statistics</b><br>';
    if(!this.stats.completedAt) {
        container.innerHTML += '<div>Tournament is ongoing.</div>';
        return;
    }
    var totMatches = this.rounds.reduce(function(acc,r){return acc + r.length;},0);
    container.innerHTML += '<div>Total matches: ' + totMatches + '</div>';
    container.innerHTML += '<div>Champion: <span style=\'color:#ffd700;font-weight:bold\'>' + (this.stats.champion && this.stats.champion.name ? this.stats.champion.name : '--') + '</span> \ud83d\udc51</div>';
    container.innerHTML += '<div>Started: ' + formatDate(this.stats.startedAt) + '</div>';
    container.innerHTML += '<div>Completed: ' + formatDate(this.stats.completedAt) + '</div>';
    // Additional stats: total games, replay links etc.
};

Tournament.prototype.getAllReplayLinks = function() {
    // Collate all replay links
    var links = [];
    for(var r=0;r<this.rounds.length;r++) {
        for(var m=0;m<this.rounds[r].length;m++) {
            var node = this.rounds[r][m];
            if(node.replayLinks && node.replayLinks[0]) links.push(node.replayLinks[0]);
            if(node.replayLinks && node.replayLinks[1]) links.push(node.replayLinks[1]);
        }
    }
    return links;
};

// Export
if(typeof window!=='undefined') {
    window.Tournament = Tournament;
    window.BracketNode = BracketNode;
    // Legacy compat
    global.Tournament = Tournament;
    global.BracketNode = BracketNode;
}
else if(typeof module!=='undefined' && module.exports) {
    module.exports={Tournament: Tournament, BracketNode: BracketNode};
}

})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
