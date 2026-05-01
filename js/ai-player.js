// AIPlayer class supports both heuristic and neural network (NN) AI
// All vanilla JS, compatible with TensorFlow.js loaded via <script> (no npm/build needed)

// Simple TensorFlow.js loader. Only loads if NN mode is used.
function loadTFJS(callback) {
    if (window.tf) return callback(window.tf);
    var script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs/dist/tf.min.js';
    script.onload = function() { callback(window.tf); };
    document.head.appendChild(script);
}

class AIPlayer {
    constructor(game) {
        this.game = game;
        this.enabled = false;
        this.mode = 'heuristic'; // 'heuristic' or 'nn'
        this.nnReady = false;
        this.tf = null;
        this.model = null;
        this.modelLoaded = false;
        this.lastState = null;
        this.lastAction = null;
        this.modelSaveKey = 'tetris_nn_model';
        this.trainingMode = false;
        this.memory = [];
        this.memoryLimit = 10000;
        this.epsilon = 0.1; // exploration rate
        this.gamma = 0.99; // discount factor
        this.trainingEpisodes = 0;
        this.maxEpisodes = 2000;
        this.rewards = [];
    }

    enable() {
        this.enabled = true;
    }

    disable() {
        this.enabled = false;
    }

    setMode(mode) {
        if (mode === 'nn') {
            if (!window.tf) {
                loadTFJS(tf => {
                    this.tf = tf;
                    this.initNN();
                });
            } else {
                this.tf = window.tf;
                this.initNN();
            }
            this.mode = 'nn';
            this.nnReady = true;
        } else {
            this.mode = 'heuristic';
        }
    }

    // --- Heuristic AI (original)
    evaluatePosition(testGrid) {
        let score = 0;
        let holes = 0;
        let heights = new Array(this.game.cols).fill(0);
        let completedLines = 0;

        for (let col = 0; col < this.game.cols; col++) {
            for (let row = 0; row < this.game.rows; row++) {
                if (testGrid[row][col]) {
                    heights[col] = this.game.rows - row;
                    break;
                }
            }
        }

        for (let col = 0; col < this.game.cols; col++) {
            let blockFound = false;
            for (let row = 0; row < this.game.rows; row++) {
                if (testGrid[row][col]) {
                    blockFound = true;
                } else if (blockFound) {
                    holes++;
                }
            }
        }

        for (let row = 0; row < this.game.rows; row++) {
            if (testGrid[row].every(cell => cell !== 0)) {
                completedLines++;
            }
        }

        let bumpiness = 0;
        for (let col = 0; col < this.game.cols - 1; col++) {
            bumpiness += Math.abs(heights[col] - heights[col + 1]);
        }

        const avgHeight = heights.reduce((a, b) => a + b, 0) / heights.length;

        score -= holes * 50;
        score -= bumpiness * 10;
        score -= avgHeight * 5;
        score += completedLines * 100;

        return score;
    }

    findBestMove() {
        if (!this.game.currentPiece || !this.enabled) return null;
        if (this.mode === 'nn' && this.nnReady && this.model) {
            return this.findNNMove();
        }
        // Heuristic search
        let bestScore = -Infinity;
        let bestMove = null;
        const originalPiece = JSON.parse(JSON.stringify(this.game.currentPiece));
        for (let rotation = 0; rotation < 4; rotation++) {
            for (let x = -2; x < this.game.cols + 2; x++) {
                this.game.currentPiece = JSON.parse(JSON.stringify(originalPiece));
                for (let r = 0; r < rotation; r++) {
                    this.game.rotate();
                }
                this.game.currentPiece.x = x;
                this.game.currentPiece.y = 0;
                if (this.game.collision()) continue;
                while (!this.game.collision(0, 1)) {
                    this.game.currentPiece.y++;
                }
                const testGrid = this.game.grid.map(row => [...row]);
                for (let row = 0; row < this.game.currentPiece.shape.length; row++) {
                    for (let col = 0; col < this.game.currentPiece.shape[row].length; col++) {
                        if (this.game.currentPiece.shape[row][col]) {
                            const gridX = this.game.currentPiece.x + col;
                            const gridY = this.game.currentPiece.y + row;
                            if (
                                gridY >= 0 &&
                                gridY < this.game.rows &&
                                gridX >= 0 &&
                                gridX < this.game.cols
                            ) {
                                testGrid[gridY][gridX] = 1;
                            }
                        }
                    }
                }
                const score = this.evaluatePosition(testGrid);
                if (score > bestScore) {
                    bestScore = score;
                    bestMove = { rotation, x };
                }
            }
        }
        this.game.currentPiece = originalPiece;
        return bestMove;
    }

