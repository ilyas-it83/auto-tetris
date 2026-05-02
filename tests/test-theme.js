// tests/test-theme.js
(function(){
    function assert(condition, msg) {
        if (!condition) throw new Error('Theme test fail: ' + (msg||''));
    }
    // Support running via node or browser:
    var isNode = typeof window === 'undefined' && typeof global !== 'undefined';
    var themeModule;
    // Try to import from module.exports, fallback to global/window
    if (isNode) {
        try {
            themeModule = require('../js/theme.js');
        } catch (e) {
            themeModule = global.TetrisTheme;
        }
        // Polyfill browser APIs
        global.localStorage = {
            data: {},
            setItem: function(k, v) { this.data[k] = v; },
            getItem: function(k) { return this.data[k] || null; }
        };
        global.document = {
            createElement: function(type){ return { style:{}, value:'', appendChild:function(){}, removeChild:function(){}, parentNode:{}}; },
            body: { appendChild: function(){}, removeChild: function(){} },
            getElementById: function(){ return null; }
        };
        global.FileReader = function() {};
        global.FileReader.prototype.readAsText = function(blob) { this.onload && this.onload(); };
        global.Blob = function(parts) { this.data = parts.join(''); };
        global.URL = { createObjectURL: function(){ return ''; }, revokeObjectURL: function(){} };
        global.confirm = function() { return true; };
        global.getComputedStyle = function(){ return { color:'#000000' }; };
    } else {
        themeModule = window.TetrisTheme;
    }
    assert(themeModule, 'TetrisTheme module exists');
    // Test preset themes exists
    var themes = themeModule.getAllThemes();
    var names = themes.map(function(t) { return t.name; });
    ['Classic','Neon','Pastel','Retro','Monochrome'].forEach(function(preset){
        assert(names.includes(preset), 'Preset theme '+preset+' present');
    });
    // Save custom
    var custom = {
        name: 'Testy',
        pieceColors: { I:'#0000ff', O:'#00ff00', T:'#abcabc', S:'#abc111', Z:'#abc222', J:'#abc333', L:'#fcd5b2' },
        boardBg: '#333333', boardFg: '#ffcc00'
    };
    themeModule.saveCustomTheme(custom);
    var loaded = themeModule.getAllThemes().find(function(t){ return t.name==='Testy'; });
    assert(loaded && loaded.pieceColors.I==='#0000ff', 'Custom theme saved & loaded');
    // Apply
    themeModule.setTheme(loaded);
    assert(themeModule.currentTheme().name==='Testy', 'Theme applied');
    // Export/import round-trip
    var str = JSON.stringify(loaded);
    var imported;
    if (isNode) {
        // node: simulate Blob
        themeModule.importThemeJSON(new global.Blob([str]), function(theme) {
            imported = theme;
            assert(theme && theme.pieceColors.I==='#0000ff', 'Import from JSON works');
        });
    } else {
        // browser
        themeModule.importThemeJSON(new Blob([str]), function(theme) {
            imported = theme;
            assert(theme && theme.pieceColors.I==='#0000ff', 'Import from JSON works');
        });
    }
    // Remove custom
    themeModule.saveCustomTheme({ name:'RemoveMe', pieceColors:custom.pieceColors, boardBg:'#000', boardFg:'#fff'});
    themeModule.removeCustomTheme('RemoveMe');
    var notfound = themeModule.getAllThemes().find(function(t){ return t.name==='RemoveMe'; });
    assert(!notfound, 'Custom theme deleted');
    // Reset
    themeModule.resetTheme();
    assert(themeModule.currentTheme().name==='Classic', 'Default theme restored');
    if (!isNode) {
      console.log('All theme system tests passed.');
    }
})();