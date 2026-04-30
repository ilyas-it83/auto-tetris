// No test framework, simple assert-based test for AI difficulty config
function assert(cond, msg) {
    if (!cond) throw new Error(msg);
}

// Dummy game object for constructor
const dummyGame = {
    cols: 10,
    rows: 20,
    grid: Array(20).fill(null).map(()=>Array(10).fill(0)),
    pieces: {
        I: { shape: [[1, 1, 1, 1]], color: '#00ffff' },
        O: { shape: [[1, 1], [1, 1]], color: '#ffff00' },
        T: { shape: [[0, 1, 0], [1, 1, 1]], color: '#ff00ff' },
        S: { shape: [[0, 1, 1], [1, 1, 0]], color: '#00ff00' },
        Z: { shape: [[1, 1, 0], [0, 1, 1]], color: '#ff0000' },
        J: { shape: [[1, 0, 0], [1, 1, 1]], color: '#0000ff' },
        L: { shape: [[0, 0, 1], [1, 1, 1]], color: '#ffa500' }
    },
    getRandomPiece() { return { shape:[[1]],color:'#ffffff',x:0,y:0,type:'I' }; }
};

// AIPlayer definition (copied for testing)
// You would usually import the real js file.
// ... (omitted here for brevity)

function testDifficultyConfig() {
    const AIPlayer = window.AIPlayer || require('../js/ai-player.js').AIPlayer;
    const ai = new AIPlayer(dummyGame);
    const configs = AIPlayer.getDifficultyConfigs();
    assert(configs.beginner.weights.holes === -10, 'Beginner holes weight should be -10');
    assert(configs.intermediate.lookahead === 1, 'Intermediate lookahead should be 1');
    assert(configs.expert.search === 'beam', 'Expert search should be beam');
    assert(configs.expert.beamWidth === 8, 'Expert beamWidth should be 8');
    assert(configs.expert.speed < configs.beginner.speed, 'Expert should be faster than beginner');
    assert(typeof ai.getWeightDocumentation === 'function', 'AIPlayer.getWeightDocumentation exists');
    const doc = ai.getWeightDocumentation();
    assert(Array.isArray(doc) && doc.length === 3, 'Should have documentation for 3 levels');
}

function runTests() {
    try {
        testDifficultyConfig();
        console.log('All AI difficulty tests passed.');
    } catch (e) {
        console.error('Test failed:', e.message);
    }
}

if (typeof window !== 'undefined') {
    window.addEventListener('load', runTests);
} else {
    runTests();
}
