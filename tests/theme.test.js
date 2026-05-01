// tests/theme.test.js
function assert(condition, msg) {
    if (!condition) throw new Error(msg || 'Assertion failed');
}

// Basic test for theme system
function testDefaultTheme() {
    const defaultTheme = window.TetrisTheme.currentTheme();
    assert(defaultTheme.boardBg === '#000', 'Default boardBg should be #000');
    assert(typeof defaultTheme.pieces === 'object', 'Default theme has pieces property');
    assert(defaultTheme.pieces.I === '#00ffff', 'Default I color is #00ffff');
}
function testThemeStorage() {
    const tempTheme = {
        name: 'Test',
        boardBg: '#888888',
        boardFg: '#222222',
        pieces: { I:'#123456', O:'#654321', T:'#abcdef', S:'#fedcba', Z:'#112233', J:'#334455', L:'#556677' }
    };
    window.TetrisTheme.setTheme(tempTheme);
    const loaded = JSON.parse(localStorage.getItem('tetrisTheme'));
    assert(loaded.boardBg === '#888888', 'Theme storage boardBg matches');
    assert(loaded.pieces.I === '#123456', 'Theme storage I color matches');
    window.TetrisTheme.resetTheme();
}
function testExportImport() {
    const theme = window.TetrisTheme.currentTheme();
    const json = JSON.stringify(theme);
    const imported = JSON.parse(json);
    assert(imported.boardBg === theme.boardBg, 'Export/import boardBg matches');
    assert(imported.pieces.I === theme.pieces.I, 'Export/import I matches');
}
function runAllThemeTests() {
    testDefaultTheme();
    testThemeStorage();
    testExportImport();
    console.log('All theme tests passed!');
}

runAllThemeTests();
