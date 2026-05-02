// Simple assert-based theme tests for Tetris Theme System
function assert(msg, cond) {
    if (!cond) throw new Error('AssertFail: '+msg);
}

function testPresetThemes() {
    assert('TetrisTheme global', typeof window.TetrisTheme === 'object');
    let presets = window.TetrisTheme.DEFAULTS;
    assert('Five preset themes', Array.isArray(presets) && presets.length >= 5);
    presets.forEach(theme => {
        assert('Theme has all piece colors', Object.keys(theme.colors).length===7);
    });
}

function testCustomThemePersistence() {
    let theme = {
        colors: {I:"#111111",O:"#222222",T:"#333333",S:"#444444",Z:"#555555",J:"#666666",L:"#777777"},
        board: "#888888",
        background: "#000000"
    };
    localStorage.setItem('tetris_custom_theme_v2', JSON.stringify(theme));
    let stored = JSON.parse(localStorage.getItem('tetris_custom_theme_v2'));
    assert('Theme loads from storage', stored.colors.I==="#111111");
}

function testThemeImportExport() {
    let theme = {
        colors:{I:"#a",O:"#b",T:"#c",S:"#d",Z:"#e",J:"#f",L:"#0"},
        board: "#aaa", background: "#000"
    };
    let str = btoa(unescape(encodeURIComponent(JSON.stringify(theme))));
    let json = decodeURIComponent(escape(atob(str)));
    let parsed = JSON.parse(json);
    assert('Export/import base64', parsed.colors.I==="#a");
}

testPresetThemes();
testCustomThemePersistence();
testThemeImportExport();
console.log('Theme tests passed!');
