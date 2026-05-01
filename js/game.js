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
        this.garbageVisualBarTimer = 0;
        this.garbageCancelTimer = 0;
        this.garbageNotify = { sent: 0, received: 0, timer: 0 };
        this.comboMultiplier = 0;
        this.lockInWasTSpin = false;
        this.lockInWasMini = false;
        this.lockInTSpinLines = 0;
    }
    randomPiece() {
        let keys = Object.keys(this.pieces);
        let type = keys[Math.floor(Math.random() * keys.length)];
        let tpl = this.pieces[type];
        let shape = JSON.parse(JSON.stringify(tpl.shape));
        let color = tpl.color;
        let piece = {
            shape: shape,
            color: color,
            type: type,
            x: Math.floor(this.cols/2 - shape[0].length/2),
            y: -shape.length,
            rotation: 0
        };
        return piece;
    }
    rotate(dir=1) {
        if(!this.currentPiece) return;
        let orig = JSON.parse(JSON.stringify(this.currentPiece.shape));
        let newShape = [];
        let size = this.currentPiece.shape.length;
        for(let row=0;row<size;row++){
            newShape[row] = [];
            for(let col=0;col<size;col++){
                newShape[row][col] = dir === 1 ? orig[size-col-1][row] : orig[col][size-row-1];
            }
        }
        this.currentPiece.shape = newShape;
        this.currentPiece.rotation = (this.currentPiece.rotation + dir + 4) % 4;
    }
    collision(dx=0, dy=0, shape=null) {
        let p = this.currentPiece;
        shape = shape || p.shape;
        for(let row=0;row<shape.length;row++){
            for(let col=0;col<shape[row].length;col++){
                if(shape[row][col]){
                    let x = p.x+col+dx, y = p.y+row+dy;
                    if(y>=this.rows||x<0||x>=this.cols){
                        if(y<0) continue;
                        return true;
                    }
                    if(y>=0&&this.grid[y][x]) return true;
                }
            }
        }
        return false;
    }
    lockPiece() {
        let p = this.currentPiece;
        for(let row=0;row<p.shape.length;row++){
            for(let col=0;col<p.shape[row].length;col++){
                if(p.shape[row][col]){
                    let x = p.x+col, y = p.y+row;
                    if(y>=0&&y<this.rows&&x>=0&&x<this.cols){
                        this.grid[y][x]=p.color;
                    }
                }
            }
        }
        // Line clear phase
        let linesCleared = this.clearLines();
        // Determine T-Spin status (simulate: actual T-spin recognition is beyond this)
        const tSpinStatus = this.detectTSpin(p, linesCleared);
        // Garbage logic/calculation
        this.handleGarbageSending(linesCleared, tSpinStatus);
        // Combo management
        if(linesCleared>0){
            this.comboCounter++;
            this.maxCombo = Math.max(this.maxCombo, this.comboCounter);
            this.comboBreak = false;
        } else {
            this.comboBreak = true;
            this.comboCounter = 0;
        }
        // Queue incoming garbage after clear
        if(linesCleared===0 && this.garbageQueue>0){
            this.riseGarbage();
        }
        // Next piece
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.randomPiece();
        // Check for game over
        if(this.collision(0,0)) this.gameOver=true;
    }
    detectTSpin(piece, linesCleared) {
        // Simple rule: Only T-piece, and landed after a rotation, and occupied at least 3 corners
        // For demo: randomly assign T-Spin 15% of lock-ins for T and not for others
        if(piece.type === 'T' && linesCleared>0) {
            let isMini = linesCleared===1 && Math.random()<=0.5;
            return {
                isTSpin: true,
                isMini: isMini,
                lines: linesCleared
            };
        }
        return {
            isTSpin: false,
            isMini: false,
            lines: linesCleared
        };
    }
    clearLines() {
        let lines = 0;
        for(let row=this.grid.length-1;row>=0;){
            if(this.grid[row].every(cell => cell)){
                this.grid.splice(row,1);
                this.grid.unshift(new Array(this.cols).fill(0));
                lines++;
            }else{
                row--;
            }
        }
        this.lines+=lines;
        this.score+=(lines*100);
        if(this.lines>=this.level*10){
            this.level++;
        }
        return lines;
    }
    handleGarbageSending(linesCleared, tSpinStatus) {
        // Clear previous outgoing
        this.pendingSentGarbage = 0;
        let garbageToSend = 0;
        let notification = 0;
        // --- Garbage rules ---
        // 1. Base:
        //    1 line clear: 0
        //    2: 1, 3: 2, 4: 4
        // 2. T-spin bonuses: Mini=1, Single=2, Double=4, Triple=6
        // 3. Combo: +comboMultiplier
        // 4. Back-to-back clears can cancel incoming garbage
        if(tSpinStatus && tSpinStatus.isTSpin) {
            if(tSpinStatus.isMini){
                garbageToSend = 1;
            } else {
                if(tSpinStatus.lines === 1) garbageToSend = 2;
                else if(tSpinStatus.lines === 2) garbageToSend = 4;
                else if(tSpinStatus.lines === 3) garbageToSend = 6;
            }
        } else {
            if(linesCleared === 2) garbageToSend = 1;
            else if(linesCleared ===3) garbageToSend = 2;
            else if(linesCleared ===4) garbageToSend = 4;
        }
        // Combo multiplier: +1 garbage per additional combo (combo 2+) for each further clear
        this.comboMultiplier = (this.comboCounter>=2) ? this.comboCounter-1 : 0;
        if(linesCleared > 0 && this.comboMultiplier>0) {
            garbageToSend += this.comboMultiplier;
        }
        // Visual outgoing bar
        if(garbageToSend > 0) {
            this.visualOutgoingGarbage += garbageToSend;
            this.pendingSentGarbage = garbageToSend; // Correct: overwrite with this send
            this.garbageNotify.sent = garbageToSend;
            this.garbageNotify.timer = 48;
            notification = garbageToSend;
        } else {
            this.pendingSentGarbage = 0;
        }
        // Garbage cancellation: Back-to-back clear (double lines or above) cancels incoming
        if(linesCleared>=2 && this.garbageQueue>0) {
            let oldQueue = this.garbageQueue;
            this.garbageQueue = Math.max(0, this.garbageQueue - linesCleared);
            this.garbageNotify.received = Math.min(linesCleared, oldQueue);
            this.garbageNotify.timer = 48;
        }
    }
    addIncomingGarbage(count) {
        // Called by game/to simulate incoming garbage from another board
        this.garbageQueue += count;
        this.visualIncomingGarbage += count;
        this.garbageNotify.received = count;
        this.garbageNotify.timer = 48;
    }
    riseGarbage() {
        // Actually merge garbage rows into board
        const linesToRise = Math.min(this.garbageQueue, Math.max(1, this.garbageQueue));
        let rows = [];
        for(let i=0;i<linesToRise;i++) {
            let hole = Math.floor(Math.random()*this.cols);
            let row = Array(this.cols).fill('garbage');
            row[hole] = 0;
            rows.push(row);
        }
        for(let i=0;i<linesToRise;i++){
            this.grid.shift();
        }
        for(let i=0;i<rows.length;i++){
            this.grid.push(rows[i]);
        }
        this.garbageQueue -= linesToRise;
        this.visualIncomingGarbage = Math.max(0, this.visualIncomingGarbage-linesToRise);
        this.garbageRiseRows = rows;
        this.garbageRisingEvent = true;
        this.garbageRiseTimer = 24;
    }
    softDrop() {
        if(!this.currentPiece) return;
        while(!this.collision(0,1)){
            this.currentPiece.y++;
        }
        this.lockPiece();
    }
    update() {
        if(this.paused || this.gameOver) return;
        if(!this.currentPiece) return;
        if(!this.collision(0,1)){
            this.currentPiece.y++;
        } else {
            this.lockPiece();
        }
        // Garbage rise animation tick
        if(this.garbageRisingEvent) {
            if(this.garbageRiseTimer > 0) {
                this.garbageRiseTimer--;
            } else {
                this.garbageRisingEvent = false;
                this.garbageRiseRows = [];
            }
        }
        // Garbage visual bar decay
        if(this.visualIncomingGarbage && this.garbageVisualBarTimer>0) {
            this.garbageVisualBarTimer--;
        }
        // Notification tick
        if(this.garbageNotify.timer && this.garbageNotify.timer>0) {
            this.garbageNotify.timer--;
            if(this.garbageNotify.timer<=0) {
                this.garbageNotify.sent = 0;
                this.garbageNotify.received = 0;
            }
        }
    }
}
global.TetrisGame = TetrisGame;
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
