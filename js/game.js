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
        this.comboCounter = 0; // Consecutive line clear streak: resets on no clear
        this.maxCombo = 0;
        this.comboBreak = false;
        this.lastComboWas = 0;
        this.comboEffectTimer = 0;
        this.comboMilestone = false;
        this.comboScoreTable = [0, 50, 100, 150]; // [none, 1, 2, 3+]
        this.comboAudio = null;
        this.comboDisplayTimer = 0;
        this.comboMilestones = [2, 3, 5, 10];
        this.comboEffectType = '';
        // Garbage System
        this.garbageQueue = 0;
        this.pendingSentGarbage = 0;
        this.visualIncomingGarbage = 0;
        this.visualOutgoingGarbage = 0;
        this.garbageRisingEvent = false;
        this.garbageRiseTimer = 0;
        this.garbageRiseRows = [];
        this.garbageVisualBarTimer = 0;
        this.garbageCancelTimer = 0;
        this.garbageComboMultiplier = 0;
        this.lastClearType = null;
        this.lastWasTSpin = false;
        this.lastWasMini = false;
        this.comboGarbage = 0;
        this.isMultiplayer = false;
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
    }
    randomPiece() {
        const types = Object.keys(this.pieces);
        const t = types[Math.floor(Math.random()*types.length)];
        const pdef = this.pieces[t];
        // shallow copy, but fit for immutable updates here
        return {
            ...pdef,
            x: Math.floor(this.cols/2) - Math.ceil(pdef.shape[0].length/2),
            y: 0
        };
    }
    spawnPiece() {
        this.currentPiece = this.nextPiece || this.randomPiece();
        this.nextPiece = this.randomPiece();
        this.currentPiece.x = Math.floor(this.cols/2) - Math.ceil(this.currentPiece.shape[0].length/2);
        this.currentPiece.y = 0;
        if(this.collision(0,0)){
            this.gameOver = true;
        }
    }
    collision(dx=0, dy=0, shapeOverride) {
        const p = this.currentPiece;
        const shape = shapeOverride || p.shape;
        for(let row=0;row<shape.length;row++){
            for (let col=0;col<shape[row].length;col++) {
                if (!shape[row][col]) continue;
                let x = p.x + col + dx,
                    y = p.y + row + dy;
                if (x<0 || x>=this.cols || y>=this.rows)
                    return true;
                if (y>=0 && this.grid[y][x]) return true;
            }
        }
        return false;
    }
    rotate() {
        if (!this.currentPiece) return;
        const shape = this.currentPiece.shape;
        // Rotate right
        const rotated = [];
        for(let c=0;c<shape[0].length;c++){
            let newRow = [];
            for(let r=shape.length-1;r>=0;r--){
                newRow.push(shape[r][c]);
            }
            rotated.push(newRow);
        }
        if (!this.collision(0,0,rotated)) {
            this.currentPiece.shape = rotated;
        }
    }
    move(dx, dy) {
        if (!this.currentPiece) return;
        if(!this.collision(dx,dy)){
            this.currentPiece.x += dx;
            this.currentPiece.y += dy;
        }
    }
    drop() {
        if (!this.currentPiece) return;
        while (!this.collision(0, 1)) {
            this.currentPiece.y++;
        }
        this.placePiece();
    }
    placePiece() {
        var linesCleared = 0;
        if (!this.currentPiece) return;
        for (var row=0; row<this.currentPiece.shape.length; row++) {
            for(var col=0; col<this.currentPiece.shape[row].length; col++){
                if(this.currentPiece.shape[row][col]){
                    let x = this.currentPiece.x + col,
                        y = this.currentPiece.y + row;
                    if (x>=0 && x<this.cols && y>=0 && y<this.rows) {
                        this.grid[y][x] = this.currentPiece.color;
                    }
                }
            }
        }
        // Check lines
        let lines=[];
        for (let r=0;r<this.rows;r++) {
            if (this.grid[r].every(cell=>cell!==0)) lines.push(r);
        }
        linesCleared = lines.length;
        lines.forEach(idx=>{
            this.grid.splice(idx,1);
            this.grid.unshift(new Array(this.cols).fill(0));
        });
        if(linesCleared>
0) {
            this.lines += linesCleared;
            // Combo system:
            this.comboCounter++;
            if(this.comboCounter>this.maxCombo) this.maxCombo = this.comboCounter;
            this.comboBreak = false;
            this.lastComboWas = this.comboCounter;
        } else {
            this.comboBreak = this.comboCounter>0;
            if(this.comboCounter>0){
                this.lastComboWas = this.comboCounter;
            }
            this.comboCounter = 0;
        }
        this.score += 100*linesCleared;
        this.level = 1 + Math.floor(this.lines/10);
        this.spawnPiece();
    }
}
if (typeof global !== 'undefined') {
    global.TetrisGame = TetrisGame;
    if (typeof module !== 'undefined' && module.exports) module.exports = TetrisGame;
}
})(typeof window !== 'undefined' ? window : this);
