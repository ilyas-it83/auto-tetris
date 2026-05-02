// tests/puzzle-mode.test.js
function assert(condition,msg){if(!condition)throw new Error('Assertion Failed: '+msg);}

(function(){
    // Test puzzle module loading
    assert(typeof TetrisPuzzle==='object','TetrisPuzzle module loaded');
    var easy = TetrisPuzzle.getPuzzlesByDifficulty('easy');
    assert(easy.length===5,'Should have 5 easy puzzles');
    var puzzle = TetrisPuzzle.getPuzzleById(1);
    assert(puzzle.name==='Clean the Row','First puzzle name');
    assert(Array.isArray(puzzle.board),'Puzzle board is array');
    assert(puzzle.maxMoves>=1,'maxMoves exists');
    // Add custom puzzle
    var testPuzzle = {name:'Test',difficulty:'easy',board:Array(20).fill(Array(10).fill(0)),pieceSequence:['I','T'],maxMoves:2};
    TetrisPuzzle.addPuzzle(testPuzzle);
    var id = TetrisPuzzle.puzzles.slice(-1)[0].id;
    assert(TetrisPuzzle.getPuzzleById(id).name==='Test','Custom puzzle added');
    // Test puzzle editor (mock)
    var editorCalled=false;
    TetrisPuzzleMode.makePuzzleEditor(function(pz){editorCalled=true;});
    assert(editorCalled===false,'Editor callback not triggered yet');
})();
