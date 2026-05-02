// Node-only sanity test for Tetris logic. No external dependencies, just require js/game.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Find node executable; fail gracefully if missing
function nodeCheck() {
    try {
        const { execSync } = require('child_process');
        execSync('node -v');
    } catch (e) {
        console.error('Node.js runtime is required for running these tests.\n');
        process.exit(1);
    }
}
nodeCheck(); // Ensure node is present

const gamePath = path.join(__dirname, '../js/game.js');
const gameCode = fs.readFileSync(gamePath, 'utf8');
// Fake module
let module = { exports: {} };
// Remove "define" if present to avoid AMD issues in Node
global.define = undefined;
eval(gameCode);
const TetrisGame = module.exports.TetrisGame;

function testGridCreation() {
    const game = new TetrisGame();
    assert.strictEqual(game.grid.length, 20, 'Should have 20 rows');
    assert.strictEqual(game.grid[0].length, 10, 'Each row has 10 columns');
}

function testInitScore() {
    const game = new TetrisGame();
    assert.strictEqual(game.score, 0, 'Score starts at 0');
}

testGridCreation();
testInitScore();
console.log('Node Tetris simple logic tests passed.');
