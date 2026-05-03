// tests/test-theme-system.js
// Simple assert-based tests for ThemeSystem
function assert(val, msg) {
    if (!val) throw new Error('Assertion failed: ' + msg);
}

function runThemeSystemTests() {
    var ThemeSystem;
    if (typeof require === 'function') {
        // Node.js/CommonJS load
        ThemeSystem = require('../js/theme-system.js');
    } else {
        ThemeSystem = window.ThemeSystem;
    }
    let ts = new ThemeSystem();
    // Test presets
    assert(ts.getPreset('Classic').pieces.I === '#00ffff', 'Classic preset I color');
    assert(ts.getPreset('Neon').pieces.L === '#ffad34', 'Neon preset L color');
    // Test save/load (skip if localStorage unavailable)
    ts.setTheme(ts.getPreset('Retro'));
    if (typeof localStorage !== 'undefined') {
        ts.saveTheme();
        let loaded = ts.loadTheme();
        assert(loaded.name === 'Retro', 'Load saved theme');
    }
    // reset
    ts.resetTheme();
    assert(ts.activeTheme.name === 'Classic', 'Reset to default');
    // import/export
    let json = ts.exportTheme();
    assert(typeof json === 'string' && json.includes('pieces'), 'Export theme json');
    let ok = ts.importTheme(json);
    assert(ok, 'Import theme json');
    assert(ts.activeTheme.name === 'Custom', 'Import sets Custom name');
    // error import
    ok = ts.importTheme('{notjson:}');
    assert(!ok, 'Import invalid json fails');
    // Custom color picker
    ts.setTheme({
        name: 'Custom',
        board: '#123456',
        background: '#abcdef',
        pieces: {
            I: '#101010', O: '#202020', T: '#303030', S: '#404040', Z:'#505050', J:'#606060', L:'#707070' }
    });
    assert(ts.activeTheme.pieces.T === '#303030', 'Custom T color');
    if (typeof console !== 'undefined' && console.log) {
        console.log('All ThemeSystem tests passed.');
    }
}

if(typeof window === 'undefined') {
    runThemeSystemTests();
} else {
    window.addEventListener('DOMContentLoaded', runThemeSystemTests);
}
