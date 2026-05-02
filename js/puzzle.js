// puzzle.js
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TetrisPuzzle = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function () {
    /**
     * Puzzle definition:
     * - id: unique number
     * - difficulty: 'easy'|'medium'|'hard'
     * - name: string
     * - board: 20x10 array (rows)
     * - pieceSequence: array of piece types (e.g. ['I','T','O','L'])
     * - maxMoves: N
     * - optimalSolution: array of moves (for replay, optional)
     * - hint: string (optional)
     */

    let puzzles = [
        // ---- Easy ----
        {
            id: 1,
            difficulty: 'easy',
            name: 'Clean the Row',
            board: [
                ...Array(19).fill(Array(10).fill(0)),
                [1, 1, 1, 1, 1, 1, 1, 1, 0, 0]
            ],
            pieceSequence: ['I'],
            maxMoves: 1,
            optimalSolution: [{piece: 'I', x: 8, rotation: 0}],
            hint: 'Place the I-piece to clear the row.'
        },
        {
            id: 2,
            difficulty: 'easy',
            name: 'Fill the Gap',
            board: [
                ...Array(18).fill(Array(10).fill(0)),
                [1,1,1,1,0,0,1,1,1,1],
                [1,1,1,1,0,0,1,1,1,1]
            ],
            pieceSequence: ['O'],
            maxMoves: 1,
            optimalSolution: [{piece: 'O', x: 4, rotation: 0}],
            hint: 'Placing O will fill the gap.'
        },
        {
            id: 3,
            difficulty: 'easy',
            name: 'Double Trouble',
            board: [
                ...Array(17).fill(Array(10).fill(0)),
                [1,1,1,1,1,1,1,1,0,0],
                [1,1,1,1,1,1,1,1,0,0],
                [1,1,1,1,1,1,1,1,0,0]
            ],
            pieceSequence: ['I','I'],
            maxMoves: 2,
            optimalSolution: [
                {piece: 'I', x: 8, rotation: 0},
                {piece: 'I', x: 8, rotation: 0}
            ],
            hint: 'You get two I pieces.'
        },
        {
            id: 4,
            difficulty: 'easy',
            name: 'Tidy Up',
            board: [
                ...Array(19).fill(Array(10).fill(0)),
                [1,1,1,0,0,1,1,1,0,0]
            ],
            pieceSequence: ['L'],
            maxMoves: 1,
            optimalSolution: [{piece: 'L', x: 3, rotation: 0}],
            hint: 'The L piece can tidy this mess.'
        },
        {
            id: 5,
            difficulty: 'easy',
            name: 'The Cleaner',
            board: [
                ...Array(18).fill(Array(10).fill(0)),
                [1,1,1,1,1,1,1,1,1,0],
                [1,1,1,1,1,1,1,1,1,0]
            ],
            pieceSequence: ['I','I'],
            maxMoves: 2,
            optimalSolution: [
                {piece: 'I', x: 9, rotation: 1},
                {piece: 'I', x: 9, rotation: 1}
            ],
            hint: 'Vertical I pieces can clear the right.'
        },
        // ---- Medium ----
        {
            id: 6,
            difficulty: 'medium',
            name: 'Thread the Needle',
            board: [
                ...Array(18).fill(Array(10).fill(0)),
                [1,0,1,1,1,1,1,1,0,1],
                [1,1,1,1,0,0,1,1,1,1]
            ],
            pieceSequence: ['I','T'],
            maxMoves: 2,
            optimalSolution: [
                {piece: 'I', x: 4, rotation: 0},
                {piece: 'T', x: 6, rotation: 1}
            ],
            hint: 'Maneuver the I piece carefully.'
        },
        {
            id: 7,
            difficulty: 'medium',
            name: 'Block Party',
            board: [
                ...Array(18).fill(Array(10).fill(0)),
                [1,1,1,0,0,0,1,1,1,0],
                [1,1,0,1,1,1,0,1,1,1]
            ],
            pieceSequence: ['O','T'],
            maxMoves: 2,
            optimalSolution: [
                {piece: 'O', x: 3, rotation: 0},
                {piece: 'T', x: 6, rotation: 2}
            ],
            hint: 'Use the O and T pieces to clear.'
        },
        {
            id: 8,
            difficulty: 'medium',
            name: 'Almost Perfect',
            board: [
                ...Array(19).fill(Array(10).fill(0)),
                [1,1,0,1,1,0,1,1,0,1]
            ],
            pieceSequence: ['S','Z'],
            maxMoves: 2,
            optimalSolution: [
                {piece: 'S', x: 2, rotation: 0},
                {piece: 'Z', x: 7, rotation: 3}
            ],
            hint: 'Clear using S then Z.'
        },
        {
            id: 9,
            difficulty: 'medium',
            name: 'The Impossible',
            board: [
                ...Array(18).fill(Array(10).fill(0)),
                [1,1,1,1,1,1,1,1,1,1],
                [1,0,0,0,0,0,0,0,0,1]
            ],
            pieceSequence: ['I','O','T'],
            maxMoves: 3,
            optimalSolution: [
                {piece: 'O', x: 1, rotation: 0},
                {piece: 'I', x: 4, rotation: 0},
                {piece: 'T', x: 5, rotation: 1}
            ],
            hint: 'Carefully recreate a path.'
        },
        {
            id: 10,
            difficulty: 'medium',
            name: 'The Fork',
            board: [
                ...Array(18).fill(Array(10).fill(0)),
                [1,0,1,0,1,0,1,0,1,0],
                [0,1,0,1,0,1,0,1,0,1]
            ],
            pieceSequence: ['T','T'],
            maxMoves: 2,
            optimalSolution: [
                {piece: 'T', x: 2, rotation: 1},
                {piece: 'T', x: 6, rotation: 3}
            ],
            hint: 'Use both T pieces.'
        },
        // ---- Hard ----
        {
            id: 11,
            difficulty: 'hard',
            name: 'Tunnel Vision',
            board: [
                ...Array(18).fill(Array(10).fill(0)),
                [1,1,1,1,1,0,0,1,1,1],
                [1,0,0,0,1,0,0,0,0,1]
            ],
            pieceSequence: ['I','S','Z'],
            maxMoves: 3,
            optimalSolution: [
                {piece: 'I', x: 5, rotation: 0},
                {piece: 'S', x: 2, rotation: 2},
                {piece: 'Z', x: 7, rotation: 2}
            ],
            hint: 'Clear using I, S, and Z.'
        },
        {
            id: 12,
            difficulty: 'hard',
            name: 'Triple Threat',
            board: [
                ...Array(17).fill(Array(10).fill(0)),
                [1,1,1,1,0,1,1,0,1,1],
                [1,1,0,1,1,1,0,1,1,0],
                [0,0,1,0,0,1,0,0,1,0]
            ],
            pieceSequence: ['L','J','T'],
            maxMoves: 3,
            optimalSolution: [
                {piece: 'L', x: 2, rotation: 1},
                {piece: 'J', x: 6, rotation: 2},
                {piece: 'T', x: 4, rotation: 0}
            ],
            hint: 'Solve with L, J, T.'
        },
        {
            id: 13,
            difficulty: 'hard',
            name: 'The Stack',
            board: [
                ...Array(19).fill(Array(10).fill(0)),
                [1,1,1,1,1,1,1,1,1,1]
            ],
            pieceSequence: ['I','O','T','J'],
            maxMoves: 4,
            optimalSolution: [
                {piece: 'I', x: 0, rotation: 0},
                {piece: 'O', x: 8, rotation: 0},
                {piece: 'T', x: 5, rotation: 1},
                {piece: 'J', x: 2, rotation: 0}
            ],
            hint: 'Stack pieces orderly.'
        },
        {
            id: 14,
            difficulty: 'hard',
            name: 'Precision',
            board: [
                ...Array(18).fill(Array(10).fill(0)),
                [0,1,0,1,0,1,0,1,0,1],
                [0,0,1,0,0,1,0,0,1,0]
            ],
            pieceSequence: ['O','I','S','Z'],
            maxMoves: 4,
            optimalSolution: [
                {piece: 'O', x: 3, rotation: 0},
                {piece: 'I', x: 5, rotation: 1},
                {piece: 'S', x: 0, rotation: 1},
                {piece: 'Z', x: 7, rotation: 3}
            ],
            hint: 'Use all four pieces.'
        },
        {
            id: 15,
            difficulty: 'hard',
            name: 'Festival of Blocks',
            board: [
                ...Array(16).fill(Array(10).fill(0)),
                [1,1,0,0,1,1,0,0,1,1],
                [1,1,1,0,1,1,1,0,1,1],
                [0,1,0,0,1,0,0,1,0,0],
                [1,0,1,0,1,0,1,0,1,0]
            ],
            pieceSequence: ['L','J','T','I','O'],
            maxMoves: 5,
            optimalSolution: [
                {piece: 'L', x: 1, rotation: 0},
                {piece: 'J', x: 7, rotation: 2},
                {piece: 'T', x: 4, rotation: 1},
                {piece: 'I', x: 0, rotation: 1},
                {piece: 'O', x: 5, rotation: 0}
            ],
            hint: 'Solve with all blocks.'
        }
    ];

    return {
        puzzles: puzzles,
        getPuzzlesByDifficulty: function(difficulty) {
            return puzzles.filter(p=>p.difficulty===difficulty);
        },
        getPuzzleById: function(id) {
            return puzzles.find(p=>p.id===id);
        },
        addPuzzle: function(puzzle) {
            puzzle.id = puzzles.length ? Math.max(...puzzles.map(p=>p.id))+1 : 1;
            puzzles.push(puzzle);
        },
        updatePuzzle: function(id, update) {
            let idx = puzzles.findIndex(p=>p.id===id);
            if (idx>=0) Object.assign(puzzles[idx], update);
        },
        removePuzzle: function(id) {
            let idx = puzzles.findIndex(p=>p.id===id);
            if (idx>=0) puzzles.splice(idx, 1);
        }
    };
}));
