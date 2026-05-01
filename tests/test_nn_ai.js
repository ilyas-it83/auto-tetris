// Basic assert testing for NN AI functionality
// To run: include <script src="../js/ai-player.js"></script> and this file in a test HTML
// Or run with node (after requiring tfjs)

function assert(cond, msg) {
  if (!cond) throw new Error('Assertion failed: ' + msg);
}

function dummyGame() {
    return {
        cols: 10,
        rows: 20,
        grid: Array(20).fill(null).map(()=>Array(10).fill(0)),
        nextPiece: { type: 'T' },
        currentPiece: { type:'T', shape:[[0,1,0],[1,1,1]], x:5, y:0 }
    };
}

window.addEventListener('load', function() {
    var game = dummyGame();
    var ai = new AIPlayer(game);
    ai.setMode('nn');
    setTimeout(() => {
        assert(ai.nnReady, 'NN should be ready');
        // Check state tensor
        var tensor = ai._getStateTensor();
        assert(tensor.shape[1] === game.rows, 'Tensor rows');
        assert(tensor.shape[2] === game.cols+1, 'Tensor cols+1');
        tensor.dispose();
        // Enumerate actions
        var actions = ai._enumerateActions();
        assert(actions.length > 0, 'Actions for piece');
        // Model outputs
        var st = ai._getStateTensor();
        var out = ai.model.predict(st);
        assert(out.shape[1] === actions.length, 'Output Q-values per action');
        st.dispose();
        out.dispose();
        console.log('NN AI test passed!');
        alert('NN AI Test passed!');
    }, 1000);
});
