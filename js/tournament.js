// tournament.js
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        // If running in Node.js, expose as a plain object without requiring js2py or any external modules
        module.exports = factory();
    } else {
        root.Tournament = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function() {
    
    var Tournament = {};

    // Utilities
    function shuffle(arr) {
        for (var i = arr.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
        }
        return arr;
    }
    function deepClone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    // Bracket node (tree structure)
    function BracketNode(round, matchIdx, playerA, playerB) {
        this.round = round;
        this.matchIdx = matchIdx;
        this.playerA = playerA || null;
        this.playerB = playerB || null;
        this.scores = [];
        this.status = 'pending'; // pending, playing, completed
        this.winner = null;
        this.replays = [];
        this.next = null; // pointer in the tree
    }

    // Tournament class
    function TournamentClass(cfg) {
        this.players = [];
        this.seedingType = 'elo';
        this.rounds = [];
        this.matchOptions = {bo: 3};
        this.started = false;
        this.completed = false;
        this.champion = null;
        this.stats = {
            totalMatches: 0,
            totalRounds: 0,
            bracketSize: 0,
            gamesPlayed: 0
        };
        this.bracket = null; // root node
        this.history = [];
        this.cfg = cfg || {};
        this.adminMode = false;
    }

    // Generates bracket tree for N players
    TournamentClass.prototype.generateBracket = function(playerList, options) {
        var self = this;
        options = options || {};
        var size = 8;
        if ([8,16,32].indexOf(playerList.length) >= 0) {
            size = playerList.length;
        } else {
            size = [8,16,32].find(function(x){return x>=playerList.length;});
        }
        var players = deepClone(playerList.slice(0,size));
        if (players.length < size) {
            for (var j=players.length; j<size; ++j) {
                players.push({id:'bye'+j, name:'BYE'});
            }
        }
        // Seeding by ELO
        players.sort(function(a,b){ return (b.rating||0)-(a.rating||0); });
        // Classic bracket seeding pairs top to bottom
        var bracketArray = new Array(size);
        var first = 0, last = size-1, i = 0;
        while (first <= last) {
            bracketArray[first++] = players[i++];
            if (first<=last) bracketArray[last--]=players[i++];
        }
        
        // Build bracket tree nodes for each round
        var rounds = Math.log2(size);
        self.stats.totalRounds = rounds;
        self.stats.bracketSize = size;
        self.rounds = [];
        // First round
        self.rounds.push([]);
        for (var k=0;k<size/2;++k) {
            var m = new BracketNode(1, k+1, bracketArray[k], bracketArray[size-1-k]);
            self.rounds[0].push(m);
        }
        // Later rounds (empty match nodes, will fill in as winners advance)
        for (var r=1;r<rounds;++r) {
            self.rounds.push([]);
            for (var n=0;n<Math.pow(2,rounds-r-1); ++n) {
                self.rounds[r].push(new BracketNode(r+1, n+1, null, null));
            }
        }
        // Connect nodes (next pointers)
        for (var r=0;r<self.rounds.length-1;++r) {
            for (var m=0;m<self.rounds[r].length;++m) {
                var nextIdx=Math.floor(m/2), node=self.rounds[r][m];
                node.next = self.rounds[r+1][nextIdx];
            }
        }
        self.bracket = self.rounds[0][0];
        self.players = bracketArray;
    };

    TournamentClass.prototype.start = function(bo) {
        this.matchOptions.bo = bo||3;
        this.started = true;
        this.stats.gamesPlayed = 0;
        this.completed = false;
        this.champion = null;
    };

    // Simulate/record a match (used for auto-play or admin control)
    TournamentClass.prototype.playMatch = function(round, matchIdx, scores, replays) {
        var match = this.rounds[round-1][matchIdx-1];
        if (!match) return;
        if (match.status==="completed") return;
        match.scores = scores.slice();
        match.replays = replays ? replays.slice() : [];
        match.status = "completed";
        var winsA = scores.filter(function(x){return x==='A';}).length;
        var winsB = scores.filter(function(x){return x==='B';}).length;
        var winner = winsA>winsB ? match.playerA : match.playerB;
        match.winner = winner;
        this.stats.gamesPlayed += scores.length;
        // Advance winner to next round (if not last round)
        if (match.next) {
            if (typeof match.next.playerA !== 'object' || match.next.playerA===null) {
                match.next.playerA = winner;
            } else {
                match.next.playerB = winner;
            }
        } else {
            this.completed = true;
            this.champion = winner;
            this.stats.totalMatches = (this.stats.totalMatches||0)+1;
            this.history.push({ champion: winner, date: new Date(), options: deepClone(this.matchOptions), players: this.players.map(function(p){return {id:p.id,name:p.name,rating:p.rating};}) });
        }
    };

    // Check if playerA is a BYE
    function isBye(player) {
        return player && typeof player.name === 'string' && player.name==='BYE';
    }
    // Advance BYEs automatically at each round start
    TournamentClass.prototype.resolveByes = function() {
        for (var r=0;r<this.rounds.length;++r) {
            for (var m=0;m<this.rounds[r].length;++m) {
                var match = this.rounds[r][m];
                if (match.status==='pending' && (isBye(match.playerA)||isBye(match.playerB))) {
                    // BYE always loses, other walks through
                    var win = isBye(match.playerA) ? match.playerB : match.playerA;
                    match.status = 'completed';
                    match.scores = [];
                    match.winner = win;
                    if (match.next) {
                        if (!match.next.playerA) match.next.playerA = win;
                        else match.next.playerB = win;
                    } else {
                        this.completed = true; this.champion = win;
                    }
                }
            }
        }
    };
    TournamentClass.prototype.reset = function() {
        this.started = false;
        this.completed = false;
        this.champion = null;
        this.stats = { totalMatches: 0, totalRounds: 0, bracketSize: 0, gamesPlayed: 0 };
        this.rounds = [];
    };
    TournamentClass.prototype.saveHistory = function() {
        // add current completed tournament to history
        if(this.completed && this.champion) {
            this.history.push({ champion: this.champion, date: new Date(), options: deepClone(this.matchOptions), players: this.players.map(function(p){return {id:p.id,name:p.name,rating:p.rating};}) });
        }
    };

    // Renders a SVG bracket tree into a container div
    TournamentClass.prototype.renderBracket = function(containerId) {
        if (typeof document === 'undefined') return; // prevent calling in Node
        var el = (typeof containerId === 'string') ? document.getElementById(containerId) : containerId;
        if (!el) return;
        var rounds = this.rounds.length;
        var svgW = rounds*220, svgH = Math.pow(2,rounds-1)*80+50;
        var html = '<svg width="'+svgW+'" height="'+svgH+'" style="background:#222;border-radius:8px;box-shadow:0 2px 12px #111;margin:8px auto;display:block">';
        // Draw matches round by round
        var yMap = {}; // match: {x,y}
        for (var r=0; r<rounds; ++r) {
            var x = 40+r*180;
            var matches = this.rounds[r];
            var gap = svgH/(matches.length+1);
            for (var m=0; m<matches.length; ++m) {
                var y = (m+1)*gap;
                yMap['r'+r+'m'+m] = {x:x,y:y};
                var match = matches[m];
                // Player A
                var nameA = (match.playerA?match.playerA.name:'?');
                var activeA = (!match.winner && match.playerA && !isBye(match.playerA)) ? 'font-weight:bold;' : '';
                html += '<text x="'+(x-15)+'" y="'+(y-12)+'" font-size="15" fill="#fff" style="'+activeA+'">'+nameA+'</text>';
                // Player B
                var nameB = (match.playerB?match.playerB.name:'?');
                var activeB = (!match.winner && match.playerB && !isBye(match.playerB)) ? 'font-weight:bold;' : '';
                html += '<text x="'+(x-15)+'" y="'+(y+14)+'" font-size="15" fill="#fff" style="'+activeB+'">'+nameB+'</text>';
                // Match box
                html += '<rect x="'+(x-5)+'" y="'+(y-15)+'" width="52" height="32" rx="7" fill="#333" stroke="#666"/>';
                // Winner
                if (match.winner){
                    html += '<circle cx="'+(x+52)+'" cy="'+(y) +'" r="7" fill="#00ffa0" stroke="#fff" stroke-width="2"/>';
                }
                // Draw lines to next round
                if (match.next) {
                    var nx = x+180, ny = yMap['r'+(r+1)+'m'+Math.floor(m/2)];
                    if (ny && ny.x && ny.y) {
                        html += '<line x1="'+(x+47)+'" y1="'+(y) +'" x2="'+(nx-5)+'" y2="'+(ny.y)+'" stroke="#555" stroke-width="3"/>';
                    }
                }
                // BOx match number + replay, admin links
                var mid = '<tspan font-size="11" fill="#ffd700">R'+(r+1)+'-'+(m+1)+'</tspan>';
                var rep = '';
                if (match.replays && match.replays.length) {
                    rep = '<a href="#" onclick="Tournament.showReplays('+r+','+m+')" style="fill:#00f;cursor:pointer;text-decoration:underline;font-size:12px;">Replay</a>';
                }
                html += '<text x="'+(x+20)+'" y="'+(y+3)+'" fill="#ffd700" font-size="11">'+mid+' '+rep+'</text>';
            }
        }
        html += '</svg>';
        // Champion
        if (this.completed && this.champion) {
            html += '<div class="champion-celebration">🏆 <b>'+this.champion.name+'</b> 🏆</div>';
        }
        el.innerHTML = html;
    };
    // Show array of links for all replays of match
    TournamentClass.prototype.showReplays = function(round, matchIdx) {
        if (typeof document === 'undefined') return;
        var match = this.rounds[round][matchIdx];
        if (!match || !match.replays) return;
        var box = document.getElementById('tourney-replay-dialog');
        if (!box) {
            box=document.createElement('div');
            box.id='tourney-replay-dialog';
            box.className='tourney-replay-dialog';
            document.body.appendChild(box);
        }
        var links=match.replays.map(function(rep,i){
            return '<div><a href="'+rep+'" target="_blank">Replay '+(i+1)+'</a></div>';
        }).join('');
        box.innerHTML = '<div style="background:#111;color:#fff;padding:15px;border-radius:8px;max-width:340px;box-shadow:0 3px 20px #111;text-align:center;">'+links+'<hr><button onclick="this.parentNode.parentNode.style.display=\'none\'">Close</button></div>';
        box.style.display='block';
    };
    // Tournament statistics
    TournamentClass.prototype.renderStats = function(containerId) {
        if (typeof document === 'undefined') return;
        var el = (typeof containerId === 'string') ? document.getElementById(containerId) : containerId;
        if (!el) return;
        var h='<div class="tourney-stats">';
        h+='<h4><b>Stats</b></h4>';
        h+='<div>Bracket Size: '+this.stats.bracketSize+'</div>';
        h+='<div>Rounds: '+this.stats.totalRounds+'</div>';
        h+='<div>Games Played: '+this.stats.gamesPlayed+'</div>';
        if (this.completed && this.champion) {
            h+='<div>Champion: <b>'+this.champion.name+'</b></div>';
            h+='<div>Finished at: '+new Date().toLocaleString()+'</div>';
        }
        h+='</div>';
        el.innerHTML = h;
    };
    // Tournament history (summary)
    TournamentClass.prototype.renderHistory = function(containerId) {
        if (typeof document === 'undefined') return;
        var el = (typeof containerId === 'string') ? document.getElementById(containerId) : containerId;
        if (!el) return;
        var h = '<div class="tourney-history">';
        h += '<h4>Tournament History</h4>';
        if (!this.history.length) {
            h += '<div>No tournaments completed yet.</div>';
        } else {
            h += '<ul class="tourney-history-list">';
            for (var k=this.history.length-1; k>=0;--k) {
                var t = this.history[k];
                h += '<li>'+ (t.date?new Date(t.date).toLocaleString():"") +' &mdash; <b>'+(t.champion && t.champion.name?t.champion.name:'?')+'</b> (BO'+(t.options?t.options.bo:3)+')</li>';
            }
            h += '</ul>';
        }
        h += '</div>';
        el.innerHTML = h;
    };
    // Admin panel
    TournamentClass.prototype.renderAdmin = function(containerId) {
        if (typeof document === 'undefined') return;
        var el = (typeof containerId === 'string') ? document.getElementById(containerId) : containerId;
        if (!el) return;
        var self=this;
        var h = '<div class="tourney-admin">\
        <h4>Admin Controls</h4>\
        <button id="tourney-generate-btn">Generate Bracket</button>\
        <select id="tourney-bracket-size"><option value="8">8</option><option value="16">16</option><option value="32">32</option></select>\
        <select id="tourney-bo"><option value="3">Best of 3</option><option value="5">Best of 5</option></select>\
        <button id="tourney-start-btn">Start Tournament</button>\
        <button id="tourney-reset-btn">Reset</button>\
        </div>';
        el.innerHTML = h;
        if (typeof document !== 'undefined') {
            document.getElementById('tourney-generate-btn').onclick = function() {
                var size = parseInt(document.getElementById('tourney-bracket-size').value,10)||8;
                var players = (typeof window !== 'undefined' && window.allPlayers||[]).slice(0);
                players.sort(function(a,b){return (b.rating||0)-(a.rating||0);});
                Tournament.tourney.generateBracket(players.slice(0,size));
                Tournament.tourney.resolveByes();
                Tournament.tourney.renderBracket('tournament-bracket');
                Tournament.tourney.renderStats('tournament-stats');
            };
            document.getElementById('tourney-start-btn').onclick = function() {
                var bo = parseInt(document.getElementById('tourney-bo').value,10)||3;
                Tournament.tourney.start(bo);
                Tournament.tourney.renderBracket('tournament-bracket');
                Tournament.tourney.renderStats('tournament-stats');
            };
            document.getElementById('tourney-reset-btn').onclick = function() {
                Tournament.tourney.reset();
                Tournament.tourney.renderBracket('tournament-bracket');
                Tournament.tourney.renderStats('tournament-stats');
            };
        }
    };

    Tournament.TournamentClass = TournamentClass;
    Tournament.BracketNode = BracketNode;
    Tournament.isBye = isBye;
    Tournament.showReplays = function(r,m) {
        if (Tournament.tourney) Tournament.tourney.showReplays(r,m);
    };
    // Main singleton for whole app use
    Tournament.tourney = null;

    // If browser, expose a DOM init function
    if (typeof window!== 'undefined') {
        // Auto-init visual elements
        window.addEventListener('DOMContentLoaded', function() {
            var bracketDiv = document.createElement('div');
            bracketDiv.id = 'tournament-bracket';
            bracketDiv.className = 'tournament-bracket-panel';
            bracketDiv.style="max-width:100%;margin:24px auto;";
            var statsDiv = document.createElement('div');
            statsDiv.id = 'tournament-stats';
            statsDiv.className = 'tournament-stats';
            statsDiv.style = 'padding:10px 0;color:#fff;max-width:300px;margin:0 auto;';
            var adminDiv = document.createElement('div');
            adminDiv.id = 'tourney-admin-panel';
            adminDiv.className = 'tourney-admin-panel';
            adminDiv.style = 'margin:16px auto;text-align:center;';
            var histDiv = document.createElement('div');
            histDiv.id = 'tournament-history';
            histDiv.className='tournament-history';
            document.body.appendChild(bracketDiv);
            document.body.appendChild(statsDiv);
            document.body.appendChild(adminDiv);
            document.body.appendChild(histDiv);
            // Init the singleton
            Tournament.tourney = Tournament.tourney || new TournamentClass();
            Tournament.tourney.renderBracket('tournament-bracket');
            Tournament.tourney.renderStats('tournament-stats');
            Tournament.tourney.renderAdmin('tourney-admin-panel');
            Tournament.tourney.renderHistory('tournament-history');
        }, false);
    }

    return Tournament;
}));
