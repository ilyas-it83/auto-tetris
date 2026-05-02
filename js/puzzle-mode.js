// puzzle-mode.js
(function(root,factory){
    if(typeof define==='function'&&define.amd){define([],factory);}
    else if(typeof module==='object'&&module.exports){module.exports=factory();}
    else{root.TetrisPuzzleMode=factory();}
}(typeof self!=='undefined'?self:(typeof global!=='undefined'?global:this),function(){
    const PUZZLE_STORAGE_KEY = 'tetris-custom-puzzles';
    function loadCustomPuzzles(){
        try {
            const data = localStorage.getItem(PUZZLE_STORAGE_KEY);
            if(data) return JSON.parse(data);
        }catch(e){/* ignore */}
        return [];
    }
    function saveCustomPuzzles(puzzles){
        try {
            localStorage.setItem(PUZZLE_STORAGE_KEY,JSON.stringify(puzzles));
        }catch(e){/* ignore */}
    }
    
    function makePuzzleSelector(puzzles,container,onSelect,starsEarnedById){
        container.innerHTML='';
        let grid=document.createElement('div');
        grid.className='puzzle-selector-grid';
        puzzles.forEach(p=>{
            let cell=document.createElement('div');
            cell.className='puzzle-cell '+p.difficulty;
            cell.setAttribute('data-puzzle-id',p.id);
            cell.innerHTML='<span class="puzzle-name">'+p.name+'</span>' +
                '<span class="puzzle-stars">'+renderStars(starsEarnedById[p.id]||0)+'</span>';
            cell.addEventListener('click',()=>onSelect(p));
            grid.appendChild(cell);
        });
        container.appendChild(grid);
    }
    function renderStars(stars){
        let html='';
        for(let i=1;i<=3;i++){
            html+='<span class="star'+(i<=stars?' star-active':'')+'">&#9733;</span>';
        }
        return html;
    }

    function makePuzzleUI(puzzle,game,renderer,onComplete,onExit){
        // Create overlay for puzzle mode
        let overlay=document.createElement('div');
        overlay.className='puzzle-mode-overlay';
        // UI Elements
        let puzzleInfo=document.createElement('div');
        puzzleInfo.className='puzzle-info';
        let movesRemaining=puzzle.maxMoves;
        let progress=document.createElement('div');
        progress.className='puzzle-progress';
        let pieceSeq=document.createElement('div');
        pieceSeq.className='puzzle-piece-sequence';
        pieceSeq.innerHTML='<b>Piece Sequence:</b> '+puzzle.pieceSequence.join(', ');
        let movesDisplay=document.createElement('div');
        movesDisplay.className='puzzle-moves';
        
        let hint=document.createElement('div');
        hint.className='puzzle-hint';
        hint.innerHTML='<b>Hint:</b> '+(puzzle.hint||'');
        let exitBtn=document.createElement('button');
        exitBtn.className='puzzle-exit-btn';
        exitBtn.innerText='Exit Puzzle';
        
        puzzleInfo.innerHTML='<h2>'+puzzle.name+' ('+puzzle.difficulty.toUpperCase()+')</h2>';
        puzzleInfo.appendChild(pieceSeq);
        puzzleInfo.appendChild(movesDisplay);
        puzzleInfo.appendChild(progress);
        puzzleInfo.appendChild(hint);
        puzzleInfo.appendChild(exitBtn);
        
        overlay.appendChild(puzzleInfo);
        document.body.appendChild(overlay);
        exitBtn.onclick=function(){
            document.body.removeChild(overlay);
            onExit&&onExit();
        };
        // Setup puzzle board
        game.reset();
        for(let r=0;r<game.rows;r++){
            for(let c=0;c<game.cols;c++){
                game.grid[r][c]=puzzle.board[r][c];
            }
        }
        game.puzzleMode=true;
        game.puzzleSolutionMoves=[];
        game.puzzlePieceIndex=0;
        game.puzzleMaxMoves=puzzle.maxMoves;
        game.puzzlePieceSequence=puzzle.pieceSequence.slice();
        game.puzzleLevelId=puzzle.id;
        game.movesRemaining=puzzle.maxMoves;
        game.successOrFailure=null;
        let starsEarned=0;
        let replayMode=false;
        let moveHistory=[];
        function startPuzzlePlay(){
            // Supply next piece from sequence
            if(game.puzzlePieceIndex<puzzle.pieceSequence.length){
                game.currentPiece=game.createPiece(puzzle.pieceSequence[game.puzzlePieceIndex]);
                game.nextPiece=null;
                game.puzzlePieceIndex++;
                renderer.drawGrid();
                updateUI();
            }else{
                // No more moves
                checkCompletion();
            }
        }
        function updateUI(){
            movesDisplay.innerHTML='<b>Moves Remaining:</b> '+game.movesRemaining;
            progress.innerHTML='';
            if(game.successOrFailure){
                let msg=document.createElement('div');
                msg.className='puzzle-result';
                msg.innerText=(game.successOrFailure==='success'? 'Puzzle Solved!':'Failed.');
                let starDiv=document.createElement('div');
                starDiv.innerHTML='Stars Earned: '+renderStars(starsEarned);
                progress.appendChild(msg);
                progress.appendChild(starDiv);
            }else{
                progress.innerText='Lines remaining: '+countLinesRemaining(game.grid);
            }
        }
        function countLinesRemaining(grid){
            let totalCleared=0;
            for(let r=0;r<game.rows;r++){
                if(grid[r].every(cell=>cell===0)) totalCleared++;
            }
            return game.rows-totalCleared;
        }
        function checkCompletion(){
            let linesLeft=countLinesRemaining(game.grid);
            let solved=linesLeft===0;
            if(solved){
                starsEarned=game.movesRemaining>=puzzle.optimalSolution.length?3:
                    (game.movesRemaining>=Math.round(puzzle.maxMoves*0.66)?2:1);
                game.successOrFailure='success';
            }else{
                starsEarned=0;
                game.successOrFailure='fail';
            }
            updateUI();
            onComplete&&onComplete(starsEarned,moveHistory);
        }
        function replaySolution(solution){
            replayMode=true;
            // Reset board
            for(let r=0;r<game.rows;r++)for(let c=0;c<game.cols;c++)game.grid[r][c]=puzzle.board[r][c];
            game.puzzlePieceIndex=0;
            game.movesRemaining=puzzle.maxMoves;
            game.puzzlePieceSequence=puzzle.pieceSequence.slice();
            let i=0;
            function step(){
                if(i<solution.length){
                    let m=solution[i];
                    game.currentPiece=game.createPiece(m.piece);
                    game.currentPiece.x=m.x;
                    for(let rot=0; rot<m.rotation; rot++) game.rotate();
                    while(!game.collision(0,1)) game.currentPiece.y++;
                    game.lockPiece();
                    renderer.drawGrid();
                    i++;
                    setTimeout(step,500);
                }else{
                    replayMode=false;
                }
            }
            step();
        }
        // Key control for editor or solving
        document.addEventListener('keydown',function e(evt){
            if(replayMode||game.successOrFailure) return;
            if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(evt.key)){
                evt.preventDefault();
                if(!game.currentPiece) return;
                if(evt.key==='ArrowLeft')game.move(-1);
                if(evt.key==='ArrowRight')game.move(1);
                if(evt.key==='ArrowUp')game.rotate();
                if(evt.key==='ArrowDown'){while(!game.collision(0,1)) game.currentPiece.y++;}
                if(evt.key==='Space'){while(!game.collision(0,1)) game.currentPiece.y++;}
                renderer.drawGrid();
            }
            if(evt.key==='Enter'){
                // lock piece
                let locked=false;
                if(!game.collision()){
                    game.lockPiece();
                    game.movesRemaining--;
                    moveHistory.push({piece:game.currentPiece.type,x:game.currentPiece.x,rotation:game.currentPiece.rotation});
                    if(game.movesRemaining>0){
                        startPuzzlePlay();
                    }else{
                        checkCompletion();
                    }
                }
                updateUI();
            }
            if(evt.key==='r'){
                replaySolution(puzzle.optimalSolution);
            }
            if(evt.key==='h'){
                hint.style.display='block';
            }
        });

        // Initial UI state
        updateUI();
        startPuzzlePlay();
        // Solution replay button
        let replayBtn=document.createElement('button');
        replayBtn.innerText='Replay Solution';
        replayBtn.onclick=()=>replaySolution(puzzle.optimalSolution);
        puzzleInfo.appendChild(replayBtn);
    }

    function makePuzzleEditor(onSave){
        // Simple editor for custom puzzles
        let overlay=document.createElement('div');
        overlay.className='puzzle-editor-overlay';
        let editorBoard=Array(20).fill().map(()=>Array(10).fill(0));
        let selector=document.createElement('div');
        selector.className='editor-board';
        let pieceSeqInput=document.createElement('input');
        pieceSeqInput.type='text';
        pieceSeqInput.placeholder='Piece sequence (comma separated, e.g. I,T,O,L)';
        let movesInput=document.createElement('input');
        movesInput.type='number';
        movesInput.placeholder='Max moves';
        let diffInput=document.createElement('select');
        ['easy','medium','hard'].forEach(d=>{
            let opt=document.createElement('option');
            opt.value=d; opt.innerText=d;
            diffInput.appendChild(opt);
        });
        let nameInput=document.createElement('input');
        nameInput.type='text';
        nameInput.placeholder='Puzzle name';
        let boardGrid=document.createElement('table');
        boardGrid.className='editor-board-grid';
        for(let r=0;r<20;r++){
            let tr=document.createElement('tr');
            for(let c=0;c<10;c++){
                let td=document.createElement('td');
                td.className='editor-cell';
                td.dataset.row=r;
                td.dataset.col=c;
                td.style.background='#111';
                td.onclick=function(){
                    editorBoard[r][c]=editorBoard[r][c]?0:1;
                    td.style.background=editorBoard[r][c]?'#fff':'#111';
                };
                tr.appendChild(td);
            }
            boardGrid.appendChild(tr);
        }
        selector.appendChild(boardGrid);
        selector.appendChild(pieceSeqInput);
        selector.appendChild(movesInput);
        selector.appendChild(diffInput);
        selector.appendChild(nameInput);
        let saveBtn=document.createElement('button');
        saveBtn.innerText='Save Puzzle';
        saveBtn.onclick=function(){
            let pieces=pieceSeqInput.value.split(',').map(s=>s.trim().toUpperCase());
            let moves=+movesInput.value;
            let diff=diffInput.value;
            let name=nameInput.value;
            onSave&&onSave({
                name:name,difficulty:diff,board:editorBoard.map(row=>row.slice()),pieceSequence:pieces,maxMoves:moves,optimalSolution:[],hint:''
            });
            document.body.removeChild(overlay);
        };
        overlay.appendChild(selector);
        overlay.appendChild(saveBtn);
        document.body.appendChild(overlay);
    }
    return {
        makePuzzleSelector:makePuzzleSelector,
        makePuzzleUI:makePuzzleUI,
        makePuzzleEditor:makePuzzleEditor,
        loadCustomPuzzles:loadCustomPuzzles,
        saveCustomPuzzles:saveCustomPuzzles
    };
}));
