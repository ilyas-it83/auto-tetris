// Simple test runner for ghost piece logic
// To run: open tests/test-ghost-piece.html, or run with Node if canvas-polyfill is available

function assert(condition, message) {
  if (!condition) throw new Error('Assert failed: ' + (message || ''));
}

// Mock minimal TetrisGame for ghost logic
class MockGame {
  constructor() {
    this.cols = 10;
    this.rows = 20;
    this.blockSize = 30;
    this.grid = Array(this.rows).fill(null).map(() => Array(this.cols).fill(0));
    this.currentPiece = {
      shape: [[1, 1, 1, 1]], // I piece
      color: '#00ffff',
      x: 3,
      y: 0,
      type: 'I'
    };
  }
  collision(offsetX = 0, offsetY = 0, newShape = null) {
    const shape = newShape || this.currentPiece.shape;
    const x = this.currentPiece.x + offsetX;
    const y = this.currentPiece.y + offsetY;
    for (let row = 0; row < shape.length; row++) {
      for (let col = 0; col < shape[row].length; col++) {
        if (shape[row][col]) {
          const newX = x + col;
          const newY = y + row;
          if (newX < 0 || newX >= this.cols || newY >= this.rows) return true;
          if (newY >= 0 && this.grid[newY][newX]) return true;
        }
      }
    }
    return false;
  }
}

function testGhostDrop() {
  let game = new MockGame();
  let piece = game.currentPiece;
  let ghostY = piece.y;
  while (!game.collision(0, ghostY - piece.y + 1)) {
    ghostY++;
  }
  assert(ghostY === 19 - piece.shape.length + 1, 'Ghost piece drops correctly to bottom');
}

testGhostDrop();

console.log('testGhostDrop passed.');
