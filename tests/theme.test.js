// tests/theme.test.js
(function() {
    // Minimal assert function
    function assert(cond, msg) {
        if (!cond) throw new Error('Assertion failed: ' + (msg||''));
    }
    // If running in browser, load TetrisTheme from window
    const Theme = typeof window !== 'undefined' ? window.TetrisTheme : require('../js/theme');

    function testPresets() {
        const presets = Theme.getPresets();
        assert(presets.Classic, 'Classic present');
        assert(Object.keys(presets).length >= 5, 'Has 5 themes');
        assert(presets.Neon.colors.I && presets.Monochrome.boardBg, 'Neon & Monochrome well defined');
    }

    function testCustomThemeSaveLoad() {
        const theme = {
            name: 'Testy',
            colors: {I: '#aaa',O:'#bbb',T:'#ccc',S:'#ddd',Z:'#eee',J:'#fff',L:'#999'},
            boardBg: '#123456',
            boardFg: '#113355'
        };
        Theme.saveCustomTheme(theme);
        const custom = Theme.getCustomThemes();
        assert(custom.Testy, 'Theme is saved under Testy');
        assert(custom.Testy.boardBg === '#123456', 'Custom bg correct');
    }

    function testLocalStorageTheme() {
        Theme.setTheme(Theme.getPresets().Neon, true);
        const loaded = Theme.loadTheme();
        assert(loaded.name === 'Neon', 'Loaded theme is Neon');
        Theme.resetToDefault();
        const afterReset = Theme.loadTheme();
        assert(afterReset.name === 'Classic', 'Reset loads classic');
    }

    function testImportExport() {
        const theme = Theme.getPresets().Retro;
        Theme.setTheme(theme);
        const exported = Theme.exportCurrentTheme();
        const result = Theme.importThemeFromJSON(exported);
        assert(result.ok, 'Import should succeed');
        assert(result.theme.name === theme.name, 'Names match');
        assert(result.theme.colors.I === theme.colors.I, 'Color matches');
        assert(Theme.currentTheme().name === theme.name, 'Theme switched to imported');
    }

    function testBadImport() {
        const bad = '{ "bad": true }';
        const result = Theme.importThemeFromJSON(bad);
        assert(!result.ok, 'Should fail bad import');
    }
    function runAll() {
        testPresets();
        testCustomThemeSaveLoad();
        testLocalStorageTheme();
        testImportExport();
        testBadImport();
        if (typeof window === 'undefined') {
            console.log('All theme tests passed.');
        } else {
            const el = document.createElement('div');
            el.textContent = 'Theme tests passed!';
            el.style.position='fixed'; el.style.top='0'; el.style.left='0'; el.style.background='#141';
            el.style.color='#fff'; el.style.padding='7px 14px'; el.style.zIndex=9999;
            document.body.appendChild(el);
            setTimeout(()=>el.remove(),2500);
        }
    }
    if (typeof window !== 'undefined') {
        setTimeout(runAll, 300); // Let theme.js load
    } else {
        runAll();
    }
})();
