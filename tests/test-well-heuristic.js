// Simple assert utility
function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

// Mock TetrisGame for test
class MockGame {
  constructor() {
    this.cols = 10;
    this.rows = 20;
    this.pieces = {
      I: { shape: [[1, 1, 1, 1]], color: '#00ffff' },
      O: { shape: [[1, 1], [1, 1]], color: '#ffff00' },
      T: { shape: [[0, 1, 0], [1, 1, 1]], color: '#ff00ff' },
      S: { shape: [[0, 1, 1], [1, 1, 0]], color: '#00ff00' },
      Z: { shape: [[1, 1, 0], [0, 1, 1]], color: '#ff0000' },
      J: { shape: [[1, 0, 0], [1, 1, 1]], color: '#0000ff' },
      L: { shape: [[0, 0, 1], [1, 1, 1]], color: '#ffa500' }
    };
    this.grid = Array(this.rows).fill(null).map(() => Array(this.cols).fill(0));
    this.currentPiece = null;
    this.nextPiece = null;
  }
  // Dummy collision
  collision() { return false; }
  rotate() {}
}

function testWellDetection() {
  const game = new MockGame();
  const ai = new AIPlayer(game);

  // Form a left well:
  // Column 0 has height 1, column 1 has height 5
  for (let row = 15; row < 20; row++) {
    game.grid[row][1] = 1;
  }
  game.grid[19][0] = 0; // left column empty

  assert(ai.detectWell(game.grid) === 0, 'Left well detected');

  // Form a right well
  for (let row = 14; row < 20; row++) {
    game.grid[row][game.cols - 2] = 1;
  }
  game.grid[19][game.cols - 1] = 0;
  assert(ai.detectWell(game.grid) === game.cols - 1, 'Right well detected');

  // No well
  for (let row = 0; row < game.rows; row++) {
    for (let col = 0; col < game.cols; col++) {
      game.grid[row][col] = 0;
    }
  }
  assert(ai.detectWell(game.grid) === null, 'No well detected');
}

function testWellMaintenanceReward() {
  const game = new MockGame();
  const ai = new AIPlayer(game);

  // make left well
  for (let row = 17; row < 20; row++) {
    game.grid[row][1] = 1;
  }

  const score = ai.evaluatePosition(game.grid);
  assert(score > 0, 'Score rewards forming a well');
}

function testWellPenaltyIfFilled() {
  const game = new MockGame();
  const ai = new AIPlayer(game);

  // left well, but filled at bottom
  for (let row = 17; row < 20; row++) {
    game.grid[row][1] = 1;
  }
  game.grid[19][0] = 1;

  const score = ai.evaluatePosition(game.grid, 'T', 'O');
  assert(score < 0, 'Penalizes filling the well with non-I-piece');
}

function testTetrisBonus() {
  const game = new MockGame();
  const ai = new AIPlayer(game);
  // Well at left with depth >= 4, next piece I
  for (let row = 15; row < 20; row++) {
    game.grid[row][1] = 1;
  }

  const score = ai.evaluatePosition(game.grid, null, 'I');
  assert(score > 130, 'Bonus for I-piece and well ready');
}

function runAllTests() {
  testWellDetection();
  testWellMaintenanceReward();
  testWellPenaltyIfFilled();
  testTetrisBonus();
  console.log('All well heuristic tests passed!');
}

runAllTests();
