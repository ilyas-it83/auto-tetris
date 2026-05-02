// tests/theme.test.js
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
function testThemeModule(themeMod) {
    // Presets
    let presets = themeMod.allPresets();
    assert(Array.isArray(presets), 'Presets should be an array');
    assert(presets.find(t => t.id === 'classic'), 'Must have classic preset');
    // Export/import round-trip
    let preset = presets[0];
    let json = themeMod.exportTheme(preset);
    let copy = JSON.parse(json);
    assert(copy.pieces.I === preset.pieces.I, 'Exported theme pieces matches');
    // Import custom theme
    let custom = {
        id: 'custom',
        name: 'Custom',
        pieces: { I: '#555',O:'#666',T:'#777',S:'#888',Z:'#999',J:'#aaa',L:'#bbb' },
        boardBg: '#f1f2f1',
        boardFg: '#222'
    };
    assert(themeMod.importTheme(JSON.stringify(custom)) === true, 'Custom theme import returns true');
    // Theme switching
    themeMod.setTheme('classic');
    assert(themeMod.currentTheme().id === 'classic', 'Theme should switch to classic');
    themeMod.setTheme('custom', custom);
    assert(themeMod.currentTheme().id === 'custom', 'Theme should switch to custom');
    themeMod.resetTheme();
    assert(themeMod.currentTheme().id === 'classic', 'Theme should reset to classic');
}
if (typeof window === 'undefined') {
    // Node.js/CommonJS
    const theme = require('../js/theme.js');
    testThemeModule(theme);
    console.log('theme.test.js: All tests passed.');
} else {
    // In browser (manual run)
    testThemeModule(window.TetrisTheme);
    document.body.insertAdjacentHTML('beforeend', '<div style="color:lime">theme.test.js: All tests passed.</div>');
}
