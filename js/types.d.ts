// types.d.ts
// TypeScript type definitions for Tetris core entities

/** Represents a single Tetris block color (non-empty cell) or 'garbage' */
type Cell = string | 0;

/**
 * Interface for the state of a falling piece
 */
interface Piece {
    shape: number[][];
    x: number;
    y: number;
    color: string;
    rotation: number;
    type: string;
}

/**
 * Interface for the Tetris game board
 */
interface Board {
    grid: Cell[][];
    cols: number;
    rows: number;
}

/**
 * Tetris game state
 */
interface GameState {
    grid: Cell[][];
    currentPiece: Piece | null;
    nextPiece: Piece | null;
    score: number;
    lines: number;
    level: number;
    comboCounter: number;
    maxCombo: number;
    comboGarbage: number;
    gameOver: boolean;
    paused: boolean;
}
