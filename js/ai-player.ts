// ai-player.ts
class AIPlayer {
    game: any;
    enabled: boolean;
    constructor(game: any) {
        this.game = game;
        this.enabled = false;
    }
    enable(): void { this.enabled = true; }
    disable(): void { this.enabled = false; }

    evaluatePosition(testGrid: Cell[][]): number {
        let score = 0;
        let holes = 0;
        let heights = new Array(this.game.cols).fill(0);
        let completedLines = 0;
        for (let col = 0; col < this.game.cols; col++) {
            for (let row = 0; row < this.game.rows; row++) {
                if (testGrid[row][col]) {
                    heights[col] = this.game.rows - row;
                    break;
                }
            }
        }
        for (let col = 0; col < this.game.cols; col++) {
            let blockFound = false;
            for (let row = 0; row < this.game.rows; row++) {
                if (testGrid[row][col]) {
                    blockFound = true;
                } else if (blockFound) {
                    holes++;
                }
            }
        }
        for (let row = 0; row < this.game.rows; row++) {
            if (testGrid[row].every(cell => cell !== 0)) {
                completedLines++;
            }
        }
        let bumpiness = 0;
        for (let col = 0; col < this.game.cols - 1; col++) {
            bumpiness += Math.abs(heights[col] - heights[col + 1]);
        }
        const avgHeight = heights.reduce((a: number, b: number) => a + b, 0) / heights.length;
        score -= holes * 50;
        score -= bumpiness * 10;
        score -= avgHeight * 5;
        score += completedLines * 100;
        return score;
    }
    findBestMove(): any {
        if (!this.game.currentPiece || !this.enabled) return null;
        let bestScore = -Infinity;
        let bestMove = null;
        const originalPiece = JSON.parse(JSON.stringify(this.game.currentPiece));
        for (let rotation = 0; rotation < 4; rotation++) {
            for (let x = -2; x < this.game.cols + 2; x++) {
                this.game.currentPiece = JSON.parse(JSON.stringify(originalPiece));
                for (let r = 0; r < rotation; r++) {
                    this.game.rotate();
                }
                this.game.currentPiece.x = x;
                this.game.currentPiece.y = 0;
                if (this.game.collision()) continue;
                while (!this.game.collision(0, 1)) {
                    this.game.currentPiece.y++;
                }
                const testGrid = this.game.grid.map((row: Cell[]) => [...row]);
                for (let row = 0; row < this.game.currentPiece.shape.length; row++) {
                    for (let col = 0; col < this.game.currentPiece.shape[row].length; col++) {
                        if (this.game.currentPiece.shape[row][col]) {
                            const gridX = this.game.currentPiece.x + col;
                            const gridY = this.game.currentPiece.y + row;
                            if (gridY >= 0 && gridY < this.game.rows && gridX >= 0 && gridX < this.game.cols) {
                                testGrid[gridY][gridX] = this.game.currentPiece.color;
                            }
                        }
                    }
                }
                const score = this.evaluatePosition(testGrid);
                if (score > bestScore) {
                    bestScore = score;
                    bestMove = {
                        rotation,
                        x: this.game.currentPiece.x,
                        y: this.game.currentPiece.y
                    };
                }
            }
        }
        this.game.currentPiece = originalPiece;
        return bestMove;
    }
}
