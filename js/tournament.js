// tournament.js
// Pure vanilla JS Tournament Bracket System for Tetris

(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Tournament = factory();
    }
}(typeof self !== 'undefined' ? self : this, function() {
    // Utility helpers
    function shuffleArray(arr) {
        let a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }
    // Bracket generation
    function nextPowerOf2(n) {
        return Math.pow(2, Math.ceil(Math.log2(n)));
    }
    // Seeding players by ELO Rating (descending order)
    function seedPlayers(players) {
        return players.slice().sort(function(a,b) {
            return b.rating - a.rating;
        });
    }
    // Represents a tournament match
    function TournamentMatch(options) {
        this.id = options.id;
        this.round = options.round;
        this.number = options.number;
        this.player1 = options.player1 || null;
        this.player2 = options.player2 || null;
        this.scheduledTime = options.scheduledTime || null;
        this.result = {
            p1wins: 0,
            p2wins: 0,
            completed: false,
            winner: null
        };
        this.bestOf = options.bestOf || 3;
        this.matchReplays = []; // Array of replay links/IDs
        this.parentMatch = options.parentMatch || null; // Next match node for winner
    }
    TournamentMatch.prototype.isReady = function() {
        return this.player1 && this.player2;
    };
    TournamentMatch.prototype.isComplete = function() {
        return this.result.completed;
    };
    TournamentMatch.prototype.addReplay = function(replayLink) {
        this.matchReplays.push(replayLink);
    };
    TournamentMatch.prototype.addWin = function(playerNum) {
        if (playerNum === 1) {
            this.result.p1wins++;
        } else {
            this.result.p2wins++;
        }
        // Determine if match is over
        let winsNeeded = Math.ceil(this.bestOf/2);
        if (this.result.p1wins >= winsNeeded || this.result.p2wins >= winsNeeded) {
            this.result.completed = true;
            this.result.winner = (this.result.p1wins > this.result.p2wins) ? 1 : 2;
        }
    };
    TournamentMatch.prototype.getWinner = function() {
        if (!this.result.completed) return null;
        return this.result.winner === 1 ? this.player1 : this.player2;
    };
    // Main Tournament class
    function Tournament(options) {
        this.id = options.id || ('tourn-' + Date.now());
        this.name = options.name || 'Tetris Tournament';
        this.players = seedPlayers(options.players); // [{id,name,rating,...}]
        this.type = options.type || 'single-elim';
        this.bestOf = options.bestOf || 3;
        this.matches = [];
        this.bracket = [];
        this.completed = false;
        this.history = options.history || [];
        this.adminMode = !!options.adminMode;
        this.visualRoot = null; // main visual bracket element
        this.champion = null;
        this.config = {
            autoAdvance: true,
            showStats: true,
            bracketSize: nextPowerOf2(this.players.length),
            maxPlayersAllowed: 32
        };
        this.stats = {
          totalMatches: 0,
          totalGames: 0, // sum of all games
          champion: null
        };
        this.notificationCB = options.notificationCB || null;
        this.onUpdate = options.onUpdate || null;
        this.setup();
    }
    Tournament.prototype.setup = function() {
        let n = this.config.bracketSize;
        // If fewer players, add byes
        let seeded = seedPlayers(this.players).slice(0, n);
        while (seeded.length < n) {
            seeded.push({ name: 'BYE', id: 'BYE', rating: 0 });
        }
        // Generate bracket pairing
        this.bracket = generateBracket(seeded, this.bestOf);
        this.matches = flattenBracket(this.bracket);
        this.stats.totalMatches = this.matches.length;
        this.saveState();
    };
    Tournament.prototype.getCurrentRoundMatches = function(round) {
        return this.matches.filter(function(m) { return m.round === round; });
    };
    Tournament.prototype.getWinnersFromRound = function(round) {
        return this.getCurrentRoundMatches(round).map(function(m) {
            return m.getWinner();
        });
    };
    Tournament.prototype.scheduleMatch = function(match, timeString) {
        match.scheduledTime = timeString;
        this.saveState();
    };
    Tournament.prototype.reportMatchWin = function(matchId, playerNum) {
        let m = this.matches.find(m => m.id === matchId);
        if (!m || m.result.completed) return false;
        m.addWin(playerNum);
        if (m.isComplete()) {
            // If this match has a parent match, slot the winner
            if (m.parentMatch) {
                let next = m.parentMatch;
                if (!next.player1) next.player1 = m.getWinner();
                else if (!next.player2) next.player2 = m.getWinner();
            } else {
                this.champion = m.getWinner();
                this.stats.champion = this.champion;
                this.completed = true;
            }
        }
        this.saveState();
        if (this.onUpdate) this.onUpdate(this);
        return true;
    };
    Tournament.prototype.advanceBracket = function() {
        // Automatically advances all completed matches, fill next rounds
        for (let m of this.matches) {
            if (m.isComplete() && m.parentMatch) {
                let next = m.parentMatch;
                if (!next.player1) next.player1 = m.getWinner();
                else if (!next.player2) next.player2 = m.getWinner();
            }
        }
        // Check for tournament completion
        let finals = this.matches.filter(m => !m.parentMatch);
        if (finals.length && finals[0].isComplete()) {
            this.champion = finals[0].getWinner();
            this.completed = true;
            this.stats.champion = this.champion;
            // History
            this.history.push({ time: Date.now(), champion: this.champion, name: this.name });
        }
        this.saveState();
        if (this.onUpdate) this.onUpdate(this);
    };
    Tournament.prototype.getChampion = function() {
        return this.champion && this.champion.id !== 'BYE' ? this.champion : null;
    };
    Tournament.prototype.getTournamentStats = function() {
        this.stats.totalGames = this.matches.reduce(function(acc, m) {
            return acc + m.result.p1wins + m.result.p2wins;
        }, 0);
        return this.stats;
    };
    // Notification for next match
    Tournament.prototype.notifyNextMatch = function(player) {
        if (this.notificationCB) this.notificationCB(player);
    };
    // Bracket visualization
    Tournament.prototype.renderBracket = function(containerId) {
        let container = typeof containerId === 'string' ? document.getElementById(containerId) : containerId;
        if (!container || typeof document === 'undefined') return;
        container.innerHTML = '';
        this.visualRoot = container;
        // Styles for bracket
        addBracketStyles();
        // Champion celebration
        if (this.completed && this.getChampion()) {
            let celeb = document.createElement('div');
            celeb.className = 'champion-celebration';
            celeb.innerHTML = '🏆 Champion: <b>' + escapeHtml(this.getChampion().name) + '</b>!';
            container.appendChild(celeb);
        }
        let tree = renderBracketTree(this.bracket);
        container.appendChild(tree);
    };
    Tournament.prototype.saveState = function() {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem('tournament_' + this.id, JSON.stringify(saveTournamentState(this)));
        }
    };
    Tournament.prototype.loadState = function() {
        if (typeof localStorage === 'undefined') return;
        let s = localStorage.getItem('tournament_' + this.id);
        if (s) {
            let data = JSON.parse(s);
            loadTournamentState(this, data);
        }
    };
    // Admin mode controls
    Tournament.prototype.renderAdminControls = function(panelId) {
        if (!this.adminMode || typeof document === 'undefined') return;
        let panel = typeof panelId === 'string' ? document.getElementById(panelId) : panelId;
        if (!panel) {
            panel = document.createElement('div');
            panel.id = panelId;
            document.body.appendChild(panel);
        }
        panel.innerHTML = '<h3>Admin Controls</h3>';
        let html = '<div class="tourn-admin-controls">';
        html += '<label>Best of: <select id="tourn-bestof"><option>3</option><option>5</option></select></label> ';
        html += '<button id="admin-restart">Restart Tournament</button> ';
        html += '<button id="admin-clear-history">Clear History</button>';
        html += '</div>';
        panel.innerHTML += html;
        let self = this;
        document.getElementById('tourn-bestof').value = this.bestOf;
        document.getElementById('tourn-bestof').onchange = function() {
            self.bestOf = Number(this.value);
            self.setup();
            self.renderBracket(self.visualRoot);
        };
        document.getElementById('admin-restart').onclick = function() {
            if (confirm('Restart tournament? All results will be lost.')) {
                self.setup();
                self.renderBracket(self.visualRoot);
            }
        };
        document.getElementById('admin-clear-history').onclick = function() {
            if (confirm('Clear tournament results history?')) {
                self.history = [];
                self.saveState();
                alert('History cleared.');
            }
        };
    };
    Tournament.prototype.renderHistory = function(panelId) {
        if (!this.history || !this.history.length || typeof document === 'undefined') return;
        let panel = typeof panelId === 'string' ? document.getElementById(panelId) : panelId;
        if (!panel) {
            panel = document.createElement('div');
            panel.id = panelId;
            document.body.appendChild(panel);
        }
        panel.innerHTML = '<h3>Tournament Results History</h3>';
        let html = '<ul class="tourn-history-list">';
        for (let i = this.history.length-1; i >= 0; i--) {
            let h = this.history[i];
            html += '<li>' +
                '<span>' + new Date(h.time).toLocaleString() + '</span>: ' +
                '<b>' + escapeHtml(h.champion && h.champion.name ? h.champion.name : '-') + '</b>' +
                ' (' + escapeHtml(h.name) + ')'</b>;
        }
        html += '</ul>';
        panel.innerHTML += html;
    };
    // --- Utility ---
    // Generates tree structure for the bracket
    function generateBracket(players, bestOf) {
        let n = players.length;
        let rounds = Math.log2(n);
        // Each round: half the matches
        function build(round, idx, parent) {
            if (round > rounds) return null;
            let match = new TournamentMatch({
                id: 'm_' + round + '_' + idx + '_' + Math.floor(Math.random()*1e8),
                round: round,
                number: idx,
                bestOf: bestOf,
                parentMatch: parent
            });
            if (round === 1) {
                match.player1 = players[idx * 2] || null;
                match.player2 = players[idx * 2 + 1] || null;
            }
            match.child1 = build(round + 1, idx >> 1, match);
            match.child2 = null; // unused, just single-elim tree
            return match;
        }
        // Render as array of rounds
        let round1 = [];
        for (let i = 0; i < n / 2; i++) {
            round1.push(build(1, i, null));
        }
        // uppermost root node
        function collectToArray(arr, node) {
            if (!node) return;
            arr.push(node);
            if (node.child1) collectToArray(arr, node.child1);
        }
        return round1;
    }
    // Flattens whole bracket to matches
    function flattenBracket(bracket) {
        let arr = [];
        function rec(node) {
            if (!node) return;
            arr.push(node);
            if (node.child1) rec(node.child1);
        }
        for (let b of bracket) rec(b);
        return arr;
    }
    function renderBracketTree(bracket) {
        let container = document.createElement('div');
        container.className = 'tourn-bracket-root';
        // Each bracket is a top-level seed
        for (let match of bracket) {
            container.appendChild(renderMatchNode(match));
        }
        return container;
    }
    function renderMatchNode(match, depth=0) {
        let matchDiv = document.createElement('div');
        matchDiv.className = 'tourn-match';
        matchDiv.style.marginLeft = (depth * 48) + 'px';
        let p1 = match.player1 ? escapeHtml(match.player1.name) : '-';
        let p2 = match.player2 ? escapeHtml(match.player2.name) : '-';
        matchDiv.innerHTML =
            '<div class="match-inner">' +
            '<div class="players">' +
                '<span class="player1" title="'+ p1 +'">' + p1 + '</span>' +
                ' vs ' +
                '<span class="player2" title="'+ p2 +'">' + p2 + '</span>' +
            '</div>' +
            '<div class="score">' +
                renderMatchScore(match) +
            '</div>' +
            (match.matchReplays.length ? renderMatchReplays(match) : '') +
            (match.getWinner() && match.parentMatch
                ? '<div class="winner">Winner: <b>' + escapeHtml(match.getWinner().name) + '</b></div>'
                : ''
            ) +
            '</div>';
        if (match.child1) {
            matchDiv.appendChild(renderMatchNode(match.child1, depth+1));
        }
        matchDiv.onclick = function(e) {
            e.stopPropagation();
            // Select match for reporting win as admin
            if (window.Tournament && window.Tournament.active && window.Tournament.active.adminMode) {
                window.Tournament.active.selectMatchForAdmin(match);
            }
        };
        return matchDiv;
    }
    function renderMatchScore(match) {
        let s = match.result;
        return '<span class="match-score">' +
            '(' + s.p1wins + '-' + s.p2wins +
            ' of ' + match.bestOf + ') ' +
            (s.completed ? '<b>Done</b>' : '') + '</span>';
    }
    function renderMatchReplays(match) {
        let out = '<div class="match-replays">Replays:';
        for (let i = 0; i < match.matchReplays.length; i++) {
            let url = match.matchReplays[i];
            out += ' <a href="' + encodeURI(url) + '" target="_blank">' + (i+1) + '</a>';
        }
        out += '</div>';
        return out;
    }
    function escapeHtml(str) {
        return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
          .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    // CSS inject
    function addBracketStyles() {
        if (document.getElementById('tourn-styles')) return;
        let style = document.createElement('style');
        style.id = 'tourn-styles';
        style.innerHTML = `
            .tourn-bracket-root { display: flex; flex-direction: row; gap: 18px; flex-wrap:wrap; align-items:flex-start; margin:18px auto; }
            .tourn-match {
                background:rgba(30,55,45,0.16);margin-bottom: 12px;padding:12px 18px 8px 12px;border-radius:10px;box-shadow:0 2px 8px rgba(0,0,0,0.09);
                font-size:1em;min-width:180px;position:relative;cursor:pointer;transition:border 0.2s;}
            .tourn-match:hover { border:2px solid #ffd700; }
            .tourn-match .players{font-weight:bold;font-size:1.11em;margin-bottom:8px;display:flex;gap:4px;align-items:center;}
            .tourn-match .player1, .tourn-match .player2{padding:2px 7px;border-radius:6px;background:rgba(80,90,200,.11);}
            .tourn-match .winner{color:#0ff;font-size:.93em;margin-top:4px;}
            .tourn-match .score{color:#eef;font-size:.96em;}
            .champion-celebration{text-align:center;border-radius:8px;padding:14px 28px;margin-bottom:11px;font-size:1.23em;box-shadow:0 8px 32px #afff0a44;color:#ffd700;background:linear-gradient(70deg,#33390011,#ffd70022,#00ffaa05);animation:championGlow 1s infinite alternate;}
            @keyframes championGlow {from {box-shadow:0 0 20px #fff70044;}  to {box-shadow:0 0 40px #fff700ff;} }
            .tourn-history-list{padding:0 0 0 12px;}
            .tourn-history-list li{margin:3px 0;}
            .tourn-admin-controls label{margin-right:8px;}
        `;
        document.head.appendChild(style);
    }
    // Save/load state
    function saveTournamentState(tourn) {
        // Only need id, completed matches, results, players, etc.
        return {
            id: tourn.id,
            name: tourn.name,
            players: tourn.players,
            bestOf: tourn.bestOf,
            matches: tourn.matches.map(function(m) {
                return {
                    id: m.id,
                    round: m.round,
                    number: m.number,
                    player1: m.player1,
                    player2: m.player2,
                    bestOf: m.bestOf,
                    result: m.result,
                    matchReplays: m.matchReplays
                };
            }),
            completed: tourn.completed,
            champion: tourn.champion,
            history: tourn.history
        };
    }
    function loadTournamentState(tourn, data) {
        if (!data.matches) return;
        tourn.id = data.id;
        tourn.name = data.name;
        tourn.players = data.players;
        tourn.bestOf = data.bestOf;
        tourn.completed = data.completed;
        tourn.champion = data.champion;
        tourn.history = data.history || [];
        // quick patch: only id, results, replays
        tourn.matches.forEach(function(m) {
            let found = data.matches.find(d => d.id === m.id);
            if (found) {
                m.result = found.result;
                m.matchReplays = found.matchReplays;
            }
        });
    }
    // --- Global singleton for integration ---
    let singleton = {
        Tournament: Tournament,
        active: null
    };
    if (typeof window !== 'undefined') {
        window.Tournament = singleton;
    }
    return singleton;
}));
