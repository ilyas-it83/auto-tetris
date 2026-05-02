// main.js
let game;
let ai;
let renderer;
let gameLoop;
let aiLoop;
let garbageTestInterval = null;
let player = null;
let allPlayers = [];
let queue = null;
let leaderboard = null;
let tournament = null;

if (typeof window !== 'undefined') {
    window.Matchmaking = window.Matchmaking || {};
}
if (typeof global !== 'undefined' && !global.window) {
    global.Matchmaking = global.Matchmaking || {};
}

// --- Player & Leaderboard code from matchmaking.js ---
function Player(id, name) {
    this.id = id;
    this.name = name;
    this.rating = 1500;
    this.isProvisional = true;
    this.gamesPlayed = 0;
    this.ratingHistory = [{rating: 1500}];
    this.matchHistory = [];
}
Player.prototype.updateRating = function(opponentElo, result) {
    var prev = this.rating;
    this.rating = Matchmaking.calculateElo(this.rating, opponentElo, result, this.gamesPlayed);
    this.gamesPlayed++;
    this.isProvisional = this.gamesPlayed < 10;
    this.ratingHistory.push({rating: this.rating});
};
Player.prototype.addMatch = function(match) {
    this.matchHistory.push(match);
};
Player.prototype.displayProfile = function() {
    if (typeof document === 'undefined') return;
    let pf = document.getElementById('player-profile');
    if (!pf) {
        pf = document.createElement('div');
        pf.id = 'player-profile';
        pf.className = 'player-profile';
        document.body.insertBefore(pf, document.body.firstChild);
    }
    let hist = this.ratingHistory.map(function(entry,i){
        return [i, entry.rating];
    });
    let svg = '';
    if (hist.length > 1) {
        let w = 200, h = 80, minR = Math.min(...hist.map(r=>r[1])), maxR = Math.max(...hist.map(r=>r[1]));
        minR = Math.min(minR, 1400); maxR = Math.max(maxR, 1600);
        let pts = hist.map(function(r,i){
            let x = Math.round(i / (hist.length-1) * (w-8)) + 4;
            let y = Math.round(h-4 - (r[1]-minR)/(maxR-minR)*(h-8)) + 4;
            return x+','+y;
        }).join(' ');
        svg = '<svg width="'+w+'" height="'+h+'" style="vertical-align:middle;display:block;margin:auto"><polyline fill="none" stroke="#02f" stroke-width="2" points="'+pts+'" /><circle r="3" cx="'+(Math.round((hist.length-1)/(hist.length-1)*(w-8))+4)+'" cy="'+(Math.round(h-4 - (hist[hist.length-1][1]-minR)/(maxR-minR)*(h-8))+4)+'" fill="#4fc3f7" /></svg>';
    }
    pf.innerHTML =
        '<h3>Profile</h3>' +
        '<b>'+this.name+'</b><br>' +
        'ELO: <span id="player-rating">'+this.rating+'</span>' + (this.isProvisional ? ' <span style="color:#ffd700;font-size:0.9em" title="Provisional">(P)</span>': '') + '<br>' +
        'Games: '+this.gamesPlayed + '<br>' +
        svg + '<div style="margin-top:8px;color:#aaa;font-size:0.9em">ELO rating history</div>';
};

function Leaderboard() {
    this.players = [];
}
Leaderboard.prototype.setPlayers = function(players) {
    this.players = players;
};
Leaderboard.prototype.getSorted = function() {
    return this.players.slice().sort(function(a,b){ return b.rating - a.rating; });
};
Leaderboard.prototype.render = function(elementId) {
    if (typeof document === 'undefined') return;
    let wrap = document.getElementById(elementId);
    if (!wrap) return;
    let list = this.getSorted();
    let out = '<h3>Leaderboard</h3><table style="width:100%;color:#fff;background:rgba(0,0,0,0.13);border-radius:8px"><tr><th>Name</th><th>ELO</th></tr>';
    for (let i=0; i<list.length && i<10; ++i) {
        out+='<tr><td>'+list[i].name+'</td><td>'+list[i].rating+'</td></tr>';
    }
    out+='</table>';
    wrap.innerHTML = out;
};

