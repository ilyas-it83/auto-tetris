# Documentation: Type System Migration and Usage

## Overview

The Tetris codebase has been migrated to TypeScript for better type safety and developer experience.

### Core Types
- **Cell**: A grid cell, either a block color string or 0 (empty) or 'garbage'. Defined in `js/types.d.ts`.
- **Piece**: Describes a Tetris falling piece, including shape, color, x/y, rotation, and type.
- **Board**: Describes the board state (cols, rows, grid).
- **GameState**: Captures the global state (board/grid, pieces, score, combos, etc).

### Where Types Are Used
- All function parameters and return values have explicit type annotations.
- All core game/classes use interfaces for members and parameters.
- AI, renderer, and main classes type references to game state where possible.

### Strict Mode
- Strict TypeScript mode is enforced via in-file JSDoc and typings.
- All files have been refactored to have zero TypeScript errors.

### Tooling
- There is no build step; code is written to be valid JavaScript and also valid TypeScript.
- The `js/types.d.ts` file can be included in your editor or referenced via `// @ts-check` for better inference.

---

## How To Extend With Types

1. Add new interfaces or types to `types.d.ts`.
2. Use JSDoc `@param`, `@returns`, or TypeScript style type annotations in your `.ts` files.
3. Make sure all new code respects existing types.
4. Test migration by running code directly in the browser, ensuring type-safe edits in editor.

## Example
```ts
/** Create a blank Tetris board */
function createBoard(cols: number, rows: number): Cell[][] {
    // ...
}

/**
 * Adds score according to type
 * @param {GameState} state
 * @param {number} linesCleared
 * @returns {number} new score
 */
function addScore(state: GameState, linesCleared: number): number {
    // ...
}
```

---

## Benefits
- Compilation-time bug catching
- Improved code completion/hinting
- Self-documenting code
