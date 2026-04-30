# Auto-Playing Tetris

A web-based Tetris game with an AI auto-player that plays the game automatically using position evaluation heuristics.

## Features

- **Classic Tetris Gameplay**: Traditional Tetris mechanics with seven tetromino pieces (I, O, T, S, Z, J, L)
- **AI Auto-Player**: Intelligent AI that evaluates board positions and makes optimal moves
- **Score Tracking**: Keep track of your score, lines cleared, and current level
- **Next Piece Preview**: See what piece is coming next
- **Ghost Piece**: Visual guide showing where the current piece will land
- **Responsive Design**: Beautiful gradient UI with smooth animations

## How It Works

### Game Engine (`js/game.js`)
- Manages the game grid (10x20)
- Handles piece spawning, rotation, and collision detection
- Implements line clearing and scoring system
- Tracks game state (score, level, lines)

### AI Player (`js/ai-player.js`)
The AI evaluates potential moves using a heuristic-based approach:
- **Hole Penalty**: Avoids creating holes in the grid
- **Bumpiness Penalty**: Prefers smoother column heights
- **Height Penalty**: Keeps the stack low
- **Line Clear Bonus**: Prioritizes completing lines

For each piece, the AI:
1. Tries all possible rotations (0-3)
2. Tries all possible horizontal positions
3. Simulates dropping the piece
4. Evaluates the resulting board position
5. Selects the move with the highest score

### Renderer (`js/renderer.js`)
- Draws the game grid and pieces on canvas
- Renders the ghost piece (semi-transparent preview)
- Displays the next piece
- Updates score and statistics

## Getting Started

Simply open `index.html` in a web browser. The game will load with a basic grid displayed.

### Controls
- **Start AI**: Begin automatic gameplay
- **Pause**: Pause/resume the game
- **Reset**: Reset the game to initial state

## Development Roadmap

See the `issues/backlog.json` file for planned features and enhancements, including:
- Enhanced AI algorithms
- Sound effects and animations
- Difficulty levels and speed controls
- Visual improvements
- GitHub Pages deployment

## Technologies

- Pure JavaScript (ES6+)
- HTML5 Canvas
- CSS3 with gradients and animations

## License

MIT License - feel free to use and modify as needed.
