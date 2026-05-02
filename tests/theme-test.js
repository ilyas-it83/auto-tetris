// theme-test.js
(function() {
    function assert(cond, msg) { if (!cond) throw new Error(msg||'assert'); }
    var root = (typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
    var TetrisTheme = root.TetrisTheme;

    // Preset themes expose all pieces/fields
    var presets = TetrisTheme.getPresets();
    assert(Array.isArray(presets),"Presets must be array");
    assert(!!presets.find(x=>x.name=="Classic"),"Classic theme exists");
    var classic = presets.find(x=>x.name=="Classic");
    assert(classic.pieces.I==="#00ffff","Classic I color");
    // Custom theme creation
    var custom = JSON.parse(JSON.stringify(classic));
    custom.pieces.I = "#FFFFFF";
    custom.type = "custom";
    TetrisTheme.apply(custom);
    assert(TetrisTheme.currentTheme().pieces.I == "#FFFFFF","Custom theme application");
    // Export/import roundtrip
    var exported = TetrisTheme.exportTheme(custom);
    var roundtrip = TetrisTheme.importTheme(exported);
    assert(roundtrip.pieces.I === "#FFFFFF","Import/export roundtrip I");
    // Share code
    var code = TetrisTheme.getThemeCode(custom);
    assert(typeof code === 'string' && code.length > 8, "Share code valid");
    var ok = TetrisTheme.setThemeFromCode(code);
    assert(ok !== false, "Set from code ok");
    // Reset
    TetrisTheme.reset();
    assert(TetrisTheme.currentTheme().pieces.I === "#00ffff","Reset to classic");
    if (typeof console !== 'undefined' && console.log) console.log("All theme system tests OK");
    if (typeof document === 'undefined' && typeof process !== 'undefined') process.exit(0);
})();
