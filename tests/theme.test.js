// Simple test for theme.js
function assert(val, msg){ if(!val) throw new Error(msg||(val+' is false')); }

(function(){
    var theme = {
        name: 'Test',
        boardBg: '#445532',
        boardFg: '#932a77',
        pieces: {
            I:'#123456', O:'#abcdef', T:'#0a0a0a', S:'#bbbbbb', Z:'#cccccc', J:'#ddd', L:'#eee'
        }
    };
    // Validation
    assert(TetrisTheme.currentTheme(), 'Theme loaded');
    assert(TetrisTheme.presets && Array.isArray(TetrisTheme.presets), 'Presets exists');
    assert(TetrisTheme.getPieceTypes().indexOf('I')!==-1, 'I-piece present');
    // Set custom theme
    TetrisTheme.setCustomTheme(theme, false);
    var loaded = TetrisTheme.currentTheme();
    assert(loaded.name === 'Test', 'Set custom theme works');
    // Export/import
    var json = TetrisTheme.exportTheme();
    assert(json.indexOf('boardBg')!==-1, 'Export theme has keys');
    var imp = TetrisTheme.importTheme(json);
    assert(imp, 'Import theme returns true');
    // Reset
    TetrisTheme.resetTheme();
    assert(TetrisTheme.currentTheme().name !== 'Test', 'Reset theme works');
    // Save/load localStorage (only in browser)
    if(typeof window!=='undefined' && window.localStorage){
        TetrisTheme.setCustomTheme(theme, true);
        var t2 = JSON.parse(window.localStorage.getItem('tetris_custom_theme_v1'));
        assert(t2 && t2.name === 'Test','Theme saved to localStorage');
        TetrisTheme.resetTheme();
    }
    console.log('Theme test: OK');
})();
