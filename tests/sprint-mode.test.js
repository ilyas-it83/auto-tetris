// tests/sprint-mode.test.js
(function(global){
    function assert(cond, msg) {
        if (!cond) throw new Error(msg||'Assertion failed');
    }
    function fakeWindow() { return { localStorage: { _data:{}, setItem(k,v){this._data[k]=v+'';}, getItem(k){return this._data[k]||null;} } }; }

    // Simulate environment
    let TetrisGame = typeof require !== 'undefined' ? require('../js/game.js') : window.TetrisGame;
    let winMock = typeof window === 'undefined' ? fakeWindow() : window;
    
    function testSprintInit() {
        let game = new TetrisGame();
        game.startSprintMode();
        assert(game.isSprintMode(), 'Sprint mode should be active');
        assert(game.sprintLinesRemaining === 40, 'Lines remaining should be 40');
        assert(!game.sprintStarted, 'Sprint not started yet');
        assert(!game.sprintFinished, 'Sprint not finished');
    }
    function testSprintStartTimer() {
        let game = new TetrisGame();
        game.startSprintMode();
        game.sprintTimerStart();
        assert(game.sprintStarted, 'Sprint timer should be started');
        assert(game.sprintStartTime !== null, 'startTime exists');
    }
    function testSprintPB() {
        let game = new TetrisGame();
        game.sprintPBKey = '__testpb1';
        winMock.localStorage.setItem('__testpb1', '30000');
        let pb = game.loadSprintPersonalBest();
        assert(pb === 30000, 'PB loaded from storage');
        game.saveSprintPersonalBest(21000);
        pb = winMock.localStorage.getItem('__testpb1');
        assert(pb == 21000, 'PB updated to lower time');
    }
    function testLeaderboardReadWrite() {
        let game = new TetrisGame();
        game.sprintLeaderboardKey = '__testleaderboard1';
        winMock.localStorage.setItem('__testleaderboard1', JSON.stringify([{ name:"A", time:30000, pps:2.5, date:1111 }]));
        let arr = game.loadSprintLeaderboard();
        assert(Array.isArray(arr) && arr.length===1 && arr[0].name=="A", 'LB loaded');
        game.sprintPieceCount = 45;
        game.saveSprintLeaderboard(25000);
        arr = JSON.parse(winMock.localStorage.getItem('__testleaderboard1'));
        assert(arr.length>0, 'LB saves');
    }
    function testSprintGameFlow() {
        let game = new TetrisGame();
        game.startSprintMode();
        game.sprintTimerStart();
        for(let i=0;i<10;i++)
            game.addPieceCount();
        game.addLinesSprintMode(40);
        game.sprintModeGameOverCheck();
        assert(game.sprintFinished, 'Sprint finished after 40 lines cleared');
    }

    // Run tests
    try {
        testSprintInit();
        testSprintStartTimer();
        testSprintPB();
        testLeaderboardReadWrite();
        testSprintGameFlow();
        if (typeof window !== 'undefined' && window.console)
            window.console.log('Sprint mode tests passed.');
        else
            console.log('Sprint mode tests passed.');
    } catch(e){
        if (typeof window !== 'undefined') {
            alert('Sprint mode test failed: '+e.message);
        }
        throw e;
    }
})(typeof window !== 'undefined' ? window : global);