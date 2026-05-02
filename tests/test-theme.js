// Simple tests for theme.js
function assert(cond, msg) { if (!cond) throw new Error('FAIL: '+msg); }

(function() {
    // Confirm global exists
    assert(typeof TetrisTheme !== 'undefined', 'TetrisTheme is defined');
    // Preset themes
    const presets = TetrisTheme.presetThemes();
    assert(presets.Classic.I === '#00f0f0', 'Classic theme I piece correct');
    // Custom theme apply
    const custom = {
        name: 'MyCustom',
        boardBg: '#123456',
        boardFg: '#ffffff',
        I: '#111111',
        J: '#222222',
        L: '#333333',
        O: '#444444',
        S: '#555555',
        T: '#666666',
        Z: '#777777',
        ghost: '#888888',
    };
    TetrisTheme.applyTheme(custom);
    const t = TetrisTheme.currentTheme();
    assert(t.I === '#111111', 'Set custom theme I piece');
    // Export/import JSON
    const json = TetrisTheme.exportThemeJSON();
    assert(json.includes('MyCustom'), 'Export JSON includes name');
    assert(TetrisTheme.importThemeFromJSON(json) === true, 'Import theme from JSON works');
    // Export/import code
    const code = TetrisTheme.exportThemeCode();
    assert(typeof code === 'string' && code.startsWith('TETR_THEME_'), 'Export theme code begins with prefix');
    assert(TetrisTheme.importThemeFromCode(code) === true, 'Import theme by code works');
    // Reset default
    TetrisTheme.resetToDefault();
    assert(TetrisTheme.currentTheme().name === 'Classic', 'Reset to default theme works');
    console.log('test-theme.js: All theme tests passed.');
})();
