// tests/test-theme.js
(function() {
    function assert(cond, msg) {
        if (!cond) throw new Error('ASSERT FAIL: ' + msg);
    }
    var TetrisTheme;
    if (typeof window !== 'undefined' && window.TetrisTheme) {
        TetrisTheme = window.TetrisTheme;
    } else if (typeof require !== 'undefined') {
        try {
            TetrisTheme = require(__dirname + '/../js/theme.js');
        } catch(e) {
            try {
                TetrisTheme = require(__dirname + '/../js/theme.js');
            } catch(e2) {
                TetrisTheme = null;
            }
        }
    } else {
        TetrisTheme = null;
    }
    if (!TetrisTheme) {
        console.error('TetrisTheme module not found');
        return;
    }
    console.log('Testing TetrisTheme...');
    // Test: preset theme names and shapes
    var classic = TetrisTheme.PRESET_THEMES.Classic;
    assert(classic.pieceColors.I === '#00f0f0', 'Classic I color correct');
    assert(classic.boardBg === '#000000', 'Classic board bg correct');
    // Test: save and retrieve custom
    var cust = {
        name: 'UnitTest',
        pieceColors: {
            I: '#010101', O: '#020202', T: '#030303', S: '#040404', Z: '#050505', J: '#060606', L: '#070707'
        },
        boardBg: '#ffffff',
        boardFg: '#888888'
    };
    TetrisTheme.saveCustomTheme('UnitTest', cust);
    var out = TetrisTheme.getSavedThemes();
    assert(out.UnitTest, 'Custom theme saved');
    assert(out.UnitTest.pieceColors.S === '#040404', 'Custom piece color correct');
    TetrisTheme.removeCustomTheme('UnitTest');
    out = TetrisTheme.getSavedThemes();
    assert(!out.UnitTest, 'Custom theme removed');
    // Test: setTheme & currentTheme
    TetrisTheme.setTheme(TetrisTheme.PRESET_THEMES['Neon'], 'Neon');
    assert(TetrisTheme.currentTheme().name === 'Neon', 'Theme switches properly');
    // Test: color hex conversion
    assert(/^#[0-9a-f]{6}$/i.test(TetrisTheme.toColorHex('red')), 'Color conversion works');
    // Test: openThemeEditor runs (DOM required)
    if (typeof document !== 'undefined') {
        TetrisTheme.openThemeEditor();
        console.log('Theme editor opened (check UI)');
    }
    console.log('All TetrisTheme tests passed.');
})();
