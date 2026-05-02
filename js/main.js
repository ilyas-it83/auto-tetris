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
}

function Leaderboard() {
    this.players = [];
}
Leaderboard.prototype.setPlayers = function(players) {
    this.players = players;
};
Leaderboard.prototype.getSorted = function() {
    return this.players.slice().sort(function(a,b){
        return b.rating - a.rating;
    });
};
Leaderboard.prototype.render = function(container) {
    container.innerHTML = '';
    let tbl = document.createElement('table');
    tbl.className = 'leaderboard-table';
    let hdr = document.createElement('tr');
    hdr.innerHTML = '<th>Rank</th><th>Name</th><th>ELO</th>';
    tbl.appendChild(hdr);
    let sorted = this.getSorted();
    sorted.forEach(function(p,i){
        let tr = document.createElement('tr');
        tr.innerHTML = `<td>${i+1}</td><td>${p.name}</td><td>${p.rating}</td>`;
        tbl.appendChild(tr);
    });
    container.appendChild(tbl);
};

// --- Puzzle Mode Integration ---
window.addEventListener('DOMContentLoaded',function(){
    game = new TetrisGame();
    ai = new AIPlayer(game);
    renderer = new Renderer(
        document.getElementById('game-canvas'),
        document.getElementById('next-canvas'),
        game
    );
    // Existing button support
    document.getElementById('start-btn').onclick=function(){ ai.enable(); };
    document.getElementById('pause-btn').onclick=function(){ ai.disable(); };
    document.getElementById('reset-btn').onclick=function(){ game.reset(); renderer.drawGrid(); };
    renderer.drawGrid();
    // --- PUZZLE MODE ---
    let puzzlePanel = document.createElement('div');
    puzzlePanel.id = 'puzzle-mode-panel';
    puzzlePanel.style.margin = '30px auto';
    puzzlePanel.style.background = 'rgba(0,0,0,0.17)';
    puzzlePanel.style.borderRadius = '10px';
    puzzlePanel.style.padding = '16px';
    let puzzleTitle = document.createElement('h2');
    puzzleTitle.innerText = 'Puzzle Mode';
    puzzlePanel.appendChild(puzzleTitle);
    let puzzleSelectDiv = document.createElement('div');
    puzzleSelectDiv.id = 'puzzle-selector';
    puzzlePanel.appendChild(puzzleSelectDiv);
    // Progress tracking
    let starsEarnedById = {};
    if(localStorage.getItem('tetris-puzzle-stars')){
        try{ starsEarnedById = JSON.parse(localStorage.getItem('tetris-puzzle-stars'))||{}; }catch(e){}
    }
    function saveStars(){
        localStorage.setItem('tetris-puzzle-stars',JSON.stringify(starsEarnedById));
    }
    // Puzzle Select Grid
    let puzzles = TetrisPuzzle.puzzles;
    TetrisPuzzleMode.makePuzzleSelector(
        puzzles,
        puzzleSelectDiv,
        function(puzzle){
            TetrisPuzzleMode.makePuzzleUI(
                puzzle,
                game,
                renderer,
                function(stars, moves){
                    starsEarnedById[puzzle.id]=Math.max(starsEarnedById[puzzle.id]||0,stars);
                    saveStars();
                },
                function(){ /* on exit */ }
            );
        },
        starsEarnedById
    );

    // Puzzle Editor Button
    let editorBtn = document.createElement('button');
    editorBtn.innerText = 'Create Custom Puzzle';
    editorBtn.style.marginTop = '10px';
    editorBtn.onclick = function(){
        TetrisPuzzleMode.makePuzzleEditor(function(puzzle){
            TetrisPuzzle.addPuzzle(puzzle);
            TetrisPuzzleMode.saveCustomPuzzles(TetrisPuzzle.puzzles);
            TetrisPuzzleMode.makePuzzleSelector(
                TetrisPuzzle.puzzles,
                puzzleSelectDiv,
                function(puzzle){ TetrisPuzzleMode.makePuzzleUI(
                    puzzle,game,renderer,
                    function(stars,moves){ starsEarnedById[puzzle.id]=Math.max(starsEarnedById[puzzle.id]||0,stars);saveStars(); },
                    function(){ }
                ); },
                starsEarnedById
            );
        });
    };
    puzzlePanel.appendChild(editorBtn);
    // Add panel to page
    document.body.appendChild(puzzlePanel);
    // Load saved custom puzzles on startup
    let customPuzzles = TetrisPuzzleMode.loadCustomPuzzles();
    if(Array.isArray(customPuzzles)&&customPuzzles.length){
        customPuzzles.forEach(p=>TetrisPuzzle.addPuzzle(p));
        TetrisPuzzleMode.makePuzzleSelector(TetrisPuzzle.puzzles,puzzleSelectDiv,
            function(puzzle){
                TetrisPuzzleMode.makePuzzleUI(puzzle,game,renderer,function(stars,moves){starsEarnedById[puzzle.id]=Math.max(starsEarnedById[puzzle.id]||0,stars);saveStars();},function(){ });
            },starsEarnedById);
    }
});
