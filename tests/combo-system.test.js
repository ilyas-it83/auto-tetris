// tests/combo-system.test.js
// Simple assert-based tests for combo system logic
(function() {
    var assert = function(cond, msg) {
        if (!cond) throw new Error('FAILED: ' + msg);
    };
    // Pure browser/ESM fallback (don't require Node)
    var TetrisGame = null;
    if (typeof module !== 'undefined' && module.exports) {
        TetrisGame = require('../js/game.js');
    } else if (typeof window !== 'undefined' && window.TetrisGame) {
        TetrisGame = window.TetrisGame;
    } else if (typeof self !== 'undefined' && self.TetrisGame) {
        TetrisGame = self.TetrisGame;
    } else {
        throw new Error('TetrisGame not found');
    }

    function mockLineClearGame(initCombos) {
        var game = new TetrisGame();
        game.spawnPiece = function(){}; // Suppress piece spawning/graphics
        game.updateComboDisplay = function(){};
        game.updateStatsDisplay = function(){};
        game.updateMaxComboDisplay = function(){};
        game.playComboSound = function(){};
        game.clearLines = function() { return initCombos.shift()||0; };
        return game;
    }

    // Test: first clear = combo 1 (+50), next clear = combo 2 (+100), 3rd clear = combo 3 (+150),
    // then no clear so combo breaks, then next clear = combo 1 again (+50)
    var clears = [1,1,1,0,1,0];
    var game = mockLineClearGame(clears.slice());
    game.score = 0;
    game.comboCounter = 0;
    game.maxCombo = 0;
    var expectedCombos = [1,2,3,0,1,0];
    var expectedScores = [50,150,300,300,350,350];
    var expectedMaxCombos = [1,2,3,3,3,3];
    for (var i=0;i<clears.length;i++) {
        game.placePiece();
        assert(game.comboCounter === expectedCombos[i], 'Combo counter should be ' + expectedCombos[i] + ' but is ' + game.comboCounter + ' after step '+i);
        assert(game.score === expectedScores[i], 'Score mismatch: expected ' + expectedScores[i] + ' but got ' + game.score + ' at step '+i);
        assert(game.maxCombo === expectedMaxCombos[i], 'Max combo mismatch at step '+i);
    }
    // Test: multiplayer combo garbage
    var clears2 = [1,1,0,1,1,1,1,0]; // combos: 1,2,0,1,2,3,4,0
    var game2 = mockLineClearGame(clears2.slice());
    game2.isMultiplayer = true;
    var expectedComboGarbage = [0,1,0,0,1,1,2,0]; // combo:w garbage = Math.floor(combo/2)
    for (var i=0;i<clears2.length;i++) {
        game2.placePiece();
        var expectedGarbage = expectedComboGarbage[i];
        assert(game2.comboGarbage === expectedGarbage, 'Combo garbage mismatch on step ' + i + ': got '+game2.comboGarbage+', expected '+expectedGarbage);
    }
    // Test: combo break detection
    var game3 = mockLineClearGame([1,1,0]);
    var broke = false;
    game3.comboEffectType = '';
    game3.comboEffectTimer = 0;
    game3.updateComboDisplay = function(){ broke = (this.comboEffectType === 'break' && this.comboEffectTimer > 0); };
    game3.placePiece(); // 1
    game3.placePiece(); // 2
    broke = false;
    game3.placePiece(); // combo chain breaks
    assert(broke === true, 'Combo break effect type not triggered on break!');
    // Test: combo scoring table
    var game4 = mockLineClearGame([1,1,1,1,1]);
    game4.score = 0;
    var expectedAdd = [50,100,150,150,150];
    for (var j=0;j<5;j++) {
        var before = game4.score;
        game4.placePiece();
        var add = game4.score-before;
        assert(add === expectedAdd[j], 'Combo bonus mismatch on combo count '+(j+1)+' (got '+add+', expected '+expectedAdd[j]+')');
    }
    if (typeof console !== 'undefined' && typeof console.log === 'function') {
        console.log('Combo system tests: PASS');
    }
})();