    // --- Neural Network AI (Deep Q-Network, web inference/training!)
    initNN() {
        if (this.model) return;
        // Board (10x20) + next piece (7x1 one-hot) -> [input]
        const inputShape = [this.game.rows, this.game.cols + 1]; // +1 for next
        this.model = this.tf.sequential();
        this.model.add(this.tf.layers.conv2d({
            inputShape: [this.game.rows, this.game.cols + 1, 1], // [H,W,1]
            filters: 16,
            kernelSize: 3,
            activation: 'relu',
            padding: 'same'
        }));
        this.model.add(this.tf.layers.conv2d({
            filters: 32,
            kernelSize: 3,
            activation: 'relu',
            padding: 'same'
        }));
        this.model.add(this.tf.layers.flatten());
        this.model.add(this.tf.layers.dense({ units: 64, activation: 'relu' }));
        // Output: possible moves (each action = (rotation, x-position))
        // We enumerate all legal moves as actions
        const actionsCount = this._enumerateActions().length;
        this.model.add(this.tf.layers.dense({ units: actionsCount, activation: 'linear' }));
        this.model.compile({ optimizer: this.tf.train.adam(0.001), loss: 'meanSquaredError' });
        this.nnReady = true;
    }

    _getStateTensor() {
        // Prepare input : [rows, cols+1] with next piece one-hot as last column
        const gridArr = this.game.grid.map(row => row.map(cell => cell ? 1 : 0));
        let nextOneHot = [0,0,0,0,0,0,0]; // I,O,T,S,Z,J,L
        if (this.game.nextPiece && this.game.nextPiece.type) {
            const types = ['I','O','T','S','Z','J','L'];
            nextOneHot[types.indexOf(this.game.nextPiece.type)] = 1;
        }
        let input = gridArr.map(row => [...row, 0]);
        for (let r = 0; r < this.game.rows; r++) {
            input[r][this.game.cols] = (r<nextOneHot.length) ? nextOneHot[r] : 0;
        }
        let tensor = this.tf.tensor(input).expandDims(0).expandDims(-1); // [1,H,W,1]
        return tensor;
    }

    _enumerateActions() {
        // All legal (rotation, x) for current piece
        const actions = [];
        if (!this.game.currentPiece) return actions;
        const originalPiece = JSON.parse(JSON.stringify(this.game.currentPiece));
        for (let rotation = 0; rotation < 4; rotation++) {
            for (let x = -2; x < this.game.cols + 2; x++) {
                this.game.currentPiece = JSON.parse(JSON.stringify(originalPiece));
                for (let r = 0; r < rotation; r++) this.game.rotate();
                this.game.currentPiece.x = x;
                this.game.currentPiece.y = 0;
                if (this.game.collision()) continue;
                actions.push({rotation, x});
            }
        }
        this.game.currentPiece = originalPiece;
        return actions;
    }

    findNNMove() {
        // NN inference: input state -> Q-values for each action
        const tf = this.tf;
        if (!tf || !this.model || !this.nnReady) return this.findBestMove(); // fallback
        const actions = this._enumerateActions();
        if (actions.length === 0) return this.findBestMove();
        const stateTensor = this._getStateTensor();
        const qVals = this.model.predict(stateTensor).dataSync();
        stateTensor.dispose();
        let best = 0;
        if (this.trainingMode && Math.random() < this.epsilon) {
            best = Math.floor(Math.random()*actions.length);
        } else {
            best = qVals.indexOf(Math.max.apply(null, qVals));
        }
        return actions[best];
    }

    makeMove() {
        if (!this.game.currentPiece || !this.enabled) return;
        let move = this.findBestMove();
        if (this.mode === 'nn' && this.nnReady && this.model) {
            move = this.findNNMove();
        }
        if (!move) return;
        // Apply move: rotation, x
        for (let r = 0; r < move.rotation; r++) {
            this.game.rotate();
        }
        this.game.currentPiece.x = move.x;
        // Drop piece
        while (!this.game.collision(0, 1)) {
            this.game.currentPiece.y++;
        }
        // Commit piece
        this.game.placePiece();
        // For training mode: record state/action
        if (this.mode === 'nn' && this.trainingMode) {
            this.lastState = this._getStateTensor();
            this.lastAction = move;
        }
    }

    // --- Training and evaluation ---
    startTraining() {
        this.setMode('nn');
        this.trainingMode = true;
        this.epsilon = 0.2;
        this.trainingEpisodes = 0;
        this.memory = [];
    }

    stopTraining() {
        this.trainingMode = false;
        this.epsilon = 0.05;
    }

    saveModel() {
        if (!this.model || !this.nnReady) return;
        this.model.save('localstorage://' + this.modelSaveKey);
    }