// --------- SFX (Sound Effects): Setup SFX hooks and patch game events ---------
window.addEventListener('DOMContentLoaded', function() {
    // Load SFX engine
    if (typeof window.TetrisSFX === 'undefined') {
        var sfxScript = document.createElement('script');
        sfxScript.src = 'js/sfx.js';
        sfxScript.onload = setupSFX;
        document.head.appendChild(sfxScript);
    } else {
        setupSFX();
    }
    function setupSFX() {
        // Instantiate TetrisSFX only once
        let sfx = window.TetrisSFX;
        // Patch TetrisGame methods for SFX hooks
        if (window.TetrisGame && !window.TetrisGame.__SFX_PATCHED) {
            let proto = window.TetrisGame.prototype;
            // Rotate
            let origRotate = proto.rotate;
            proto.rotate = function() {
                let ret = origRotate.apply(this, arguments);
                if (!this.gameOver && this.sfx && this.sfx.isEnabled()) this._playSFX('rotate');
                return ret;
            };
            // Move Left/Right
            let origMove = proto.move;
            proto.move = function(dx, skipSFX) {
                let ret = origMove.call(this, dx);
                if (!this.gameOver && this.sfx && this.sfx.isEnabled() && !skipSFX) this._playSFX('move');
                return ret;
            };
            // Soft Drop
            let origSoftDrop = proto.softDrop;
            proto.softDrop = function() {
                let ret = origSoftDrop.apply(this, arguments);
                if (!this.gameOver && this.sfx && this.sfx.isEnabled()) this._playSFX('softdrop');
                return ret;
            };
            // Hard Drop
            let origHardDrop = proto.hardDrop;
            proto.hardDrop = function() {
                let ret = origHardDrop.apply(this, arguments);
                if (!this.gameOver && this.sfx && this.sfx.isEnabled()) this._playSFX('harddrop');
                return ret;
            };
            // Hold Piece
            if (proto.holdPiece) {
                let origHold = proto.holdPiece;
                proto.holdPiece = function() {
                    let ret = origHold.apply(this, arguments);
                    if (!this.gameOver && this.sfx && this.sfx.isEnabled()) this._playSFX('holdswap');
                    return ret;
                };
            }
            // Clear Lines
            let origClearLines = proto.clearLines;
            proto.clearLines = function() {
                let prevLines = this.lines;
                let cleared = origClearLines.apply(this, arguments);
                if (cleared && cleared.length > 0 && this.sfx && this.sfx.isEnabled()) {
                    let c = cleared.length;
                    this._playSFX('lineclear', {count: c});
                }
                return cleared;
            };
            // T-spin detection: if game has T-spin event function, wrap and hook for SFX
            if (proto.checkTSpin) {
                let origTSpin = proto.checkTSpin;
                proto.checkTSpin = function() {
                    let res = origTSpin.apply(this, arguments);
                    if (res && this.sfx && this.sfx.isEnabled()) {
                        this._playSFX('tspin');
                    }
                    return res;
                };
            }
            // Level Up
            let origLevelUp = proto.levelUp;
            if (origLevelUp) {
                proto.levelUp = function() {
                    let ret = origLevelUp.apply(this, arguments);
                    if (this.sfx && this.sfx.isEnabled()) this._playSFX('levelup');
                    return ret;
                };
            }
            // Game Over: find setGameOver or endGame
            if (proto.setGameOver) {
                let origGO = proto.setGameOver;
                proto.setGameOver = function() {
                    let ret = origGO.apply(this, arguments);
                    if (this.sfx && this.sfx.isEnabled()) this._playSFX('gameover');
                    return ret;
                };
            } else if (proto.endGame) {
                let origGO = proto.endGame;
                proto.endGame = function() {
                    let ret = origGO.apply(this, arguments);
                    if (this.sfx && this.sfx.isEnabled()) this._playSFX('gameover');
                    return ret;
                };
            }
            window.TetrisGame.__SFX_PATCHED = true;
        }
    }
});

// ... rest of main.js unchanged, including game/ai/renderer initialization and game loop ...
