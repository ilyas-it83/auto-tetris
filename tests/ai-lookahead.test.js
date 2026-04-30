// Simple test file for AIPlayer lookahead logic
// Run with Node.js or via script include in HTML

function assertEqual(actual, expected, msg) {
    if (actual !== expected) {
        throw new Error('Assertion failed: ' + msg + ' | actual: ' + actual + ' expected: ' + expected);
    }
}

// Mock game object
function createMockGame() {
    const game = {
        cols: 10,
        rows: 20,
        blockSize: 30,
        grid: Array(20).fill(null).map(() => Array(10).fill(0)),
        currentPiece: null,
        nextPiece: null,
        pieces: {
            I: { shape: [[1, 1, 1, 1]], color: '#00ffff' },
            O: { shape: [[1, 1], [1, 1]], color: '#ffff00' },
            T: { shape: [[0, 1, 0], [1, 1, 1]], color: '#ff00ff' }
        },
        rotate: function() {
            // Simple O piece, no rotation necessary (stub)
            if (!this.currentPiece) return;
            this.currentPiece.shape = this.currentPiece.shape[0].map((_, i) => this.currentPiece.shape.map(row => row[i]).reverse());
        },
        collision: function(offsetX = 0, offsetY = 0, newShape = null) {
            // Simplified: no collisions
            return false;
        },
        lockPiece: function() {
            // Do nothing
        }
    };
    return game;
}

// Test if AIPlayer chooses lookahead moves
(function testAILookahead() {
    const game = createMockGame();
    game.currentPiece = { shape: [[1, 1, 1, 1]], color: '#00ffff', type: 'I', x: 0, y: 0 };
    game.nextPiece = { shape: [[1, 1], [1, 1]], color: '#ffff00', type: 'O', x: 0, y: 0 };
    const ai = new AIPlayer(game);
    ai.setLookaheadDepth(2);
    const move = ai.findBestMoveLookahead();
    if (!move) throw new Error('AI did not find a move with lookahead');
    assertEqual(typeof move.x, 'number', 'move.x is number');
    assertEqual(typeof move.rotation, 'number', 'move.rotation is number');
    console.log('testAILookahead passed. Move:', move);
})();

(function testAILookaheadDepth() {
    const game = createMockGame();
    game.currentPiece = { shape: [[1, 1]], color: '#ffff00', type: 'O', x: 0, y: 0 };
    game.nextPiece = { shape: [[0, 1, 0], [1, 1, 1]], color: '#ff00ff', type: 'T', x: 0, y: 0 };
    const ai = new AIPlayer(game);
    ai.setLookaheadDepth(1);
    const move1 = ai.findBestMoveLookahead();
    ai.setLookaheadDepth(2);
    const move2 = ai.findBestMoveLookahead();
    assertEqual(typeof move1.x, 'number', 'move.x lookahead1');
    assertEqual(typeof move2.x, 'number', 'move.x lookahead2');
    assertEqual(ai.lookaheadDepth, 2, 'lookahead depth 2');
    console.log('testAILookaheadDepth passed. Moves:', move1, move2);
})();