    async loadModel() {
        if (!window.tf) {
            loadTFJS(tf => {
                this.tf = tf;
                this._doLoadModel();
            });
        } else {
            this.tf = window.tf;
            await this._doLoadModel();
        }
    }

    async _doLoadModel() {
        try {
            this.model = await this.tf.loadLayersModel('localstorage://' + this.modelSaveKey);
            this.nnReady = true;
        } catch (e) {
            alert('No saved NN model found.');
        }
    }

    // Reward shaping: +rows cleared, -holes, -game over
    recordReward(reward, done=false) {
        if (!this.trainingMode || !this.mode==='nn') return;
        if (!this.lastState || !this.lastAction) return;
        const actionIdx = this._enumerateActions().findIndex(a => a.rotation===this.lastAction.rotation && a.x===this.lastAction.x);
        if (actionIdx === -1) return;
        const entry = {
            state: this.lastState.clone(),
            action: actionIdx,
            reward,
            done
        };
        this.memory.push(entry);
        if (this.memory.length > this.memoryLimit) {
            const removed = this.memory.shift();
            removed.state.dispose();
        }
    }

    async trainNN(batchSize=64) {
        if (!this.model || !this.nnReady) return;
        if (this.memory.length < batchSize) return;
        const tf = this.tf;
        // Sample batch
        const batch = [];
        for (let i=0;i<batchSize;i++) {
            batch.push(this.memory[Math.floor(Math.random()*this.memory.length)]);
        }
        const states = tf.concat(batch.map(b => b.state)); // [batch,H,W,1]
        const qTargets = [];
        const qPreds = this.model.predict(states);
        const qArr = qPreds.arraySync();
        for (let i=0;i<batch.length;i++) {
            const b = batch[i];
            let q = qArr[i];
            let maxQ = b.done ? 0 : Math.max.apply(null, q);
            let newQ = q.slice();
            newQ[b.action] = b.reward + this.gamma * maxQ;
            qTargets.push(newQ);
        }
        await this.model.fit(states, tf.tensor2d(qTargets), {epochs:1});
        states.dispose();
        qPreds.dispose();
    }

    // --- Comparison: heuristic vs NN performance ---
    async evaluate(mode='nn', games=50) {
        this.mode = mode;
        let scores = [];
        for (let i=0;i<games;i++) {
            this.game.reset();
            this.enable();
            while (!this.game.gameOver) {
                this.makeMove();
            }
            scores.push(this.game.score);
        }
        const avg = scores.reduce((a,b)=>a+b,0)/scores.length;
        alert(mode + ' AI avg score in '+games+' games: '+avg);
        this.disable();
    }

}

// For UI: expose nn controls
window.addEventListener('load', function() {
    const nnBtn = document.createElement('button');
    nnBtn.textContent = 'NN AI Mode';
    nnBtn.style.margin = '10px';
    const controls = document.querySelector('.controls') || document.body;
    controls.appendChild(nnBtn);
    nnBtn.addEventListener('click', function() {
        if (window.ai) {
            ai.setMode('nn');
            alert('Switched to Neural Network AI mode!');
        }
    });

    // Training controls
    const trainBtn = document.createElement('button');
    trainBtn.textContent = 'Train NN';
    trainBtn.style.margin = '10px';
    controls.appendChild(trainBtn);
    trainBtn.addEventListener('click', function() {
        if (window.ai) {
            ai.startTraining();
            alert('NN Training started (will record gameplay, use browser localStorage to save weights)');
        }
    });

    const stopTrainBtn = document.createElement('button');
    stopTrainBtn.textContent = 'Stop Training';
    stopTrainBtn.style.margin = '10px';
    controls.appendChild(stopTrainBtn);
    stopTrainBtn.addEventListener('click', function() {
        if (window.ai) {
            ai.stopTraining();
            ai.saveModel();
            alert('NN Training stopped, model saved locally.');
        }
    });

    // Evaluation controls
    const evalBtn = document.createElement('button');
    evalBtn.textContent = 'Compare NN vs Heuristic';
    evalBtn.style.margin = '10px';
    controls.appendChild(evalBtn);
    evalBtn.addEventListener('click', function() {
        if (window.ai) {
            ai.evaluate('heuristic', 10).then(()=>ai.evaluate('nn',10));
        }
    });

    // Load model button
    const loadBtn = document.createElement('button');
    loadBtn.textContent = 'Load Saved NN';
    loadBtn.style.margin = '10px';
    controls.appendChild(loadBtn);
    loadBtn.addEventListener('click', function() {
        if (window.ai) {
            ai.loadModel();
        }
    });
});
