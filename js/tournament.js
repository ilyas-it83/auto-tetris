// tournament.js
// Pure vanilla JS single-elim Tournament Bracket system for Auto-Playing Tetris
// No dependencies, runs in browser or Node

(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Tournament = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function () {
    // Helper: Shuffle array (Fisher-Yates)
    function shuffle(array) {
        let arr = array.slice();
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }
    // Helper: sort players by ELO descending
    function seedPlayersByElo(players) {
        return players.slice().sort(function(a, b) { return (b.rating||1500) - (a.rating||1500); });
    }
    // Helper: get nearest allowed size (8/16/32)
    function nearestBracketSize(n) {
        if (n <= 8) return 8;
        else if (n <= 16) return 16;
        else return 32;
    }
    // Helper: pad player array to nearest bracket size with BYEs
    function padPlayers(players, bracketSize) {
        let arr = players.slice();
        while (arr.length < bracketSize) {
            arr.push({id: 'BYE-'+(arr.length+1), name: 'BYE', rating: 0, bye: true});
        }
        return arr;
    }
    // Tournament class
    function Tournament(opts) {
        opts = opts || {};
        this.name = opts.name || 'Tournament';
        this.players = (opts.players||[]).slice();
        this.seedByElo = opts.seedByElo !== false;
        this.bestOf = opts.bestOf || 3;
        this.size = opts.size || nearestBracketSize(this.players.length);
        this.admin = opts.admin || null;
        this.matchHistory = [];
        this.results = [];
        this.bracket = [];
        this.rounds = [];
        this.state = 'pending'; // or 'in_progress' or 'finished'
        this.champion = null;
        this.stats = {
            totalMatches: 0,
            rounds: 0,
            startTime: null,
            endTime: null
        };
        // setup
        this.initBracket();
    }
    // Generate bracket tree (single elim)
    Tournament.prototype.initBracket = function() {
        let players = this.seedByElo ? seedPlayersByElo(this.players) : shuffle(this.players);
        this.size = nearestBracketSize(players.length);
        players = padPlayers(players, this.size);
        // Seeding: pair 1-vs-last, 2-vs-2nd-last etc for single-elim fairness
        let seeds = [];
        for (let i = 0; i < this.size / 2; i++) {
            seeds.push([players[i], players[this.size-1-i]]);
        }
        // Populate round 1 matches
        let round1 = seeds.map((pair,idx) => this.createMatch(pair[0], pair[1], 1, idx));
        this.rounds = [round1];
        // Each subsequent round has half as many matches
        let roundCount = Math.log2(this.size);
        for (let r = 1; r < roundCount; r++) {
            let prevRound = this.rounds[r-1];
            let thisRound = [];
            for (let i = 0; i < prevRound.length / 2; i++) {
                thisRound.push(this.createMatch(null, null, r+1, i)); // Advancing slots
            }
            this.rounds.push(thisRound);
        }
        // references for advancement and summary
        for (let r = 0; r < this.rounds.length-1; r++) {
            for (let i = 0; i < this.rounds[r].length; i++) {
                let match = this.rounds[r][i];
                let nextMatch = this.rounds[r+1][Math.floor(i/2)];
                match.nextMatch = nextMatch;
                match.nextMatchSlot = i%2;
            }
        }
        this.state = 'pending';
        this.stats.rounds = this.rounds.length;
    };
    // Create a match object
    Tournament.prototype.createMatch = function(player1, player2, round, bracketIdx) {
        return {
            id: 'r'+round+'m'+bracketIdx+'-'+Date.now()+Math.random().toString(36).substr(2,5),
            round: round,
            bracketIdx: bracketIdx,
            players: [player1||null, player2||null],
            scores: [0,0],
            games: [], // list of {winner: 0|1, replayId: string}
            result: null, // 0 or 1 or 'draw'
            finished: false,
            nextMatch: null, // pointer
            nextMatchSlot: null,
            scheduled: null,
            started: false,
            startTime: null,
            winner: null,
            ended: null,
            matchReplayLinks: []
        };
    };
    // Get current round (first round with unfinished matches)
    Tournament.prototype.getCurrentRound = function() {
        for (let r = 0; r < this.rounds.length; r++) {
            if (!this.rounds[r].every(function(m) { return m.finished; }))
                return r+1;
        }
        return this.rounds.length;
    };
    // Find match by id
    Tournament.prototype.findMatch = function(id) {
        for (let ri = 0; ri < this.rounds.length; ri++) {
            for (let mi = 0; mi < this.rounds[ri].length; mi++) {
                var match = this.rounds[ri][mi];
                if (match.id === id) return match;
            }
        }
        return null;
    };
    // Report result for a game inside a match
    Tournament.prototype.reportGame = function(matchId, winnerIdx, replayId) {
        var match = this.findMatch(matchId);
        if (!match || match.finished) return;
        match.games.push({winner: winnerIdx, replayId: replayId||null});
        match.scores[winnerIdx]++;
        match.matchReplayLinks.push(replayId||'');
        var bo = this.bestOf;
        if (match.scores[winnerIdx] > Math.floor(bo/2)) {
            // This match is won!
            this.advanceMatch(match, winnerIdx);
        }
    };
    // Manually set winner (admin override or BYE auto-advance)
    Tournament.prototype.advanceMatch = function(match, winnerIdx) {
        if (match.finished) return;
        match.finished = true;
        match.result = winnerIdx;
        match.winner = match.players[winnerIdx];
        match.ended = Date.now();
        // for BYEs and admin override: can have 0 games
        if (!match.players[winnerIdx]) return;
        if (match.nextMatch) {
            match.nextMatch.players[match.nextMatchSlot] = match.players[winnerIdx];
        } else {
            // Winner is champion
            this.champion = match.players[winnerIdx];
            this.state = 'finished';
            this.stats.endTime = Date.now();
        }
        this.matchHistory.push(match);
        if (typeof this.onBracketAdvance === 'function') this.onBracketAdvance(match, winnerIdx);
    };
    // Schedule (in browser: immediate)
    Tournament.prototype.scheduleMatches = function() {
        var roundNum = this.getCurrentRound();
        var thisRound = this.rounds[roundNum-1];
        for (var i = 0; i < thisRound.length; i++) {
            var match = thisRound[i];
            match.scheduled = Date.now();
            match.started = false;
        }
        if (typeof this.onSchedule === 'function') this.onSchedule(roundNum, thisRound);
    };
    // Notification stub
    Tournament.prototype.notifyPlayers = function(match) {
        if (typeof this.onNotify === 'function') this.onNotify(match);
    };
    // Get bracket tree as JSON
    Tournament.prototype.getBracketJSON = function() {
        return {
            name: this.name,
            size: this.size,
            bestOf: this.bestOf,
            rounds: this.rounds.map(function(rd){ return rd.map(function(m){
                return {
                    id: m.id,
                    round: m.round,
                    players: m.players.map(function(p){return p?p.name:'';}),
                    scores: m.scores,
                    result: m.result,
                    finished: m.finished,
                    winner: m.winner?p.name:'',
                    matchReplayLinks: m.matchReplayLinks.slice()
                };
            }); })
        };
    };
    // Get tournament recent results
    Tournament.prototype.getResultsHistory = function() {
        return this.matchHistory.map(function(m){
            return {
                round: m.round,
                players: m.players.map(function(p){return p?p.name:'';}),
                scores: m.scores.slice(),
                winner: m.winner?p.name:'',
                ended: m.ended||null,
                matchReplayLinks: m.matchReplayLinks.slice()
            };
        });
    };
    // Visual display: render bracket tree
    Tournament.prototype.renderBracketTree = function(containerId) {
        if (typeof document==='undefined') return;
        var panel = document.getElementById(containerId);
        if (!panel) {
            panel = document.createElement('div');
            panel.id = containerId;
            document.body.appendChild(panel);
        }
        panel.innerHTML = '';
        var rounds = this.rounds.length;
        var maxMatches = Math.max.apply(null, this.rounds.map(function(r){return r.length;}));
        var svgW = 170 * rounds + 60;
        var svgH = Math.max(60 * maxMatches, 320);
        var rGap = (svgW-50)/rounds;
        var nodeCenters = Array(rounds).fill(0).map(function(){return [];});
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', svgW);
        svg.setAttribute('height', svgH);
        svg.style.display = 'block';
        svg.style.margin = '0 auto 12px auto';
        svg.style.background = 'rgba(0,0,0,0.09)';
        svg.style.borderRadius = '9px';
        var nodeWidth = 120, nodeHeight = 34;
        for (var r = 0; r < rounds; r++) {
            var round = this.rounds[r];
            var y0 = Math.floor((svgH - (round.length*60))/2);
            for (var m = 0; m < round.length; m++) {
                var x = 50 + r * rGap, y = y0 + m*60;
                var match = round[m];
                var node = document.createElementNS(svg.namespaceURI, 'rect');
                node.setAttribute('x', x);
                node.setAttribute('y', y);
                node.setAttribute('rx', 6);
                node.setAttribute('ry', 6);
                node.setAttribute('width', nodeWidth);
                node.setAttribute('height', nodeHeight);
                node.setAttribute('fill', match.finished ? '#0066cc' : (r===0?'#222':'#333'));
                node.setAttribute('stroke', '#eee');
                node.setAttribute('stroke-width', match.finished?3:1.5);
                svg.appendChild(node);
                var p1 = match.players[0], p2 = match.players[1];
                var t1 = document.createElementNS(svg.namespaceURI, 'text');
                t1.setAttribute('x', x+10);
                t1.setAttribute('y', y+14);
                t1.setAttribute('fill', p1&&!p1.bye?'#ffd700':'#cbffee');
                t1.setAttribute('font-size','13');
                t1.textContent = p1?p1.name:'';
                svg.appendChild(t1);
                var sc1 = document.createElementNS(svg.namespaceURI, 'text');
                sc1.setAttribute('x', x+nodeWidth-14);
                sc1.setAttribute('y', y+14);
                sc1.setAttribute('font-size','15');
                sc1.setAttribute('fill','#fff');
                sc1.setAttribute('text-anchor','end');
                sc1.textContent = match.scores[0]>0?match.scores[0]:'';
                svg.appendChild(sc1);
                var t2 = document.createElementNS(svg.namespaceURI, 'text');
                t2.setAttribute('x', x+10);
                t2.setAttribute('y', y+29);
                t2.setAttribute('fill', p2&&!p2.bye?'#ffd700':'#cbffee');
                t2.setAttribute('font-size','13');
                t2.textContent = p2?p2.name:'';
                svg.appendChild(t2);
                var sc2 = document.createElementNS(svg.namespaceURI, 'text');
                sc2.setAttribute('x', x+nodeWidth-14);
                sc2.setAttribute('y', y+29);
                sc2.setAttribute('font-size','15');
                sc2.setAttribute('fill','#fff');
                sc2.setAttribute('text-anchor','end');
                sc2.textContent = match.scores[1]>0?match.scores[1]:'';
                svg.appendChild(sc2);
                if (match.finished && match.matchReplayLinks.length>0 && !match.players.some(function(p){return p && p.bye;})) {
                    var btn = document.createElementNS(svg.namespaceURI, 'rect');
                    btn.setAttribute('x', x+nodeWidth-18);
                    btn.setAttribute('y', y+nodeHeight-18);
                    btn.setAttribute('width', 16);
                    btn.setAttribute('height', 16);
                    btn.setAttribute('rx', 3);
                    btn.setAttribute('ry', 3);
                    btn.setAttribute('fill', '#12b3fa');
                    btn.setAttribute('style', 'cursor:pointer;opacity:0.75');
                    btn.setAttribute('data-mid', match.id);
                    btn.addEventListener('click', function(e){
                        e.stopPropagation();
                        window.tournament && window.tournament.showMatchReplays(match);
                    });
                    svg.appendChild(btn);
                    var icon = document.createElementNS(svg.namespaceURI, 'text');
                    icon.setAttribute('x', x+nodeWidth-10);
                    icon.setAttribute('y', y+nodeHeight-5);
                    icon.setAttribute('fill','#fff');
                    icon.setAttribute('font-size','14');
                    icon.setAttribute('font-family','Arial,sans-serif');
                    icon.setAttribute('pointer-events','none');
                    icon.setAttribute('text-anchor','middle');
                    icon.textContent = '\u25B6';
                    svg.appendChild(icon);
                }
                nodeCenters[r][m] = [x+nodeWidth, y+nodeHeight/2];
            }
        }
        for (var r = 0; r < rounds-1; r++) {
            var currRound = this.rounds[r];
            for (var m = 0; m < currRound.length; m++) {
                var coord1 = nodeCenters[r][m];
                var coord2 = nodeCenters[r+1][Math.floor(m/2)];
                var x0 = coord1[0], y0 = coord1[1], x1 = coord2[0], y1 = coord2[1];
                var pth = document.createElementNS(svg.namespaceURI, 'path');
                var dx = 26, midx = x0+dx;
                var midy = y0+(y1-y0)/2;
                var d = 'M '+x0+' '+y0+' C '+midx+' '+y0+', '+(x1-27)+' '+y1+', '+x1+' '+y1;
                pth.setAttribute('d', d);
                pth.setAttribute('stroke', '#aadfff');
                pth.setAttribute('stroke-width', '2');
                pth.setAttribute('fill', 'none');
                svg.appendChild(pth);
            }
        }
        if (this.state==='finished' && this.champion) {
            var cround = rounds-1;
            var cidx = 0;
            var champCenter = nodeCenters[cround][cidx];
            var cx = champCenter[0], cy = champCenter[1];
            var champColor = '#ffd700';
            var circ = document.createElementNS(svg.namespaceURI, 'circle');
            circ.setAttribute('cx', cx-55);
            circ.setAttribute('cy', cy);
            circ.setAttribute('r', 18);
            circ.setAttribute('fill', champColor);
            circ.setAttribute('stroke','#fff');
            circ.setAttribute('stroke-width',3);
            svg.appendChild(circ);
            var cup = document.createElementNS(svg.namespaceURI, 'text');
            cup.setAttribute('x', cx-55);
            cup.setAttribute('y', cy+7);
            cup.setAttribute('font-size', '22');
            cup.setAttribute('font-weight','bold');
            cup.setAttribute('fill', '#ef6f2e');
            cup.setAttribute('text-anchor', 'middle');
            cup.setAttribute('pointer-events','none');
            cup.textContent = '\uD83C\uDFC6';
            svg.appendChild(cup);
            var name = document.createElementNS(svg.namespaceURI, 'text');
            name.setAttribute('x', cx-55);
            name.setAttribute('y', cy+32);
            name.setAttribute('text-anchor', 'middle');
            name.setAttribute('font-size','12');
            name.setAttribute('fill','#ffe');
            name.textContent = 'Champion: '+this.champion.name;
            svg.appendChild(name);
        }
        panel.appendChild(svg);
        var stats = document.createElement('div');
        stats.style.margin = '10px auto 0 auto';
        stats.style.fontWeight = 'bold';
        stats.style.color = '#7bf';
        stats.innerHTML = 'Round: <b>'+(this.getCurrentRound())+'</b> / '+this.rounds.length +
        ' &bull; Best-of-'+this.bestOf +
        (this.champion ? ' &mdash; <span style="color:#ffd700">Champion: '+this.champion.name+'</span>':'' );
        panel.appendChild(stats);
        if (this.state==='finished') {
            var ccele = document.createElement('div');
            ccele.textContent = '\ud83c\udfc6 '+this.champion.name+' wins the '+this.name+'!';
            ccele.style.fontWeight='bolder';
            ccele.style.fontSize='1.08em';
            ccele.style.marginTop='7px';
            ccele.style.color='#ffd700';
            panel.appendChild(ccele);
        }
    };
    // Admin controls (for managing bracket, starting matches)
    Tournament.prototype.adminControls = function(containerId) {
        if (typeof document==='undefined') return;
        var adminP = document.getElementById(containerId);
        if (!adminP) {
            adminP = document.createElement('div');
            adminP.id = containerId;
            document.body.appendChild(adminP);
        }
        adminP.innerHTML = '';
        var btnStart = document.createElement('button');
        btnStart.textContent = this.state==='pending' ? 'Start Tournament' : (this.state==='in_progress'?'Next Round':'Restart');
        btnStart.style.marginRight = '9px';
        var self = this;
        btnStart.onclick = function() {
            if (self.state==='pending' || self.state==='finished') {
                self.state = 'in_progress';
                self.stats.startTime = Date.now();
                self.initBracket();
                self.renderBracketTree('tournament-bracket-panel');
                self.adminControls(containerId);
            } else {
                self.scheduleMatches();
            }
        };
        adminP.appendChild(btnStart);
        if (this.state==='in_progress') {
            var currR = this.getCurrentRound();
            var round = this.rounds[currR-1];
            for (var i = 0; i < round.length; i++) {
                var match = round[i];
                if (!match.finished && !match.players.some(function(p){return p && p.bye;})) {
                    var mbtn = document.createElement('button');
                    mbtn.textContent = 'Set winner '+(match.players[0]?match.players[0].name:'P1')+'/'+(match.players[1]?match.players[1].name:'P2');
                    mbtn.onclick = (function(mm){
                        return function(){
                            var winner = confirm('Set P1 as winner? (Cancel = P2)')?0:1;
                            self.advanceMatch(mm, winner);
                            self.renderBracketTree('tournament-bracket-panel');
                            self.adminControls(containerId);
                        };
                    })(match);
                    mbtn.style.margin = '4px';
                    adminP.appendChild(mbtn);
                }
            }
        }
        var rbtn = document.createElement('button');
        rbtn.textContent = 'Show Tournament History';
        rbtn.onclick = function() {
            self.showResultsHistory();
        };
        rbtn.style.marginLeft = '12px';
        adminP.appendChild(rbtn);
        var bestOfSel = document.createElement('select');
        [1, 3, 5].forEach(function(n) {
            var opt = document.createElement('option');
            opt.value = n;
            opt.text = 'Best-of-'+n;
            if (n == self.bestOf) opt.selected = true;
            bestOfSel.appendChild(opt);
        });
        bestOfSel.onchange = function(e) {
            self.bestOf = parseInt(e.target.value);
            self.initBracket();
            self.renderBracketTree('tournament-bracket-panel');
            self.adminControls(containerId);
        };
        bestOfSel.style.marginLeft = '12px';
        adminP.appendChild(bestOfSel);
    };
    Tournament.prototype.showResultsHistory = function() {
        if (typeof document==='undefined') return;
        var modal = document.createElement('div');
        modal.style.position='fixed';
        modal.style.top='0';modal.style.left='0';modal.style.width='100vw';modal.style.height='100vh';
        modal.style.zIndex=1002;modal.style.background='rgba(0,0,0,0.77)';
        modal.style.display='flex';modal.style.alignItems='center';modal.style.justifyContent='center';
        var panel = document.createElement('div');
        panel.style.background='#111';panel.style.padding='21px 35px';panel.style.borderRadius='16px';
        panel.style.minWidth='400px';
        panel.style.boxShadow='0 6px 30px #000a';
        panel.innerHTML = '<h2 style="color:#ffd700">Results History</h2>';
        var res = this.getResultsHistory().reverse();
        panel.innerHTML += '<div style="max-height:350px;overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:1em"><thead><tr style="background:#222"><th>Round</th><th>Match</th><th>Scores</th><th>Winner</th><th>Replays</th></tr></thead><tbody id="trow">'+
            res.map(function(r,idx) { return '<tr>'+
            '<td style="color:#7bf;text-align:center">'+r.round+'</td>'+
            '<td>'+r.players[0]+'<span style="color:#aaa"> vs </span>'+r.players[1]+'</td>'+
            '<td style="text-align:center">'+r.scores.join(' : ')+'</td>'+
            '<td style="color:#ffd700">'+r.winner+'</td>'+
            '<td style="text-align:center">'+(r.matchReplayLinks&&r.matchReplayLinks.length?'<a href="#" onclick="window.tournament.showMatchReplaysByHistory('+idx+');return false">View</a>':'')+'</td>'+  // stub
            '</tr>'; }).join('')+"</tbody></table></div>";
        var cb = document.createElement('button');
        cb.textContent = 'Close';
        cb.onclick = function(){document.body.removeChild(modal);};
        cb.style.marginTop='16px';cb.style.background='#447';
        panel.appendChild(cb);
        modal.appendChild(panel);
        document.body.appendChild(modal);
        // add function to window to view replays - stubbed
        var self = this;
        window.tournament.showMatchReplaysByHistory = function(idx) {
            var r = res[idx];
            self.showMatchReplaysByData(r);
        };
    };
    Tournament.prototype.showMatchReplays = function(match) {
        if (typeof document==='undefined') return;
        var modal = document.createElement('div');
        modal.style.position='fixed';modal.style.left='0';modal.style.top='0';modal.style.width='100vw';modal.style.height='100vh';modal.style.zIndex=1003;modal.style.background='rgba(0,0,0,0.81)';
        var panel = document.createElement('div');
        panel.style.background='#1e213b';panel.style.margin='70px auto';panel.style.borderRadius='13px';panel.style.maxWidth='440px';panel.style.padding='20px';panel.style.boxShadow='0 3px 16px #000a';
        panel.innerHTML='<h2 style="color:#ffd700">Replay Links</h2>';
        if (match.matchReplayLinks.length>0) {
            for (var i = 0; i < match.matchReplayLinks.length; i++) {
                var link = match.matchReplayLinks[i];
                if (!link) continue;
                panel.innerHTML+='<div style="margin-bottom:11px"><a href="'+link+'" target="_blank">Game '+(i+1)+'</a></div>';
            }
        } else {
            panel.innerHTML+='<div style="margin:13px 0">No replay links for this match.</div>';
        }
        var cb = document.createElement('button');cb.textContent='Close';cb.onclick=function(){document.body.removeChild(modal);};cb.style.marginTop='18px';
        panel.appendChild(cb);
        modal.appendChild(panel);document.body.appendChild(modal);
    };
    Tournament.prototype.showMatchReplaysByData = function(hist) {
        var links = hist.matchReplayLinks||[];
        if (typeof document==='undefined') return;
        var modal = document.createElement('div');
        modal.style.position='fixed';modal.style.left='0';modal.style.top='0';modal.style.width='100vw';modal.style.height='100vh';modal.style.zIndex=1003;modal.style.background='rgba(0,0,0,0.81)';
        var panel = document.createElement('div');
        panel.style.background='#1e213b';panel.style.margin='70px auto';panel.style.borderRadius='13px';panel.style.maxWidth='440px';panel.style.padding='20px';panel.style.boxShadow='0 3px 16px #000a';
        panel.innerHTML='<h2 style="color:#ffd700">Replay Links</h2>';
        if (links.length>0) {
            for (var i = 0; i < links.length; i++) {
                var link = links[i];
                if (!link) continue;
                panel.innerHTML+='<div style="margin-bottom:11px"><a href="'+link+'" target="_blank">Game '+(i+1)+'</a></div>';
            }
        } else {
            panel.innerHTML+='<div style="margin:13px 0">No replay links for this match.</div>';
        }
        var cb = document.createElement('button');cb.textContent='Close';cb.onclick=function(){document.body.removeChild(modal);};cb.style.marginTop='18px';
        panel.appendChild(cb);
        modal.appendChild(panel);document.body.appendChild(modal);
    };
    // Tournament stats summary
    Tournament.prototype.renderStatsSummary = function(containerId) {
        if (typeof document==='undefined') return;
        var p = document.getElementById(containerId);
        if (!p) {
            p = document.createElement('div');p.id=containerId;document.body.appendChild(p);
        }
        var tot = this.matchHistory.length;
        var rounds = this.rounds.length;
        var champ = this.champion?this.champion.name:'-';
        p.innerHTML = '<div style="background:#0a0e12;padding:10px;border-radius:10px;margin:10px auto;max-width:415px">'+
        '<b>'+this.name+' \u2014 Statistics</b><br>Matches: <b>'+tot+'</b> &bull; Rounds: <b>'+rounds+'</b><br>Champion: <span style="color:#ffd700">'+champ+'</span></div>';
    };

    // TEST-AID METHODS (for browser and js2py)
    // Return bracket size based on current players
    Tournament.prototype.bracketSize = function() {
        return nearestBracketSize(this.players.length);
    };
    // Return how many byes are present
    Tournament.prototype.countByes = function() {
        var bs = this.size;
        var playerCount = this.players.length;
        return bs-playerCount;
    };
    // Return true if all matches are finished
    Tournament.prototype.isComplete = function() {
        return this.rounds.every(function(rd){
            return rd.every(function(match){ return match.finished; });
        });
    };
    // Return winner
    Tournament.prototype.getWinner = function() {
        return this.champion ? (this.champion.name || this.champion.id || null) : null;
    };
    // Return seeding order as an array of player names or ids
    Tournament.prototype.getSeedingOrder = function() {
        var arr = this.seedByElo ? seedPlayersByElo(this.players) : shuffle(this.players);
        return arr.map(function(p){ return p.name || p.id || null; });
    };

    // For simple script test (logic, no DOM)
    Tournament._test = {
        nearestBracketSize: nearestBracketSize,
        padPlayers: padPlayers,
        seedPlayersByElo: seedPlayersByElo,
        shuffle: shuffle
    };

    return Tournament;
}));
