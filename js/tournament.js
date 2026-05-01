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
    "use strict";
    // ELO seeding
    function seedPlayers(players, by) {
        let arr = players.slice();
        if (by === 'elo') {
            arr.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        } else {
            // random
            for (let i = arr.length - 1; i > 0; i--) {
                let j = Math.floor(Math.random() * (i + 1));
                [arr[i], arr[j]] = [arr[j], arr[i]];
            }
        }
        return arr;
    }

    // Pad player list to bracket size
    function padPlayers(players, size) {
        let res = players.slice();
        while (res.length < size) {
            res.push(null);
        }
        return res;
    }

    // Generate matches for a round
    function generateMatches(playerList) {
        let n = playerList.length;
        let arr = [];
        for (let i = 0; i < n; i += 2) {
            arr.push({
                left: playerList[i],
                right: playerList[i + 1],
                result: null,
                winner: null,
                loser: null,
                nextMatch: null,
                round: null,
                matchId: null,
                scores: null,
                replay: null
            });
        }
        return arr;
    }

    // The tournament class
    function Tournament(opts) {
        opts = opts || {};
        this.players = Array.isArray(opts.players) ? opts.players.slice() : [];
        this.bracketSize = opts.bracketSize || nextPow2(this.players.length);
        this.bestOf = Math.max(1, opts.bestOf || 1);
        this.seedBy = opts.seedBy || 'random';
        this.rounds = [];
        this.champion = null;
        this.matchMap = {};
        this.initialize();
    }

    // Next power of 2
    function nextPow2(n) {
        return Math.pow(2, Math.ceil(Math.log2(n)));
    }

    Tournament.prototype.initialize = function() {
        let seeds = seedPlayers(this.players, this.seedBy);
        let bracketPlayers = padPlayers(seeds, this.bracketSize);
        // Generate bracket rounds
        let currentRound = 1;
        let roundPlayers = bracketPlayers;
        let rounds = [];
        while (roundPlayers.length > 1) {
            let matches = generateMatches(roundPlayers);
            matches.forEach(function(match, i) {
                match.round = currentRound;
                match.matchId = 'R' + currentRound + 'M' + i;
            });
            rounds.push(matches);
            // Setup next round's players as null for now; they will be filled as matches are won
            roundPlayers = new Array(matches.length).fill(null);
            currentRound++;
        }
        if (roundPlayers.length === 1) {
            // Final match (if bracket size was 2, this happens right away)
            // There's already one last round
        }
        this.rounds = rounds;
        // Link matches/nextMatch for advancement
        for (let r = 0; r < this.rounds.length - 1; r++) {
            for (let m = 0; m < this.rounds[r].length; m++) {
                let match = this.rounds[r][m];
                let nextIdx = Math.floor(m / 2);
                let next = this.rounds[r + 1][nextIdx];
                match.nextMatch = next;
            }
        }
        // Map by id for lookups
        this.matchMap = {};
        for (let r = 0; r < this.rounds.length; r++) {
            for (let m = 0; m < this.rounds[r].length; m++) {
                let match = this.rounds[r][m];
                this.matchMap[match.matchId] = match;
            }
        }
        this.champion = null;
    };

    // Get matches for round (1-based index, e.g. 1 for first round)
    Tournament.prototype.getMatchesForRound = function(roundNum) {
        return this.rounds[roundNum - 1] ? this.rounds[roundNum - 1].slice() : [];
    };

    // Record a match result
    Tournament.prototype.recordMatch = function(match, scores, winner, replay) {
        if (!match || match.result) return;
        // If match includes a bye (null opponent), winner must be present
        // Set result
        match.scores = Array.isArray(scores) ? scores.slice() : null;
        match.result = {
            scores: match.scores,
            winner: winner,
            loser: (match.left === winner ? match.right : match.left),
            replay: replay || null
        };
        match.winner = winner;
        match.loser = (match.left === winner ? match.right : match.left);
        match.replay = replay || null;
        // Advance winner to next match if bracket not complete
        if (match.nextMatch) {
            // Place winner in next round's slot
            let next = match.nextMatch;
            if (next.left == null) {
                next.left = winner;
            } else if (next.right == null) {
                next.right = winner;
            }
        }
        // If last round, declare champion
        let lastRound = this.rounds.length - 1;
        if (this.rounds[lastRound] && this.rounds[lastRound][0] === match && winner) {
            this.champion = winner;
        }
    };

    // Get champion (if determined, else null)
    Tournament.prototype.getChampion = function() {
        return this.champion;
    };

    // Exported
    return {
        Tournament: Tournament
    };
}));
