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
        this.garbageQueue = 0; // incoming garbage lines
        this.pendingSentGarbage = 0; // outgoing garbage lines to show notification
        this.visualIncomingGarbage = 0; // for visual bar
        this.visualOutgoingGarbage = 0; // for visual outgoing bar
        this.garbageRisingEvent = false; // animate rising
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
        // Garbage visual notification
        this.garbageNotify = { sent: 0, received: 0, timer: 0 };
        this.combo = 0;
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
        // Garbage related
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
        this.comboEffectTimer = 0;
        this.comboEffectType = '';
        this.comboMilestone = false;
        this.comboDisplayTimer = 0;
        this.lastComboWas = 0;
        this.combo = 0;
        this.garbageNotify = { sent: 0, received: 0, timer: 0 };
        this.updateComboUI();
    }
    randomPiece() {
        const types = Object.keys(this.pieces);
        const t = types[Math.floor(Math.random()*types.length)];
        const piece = JSON.parse(JSON.stringify(this.pieces[t]));
        piece.x = Math.floor(this.cols/2) - Math.floor(piece.shape[0].length/2);
        piece.y = 0;
        return piece;
    }
    collision(dx=0, dy=0, testShape) {
        let px = this.currentPiece.x + dx;
        let py = this.currentPiece.y + dy;
        let shape = testShape || this.currentPiece.shape;
        for(let row=0;row<shape.length;row++){
            for(let col=0;col<shape[row].length;col++){
                if(shape[row][col]){
                    let x = px + col;
                    let y = py + row;
                    if(x<0||x>=this.cols||y<0||y>=this.rows||this.grid[y]&&this.grid[y][x]){
                        return true;
                    }
                }
            }
        }
        return false;
    }
    rotate() {
        const shape = this.currentPiece.shape;
        const N = shape.length;
        let newShape = [];
        for(let row=0;row<N;row++){
            newShape[row]=[];
            for(let col=0;col<N;col++){
                newShape[row][col]=shape[N-col-1]&&shape[N-col-1][row]?shape[N-col-1][row]:0;
            }
        }
        if(!this.collision(0,0,newShape)){
            this.currentPiece.shape=newShape;
        }
    }
    softDrop() {
        if(!this.gameOver && !this.paused) {
            if(!this.collision(0,1)) {
                this.currentPiece.y++;
            } else {
                this.placePiece();
            }
        }
    }
    hardDrop() {
        while(!this.collision(0,1)){
            this.currentPiece.y++;
        }
        this.placePiece();
    }
    move(dx) {
        if(!this.collision(dx,0)){
            this.currentPiece.x += dx;
        }
    }
    placePiece() {
        const p = this.currentPiece;
        for(let row=0;row<p.shape.length;row++){
            for(let col=0;col<p.shape[row].length;col++){
                if(p.shape[row][col]){
                    let x = p.x+col;
                    let y = p.y+row;
                    if(y<0) {
                        this.gameOver = true;
                        return;
                    }
                    this.grid[y][x] = p.color;
                }
            }
        }
        const cleared = this.clearLines();
        this.handleComboSystem(cleared);
        this.spawnNextPiece();
    }
    clearLines() {
        let linesCleared = 0;
        for(let row=this.rows-1;row>=0;row--){
            if(this.grid[row].every(cell=>cell!==0)){
                this.grid.splice(row,1);
                this.grid.unshift(new Array(this.cols).fill(0));
                linesCleared++;
                row++;
            }
        }
        if(linesCleared>0) {
            this.lines+=linesCleared;
            this.score+=linesCleared*100; // Base score for lines (not counting combos)
            this.level = 1+Math.floor(this.lines/10);
        }
        return linesCleared;
    }
    // === Combo System Core ===
    handleComboSystem(linesCleared) {
        // (combo system relies on line clear events)
        let comboBroken = false;
        if(linesCleared>0) {
            this.comboCounter++;
            // Combo scoring
            let awarded = 0;
            if (this.comboCounter === 1) {
                awarded = this.comboScoreTable[1];
            } else if (this.comboCounter === 2) {
                awarded = this.comboScoreTable[2];
            } else if (this.comboCounter >= 3) {
                awarded = this.comboScoreTable[3];
            }
            this.score += awarded;
            // Combo garbage (multiplayer)
            if (this.isMultiplayer) {
                let garbage = Math.floor(this.comboCounter/2);
                if(garbage>0) {
                    this.sendComboGarbage(garbage);
                }
            }
            // Max combo
            if (this.comboCounter > this.maxCombo) {
                this.maxCombo = this.comboCounter;
            }
            // Milestone effect (visual/audio) for milestones
            if (this.comboMilestones.indexOf(this.comboCounter)!=-1 || this.comboCounter>0 && this.comboCounter%5===0) {
                this.comboMilestone = true;
                this.comboEffectType = 'milestone';
                this.comboEffectTimer = 32;
            } else {
                this.comboMilestone = false;
                this.comboEffectType = 'combo';
                this.comboEffectTimer = 16;
            }
            this.lastComboWas = this.comboCounter;
            this.comboBreak = false;
            this.comboDisplayTimer = 24;
            this.playComboSound();
        } else {
            if(this.comboCounter>0) {
                comboBroken = true;
            }
            this.comboCounter = 0;
            this.comboBreak = true;
            this.comboDisplayTimer = 0;
            this.comboEffectTimer = 0;
            this.comboEffectType = '';
        }
        this.updateComboUI(comboBroken);
    }
    sendComboGarbage(lines) {
        // For multiplayer only; just accumulate for this local demo
        this.pendingSentGarbage += lines;
        this.visualOutgoingGarbage += lines;
        this.garbageNotify.sent = lines;
        this.garbageNotify.timer = 20;
    }
    playComboSound() {
        var sound = null;
        if(typeof window !=='undefined')
            sound = document.getElementById('combo-sound');
        if(sound) {
            try { sound.currentTime=0; sound.play(); } catch(e){}
        }
    }
    updateComboUI(comboBroken) {
        if(typeof document === 'undefined') return;
        const comboBox = document.getElementById('combo');
        if(comboBox)comboBox.textContent = this.comboCounter>0?this.comboCounter:'0';
        const maxComboBox=document.getElementById('max-combo');
        if(maxComboBox) {
            maxComboBox.textContent = 'Max Combo: ' + this.maxCombo;
        }
        // Combo visual effect
        const effectBox = document.getElementById('combo-effect');
        if(effectBox) {
            if(this.comboEffectTimer>0&&this.comboCounter>0) {
                effectBox.style.display='block';
                if(this.comboEffectType==='milestone'){
                    effectBox.textContent = 'Combo x'+this.comboCounter+'!';
                    effectBox.style.color = '#ffd700';
                    effectBox.style.textShadow = '0 0 12px #00fa8b,0 0 18px #ffd700';
                } else {
                    effectBox.textContent = 'Combo x'+this.comboCounter;
                    effectBox.style.color = '#00ffa0';
                    effectBox.style.textShadow = '0 0 6px #222,0 0 16px #00ffa0';
                }
            } else {
                effectBox.style.display='none';
            }
            if(comboBroken) {
                effectBox.style.display='block';
                effectBox.textContent = 'Combo Broken';
                effectBox.style.color = '#fff';
                effectBox.style.textShadow = '0 0 10px #c00';
                setTimeout(()=>{effectBox.style.display='none';},700);
            }
        }
    }
    updateComboEffectTimers() {
        if(this.comboEffectTimer>0) {
            this.comboEffectTimer--;
        }
        if(this.comboDisplayTimer>0) {
            this.comboDisplayTimer--;
        }
    }
    spawnNextPiece() {
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.randomPiece();
        // If spawn collides instantly, game is over
        if(this.collision(0,0)) {
            this.gameOver = true;
        }
    }
    tickComboTimers() {
        this.updateComboEffectTimers();
        this.updateComboUI(false);
    }
    // Call this every game tick in main loop
    handleVisualUpdates() {
        this.tickComboTimers();
    }
}
if(typeof window!=="undefined")window.TetrisGame=TetrisGame;
if(typeof module!=='undefined'&&module.exports)module.exports=TetrisGame;
})(typeof window !== 'undefined' ? window : globalThis);
