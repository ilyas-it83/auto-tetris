// game.js
(function(global) {
class TetrisGame {
    constructor() {
        this.cols = 10;
        this.rows = 20;
        this.blockSize = 30;
        this.grid = this.createGrid();
        this.currentPiece = null;
        this.nextPiece = null;
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.gameOver = false;
        this.paused = false;
        // Combo System
        this.comboCounter = 0; // consecutive line clears
        this.maxCombo = 0;
        this.comboBreak = false;
        this.comboScoreTable = [0, 50, 100, 150]; // [none, 1, 2, 3+]
        this.comboMilestones = [2, 3, 5, 10];
        this.lastComboWas = 0;
        this.comboEffectTimer = 0;
        this.comboEffectType = '';
        this.comboDisplayTimer = 0;
        // Multiplayer combo garbage
        this.comboGarbage = 0;
        // Garbage System
        this.garbageQueue = 0; // Lines pending to be received (incoming)
        this.pendingSentGarbage = 0; // Lines recently sent (outgoing)
        this.visualIncomingGarbage = 0;
        this.visualOutgoingGarbage = 0;
        this.garbageRisingEvent = false;
        this.garbageRiseTimer = 0;
        this.garbageRiseRows = [];
        this.garbageVisualBarTimer = 0;
        this.garbageCancelTimer = 0;
        this.isMultiplayer = false; // for expansion
        this.incomingGarbageBarColor = '#f55';
        this.garbageNotify = { sent: 0, received: 0, timer: 0 };
        this.comboMultiplier = 0;
        // T-Spin tracking
        this.lockInWasTSpin = false;
        this.lockInWasMini = false;
        this.lockInTSpinLines = 0;
        this.pieces = {
            I: { shape: [[1,1,1,1]], color: '#00ffff', type: 'I' },
            O: { shape: [[1,1], [1,1]], color: '#ffff00', type: 'O' },
            T: { shape: [[0,1,0], [1,1,1]], color: '#ff00ff', type: 'T' },
            S: { shape: [[0,1,1], [1,1,0]], color: '#00ff00', type: 'S' },
            Z: { shape: [[1,1,0], [0,1,1]], color: '#ff0000', type: 'Z' },
            J: { shape: [[1,0,0], [1,1,1]], color: '#0000ff', type: 'J' },
            L: { shape: [[0,0,1], [1,1,1]], color: '#ffa500', type: 'L' }
        };
    }
    createGrid() {
        var grid = [];
        for(var row=0;row<this.rows;row++){
            var arr=[]; for(var col=0;col<this.cols;col++)arr.push(0);
            grid.push(arr);
        }
        return grid;
    }
    reset() {
        this.grid = this.createGrid();
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.gameOver = false;
        this.paused = false;
        this.maxCombo = 0;
        this.comboCounter = 0;
        this.comboBreak = false;
        this.currentPiece = this.randomPiece();
        this.nextPiece = this.randomPiece();
        this.garbageQueue = 0;
        this.pendingSentGarbage = 0;
        this.visualIncomingGarbage = 0;
        this.visualOutgoingGarbage = 0;
        this.garbageRisingEvent = false;
        this.garbageRiseTimer = 0;
        this.garbageRiseRows = [];
        this.comboEffectTimer = 0;
        this.comboEffectType = '';
        this.comboDisplayTimer = 0;
        this.comboGarbage = 0;
    }
    randomPiece() {
        var keys = Object.keys(this.pieces);
        var key = keys[Math.floor(Math.random() * keys.length)];
        var piece = JSON.parse(JSON.stringify(this.pieces[key]));
        piece.x = Math.floor(this.cols/2 - Math.ceil(piece.shape[0].length/2));
        piece.y = 0;
        piece.shape = JSON.parse(JSON.stringify(piece.shape));
        return piece;
    }
    collision(dx=0,dy=0,rot=null) {
        let shape = this.currentPiece.shape;
        if(rot!==null) {
            shape = this.rotateShape(shape, rot);
        }
        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    let x = this.currentPiece.x + col + dx;
                    let y = this.currentPiece.y + row + dy;
                    if (x < 0 || x >= this.cols || y >= this.rows) return true;
                    if (y >= 0 && this.grid[y][x]) return true;
                }
            }
        }
        return false;
    }
    rotate() {
        let newShape = this.rotateShape(this.currentPiece.shape, 1);
        let oldShape = this.currentPiece.shape;
        let kickTests = [
            {dx: 0, dy:0}, {dx:1, dy:0}, {dx:-1, dy:0}, {dx:0, dy:1}, {dx:0, dy:-1}
        ];
        for (let k=0;k<kickTests.length;k++){
            let dx = kickTests[k].dx, dy=kickTests[k].dy;
            let pieceTest = {
                x: this.currentPiece.x+dx,
                y: this.currentPiece.y+dy,
                shape: newShape
            };
            if (!this.collision(dx,dy,1)) {
                this.currentPiece.shape = newShape;
                this.currentPiece.x += dx;
                this.currentPiece.y += dy;
                return;
            }
        }
    }
    rotateShape(shape, rotAmount) {
        let result = shape;
        for (let rot=0;rot<rotAmount;rot++) {
        result = result[0].map((val, index) => result.map(row => row[index]).reverse());
        }
        return result;
    }
    drop() {
        if (!this.currentPiece) return;
        while (!this.collision(0,1)) {
            this.currentPiece.y++;
        }
        this.lockPiece();
    }
    softDrop() {
        if (!this.collision(0,1)) {
            this.currentPiece.y++;
        } else {
            this.lockPiece();
        }
    }
    moveLeft() {
        if (!this.collision(-1,0)) {
            this.currentPiece.x--;
        }
    }
    moveRight() {
        if (!this.collision(1,0)) {
            this.currentPiece.x++;
        }
    }
    // Combo logic - scoring table and update
    handleLineClear(clearedRows) {
        if (clearedRows > 0) {
            this.comboCounter++;
            this.maxCombo = Math.max(this.maxCombo, this.comboCounter);
            // combo scoring
            let comboScore = 0;
            if(this.comboCounter === 1) comboScore = this.comboScoreTable[1];
            else if(this.comboCounter === 2) comboScore = this.comboScoreTable[2];
            else if(this.comboCounter >= 3) comboScore = this.comboScoreTable[3];
            this.score += comboScore;
            this.lastComboWas = this.comboCounter;
            // Bonus audio/visual
            if (this.comboMilestones.includes(this.comboCounter)) {
                this.comboEffectTimer = 40; // frames
                this.comboEffectType = 'milestone';
                this._playComboSound();
            } else if (comboScore > 0) {
                this.comboEffectTimer = 24;
                this.comboEffectType = 'normal';
                this._playComboSound();
            }
            // Multiplayer garbage
            if (this.isMultiplayer) {
                let toSend = Math.floor(this.comboCounter / 2);
                this.comboGarbage = toSend;
                this.pendingSentGarbage += toSend;
                this.visualOutgoingGarbage += toSend;
                // Send to network code here, or queue
            }
        } else {
            // Combo broken
            if (this.comboCounter > 0) {
                this.comboBreak = true;
                this.comboCounter = 0;
                this.comboEffectTimer = 18;
                this.comboEffectType = 'break';
            }
            this.lastComboWas = 0;
        }
    }
    lockPiece() {
        // Place piece into grid
        let shape = this.currentPiece.shape;
        let placedBlocks = [];
        for (let row=0; row < shape.length; row++) {
            for (let col=0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    let x = this.currentPiece.x + col;
                    let y = this.currentPiece.y + row;
                    if (y >= 0 && y < this.rows) {
                        this.grid[y][x] = this.currentPiece.color;
                        placedBlocks.push({x, y});
                    }
                }
            }
        }
        // Check for line clears
        let cleared = this.checkLineClears();
        if (cleared > 0) {
            this.handleLineClear(cleared);
        } else {
            // Combo breaks because no lines cleared
            this.handleLineClear(0);
        }
        // Next piece
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.randomPiece();
        if (this.collision()) {
            this.gameOver = true;
        }
    }
    checkLineClears() {
        let linesCleared = 0;
        outer: for (let row=this.rows-1; row >=0; row--) {
            if (this.grid[row].every(cell => cell !== 0)) {
                linesCleared++;
                // clear row
                this.grid.splice(row, 1);
                // add empty row at top
                this.grid.unshift(new Array(this.cols).fill(0));
                row++;
            }
        }
        this.lines += linesCleared;
        // Classic Tetris: score for clearing lines
        if (linesCleared === 1) this.score += 100 * this.level;
        else if (linesCleared === 2) this.score += 300 * this.level;
        else if (linesCleared === 3) this.score += 500 * this.level;
        else if (linesCleared === 4) this.score += 800 * this.level;
        // level-up per 10 lines
        let newLevel = Math.floor(this.lines/10)+1;
        if (newLevel !== this.level) this.level = newLevel;
        return linesCleared;
    }
    getComboScore() {
        // Used by test or UI
        if (this.comboCounter === 1) return this.comboScoreTable[1];
        if (this.comboCounter === 2) return this.comboScoreTable[2];
        if (this.comboCounter >= 3) return this.comboScoreTable[3];
        return 0;
    }
    _playComboSound() {
        if(typeof document==='undefined') return;
        let audio = document.getElementById('combo-sound');
        if(!audio) return;
        try {
            audio.pause();
            audio.currentTime = 0;
            audio.volume = 0.5;
            audio.play();
        } catch(e){}
    }
    // Visual combo effect for renderer
    getComboEffectInfo() {
        if (!this.comboEffectTimer) return null;
        return { timer: this.comboEffectTimer, type: this.comboEffectType, counter: this.comboCounter, maxCombo: this.maxCombo, lastCombo: this.lastComboWas };
    }
    // For multiplayer expansion: report garbage to send
    consumeComboGarbage() {
        let sent = this.comboGarbage;
        this.comboGarbage = 0;
        return sent;
    }
    // For tests only
    _forceSetCombo(n) {
        this.comboCounter = n;
        this.maxCombo = Math.max(this.maxCombo, n);
    }
}
if(typeof module!=="undefined") module.exports=TetrisGame;
else global.TetrisGame = TetrisGame;
})(typeof window !== 'undefined' ? window : globalThis);
