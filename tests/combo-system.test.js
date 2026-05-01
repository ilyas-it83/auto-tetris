// tests/combo-system.test.js
(function() {
    function assert(cond, msg) {
        if (!cond) throw new Error(msg || 'Assert failed');
    }
    function DummyElement() {
        this.textContent = '';
        this.style = { display: '', color: '', textShadow: '' };
    }
    // Minimal DOM fake for combo UI
    var dom = {
        combo: new DummyElement(),
        maxCombo: new DummyElement(),
        comboEffect: new DummyElement()
    };
    if(typeof global!=='undefined') {
        global.document = {
            getElementById: function(name) {
                if(name==='combo') return dom.combo;
                if(name==='max-combo') return dom.maxCombo;
                if(name==='combo-effect') return dom.comboEffect;
                return null;
            }
        };
    }
    const TetrisGame = (typeof window!=='undefined'?window.TetrisGame:require('../js/game.js'));
    // Test 1: Combo counter increases on consecutive clears
    let game = new TetrisGame();
    // Fill bottom two rows for two clears:
    for(let c=0;c<game.cols;c++){
        game.grid[game.rows-1][c] = '#fff';
        game.grid[game.rows-2][c] = '#fff';
    }
    game.currentPiece = { shape: [[1]], x: 0, y: 0, color: '#fff' };
    game.placePiece(); // expect clear
    assert(game.comboCounter === 1, 'Combo should be 1 after first clear');
    assert(game.maxCombo === 1, 'Max combo should be updated');
    // Next clear
    game.grid[game.rows-1].fill('#fff');
    game.currentPiece = { shape: [[1]], x: 0, y: 0, color: '#fff' };
    game.placePiece();
    assert(game.comboCounter === 2, 'Combo should be 2 after second consecutive clear');
    assert(game.maxCombo === 2, 'Max combo should be updated to 2');
    // Break combo (place piece without clear)
    game.currentPiece = { shape: [[1]], x: 0, y: game.rows-10, color: '#fff' };
    game.placePiece();
    assert(game.comboCounter === 0, 'Combo should break to 0 when piece placed without clear');
    // Score bonus check
    game.comboCounter = 0;
    game.maxCombo = 0;
    // Give a single line clear
    game.grid[game.rows-1].fill('#fff');
    game.currentPiece = { shape: [[1]], x: 0, y: 0, color: '#fff' };
    let prevScore = game.score;
    game.placePiece();
    let inc = game.score - prevScore;
    assert(inc >= 150, 'Score for clear plus combo1 bonus (50) should increase by at least 150');
    // Next clear grants 100 combo bonus
    game.grid[game.rows-1].fill('#fff');
    prevScore = game.score;
    game.placePiece();
    inc = game.score - prevScore;
    assert(inc >= 200, 'Score for clear plus combo2 bonus (100) should increase by at least 200');
    // Next clear grants 150 combo bonus (combo 3+)
    game.grid[game.rows-1].fill('#fff');
    prevScore = game.score;
    game.placePiece();
    inc = game.score - prevScore;
    assert(inc >= 250, 'Score for clear plus combo3+ bonus (150) should increase by at least 250');
    // Combo UI updates:
    assert(dom.combo.textContent === String(game.comboCounter), 'Combo UI should match combo counter');
    assert(dom.maxCombo.textContent.indexOf(String(game.maxCombo)) > 0, 'Max combo UI should match max combo');
    // Milestone effect
    game.comboCounter = 4; game.maxCombo = 4;
    game.updateComboUI(false);
    assert(dom.comboEffect.textContent.indexOf('Combo')===0, 'Combo effect should show for milestones');
    console.log('All combo-system tests passed');
})();
