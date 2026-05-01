// tests/theme.test.js
(function(){
  function assert(cond, msg) { if(!cond) throw new Error('Theme test failed: '+msg); }
  const {TetrisTheme} = window;
  // Presets available
  assert(TetrisTheme.presets.Classic, 'Classic preset missing');
  assert(TetrisTheme.presets.Neon, 'Neon preset missing');
  // Default theme loads
  let def = TetrisTheme.currentTheme();
  assert(def.boardBg && def.pieceColors.I, 'Default theme missing color values');
  // Setting, reset, export/import
  let neon = TetrisTheme.presets.Neon;
  TetrisTheme.setTheme(neon);
  assert(TetrisTheme.currentTheme().name === 'Neon', 'Theme apply failed');
  // Export/import
  let exported = TetrisTheme.exportJSON();
  assert(exported.includes('Neon'), 'Export JSON failed');
  let ok = TetrisTheme.importJSON(exported);
  assert(ok, 'Import JSON failed');
  // Reset
  TetrisTheme.reset();
  assert(TetrisTheme.currentTheme().name === 'Classic', 'Reset failed');
  // Custom theme
  let custom = {
    name: 'Custom',
    pieceColors: {
      I: "#123456", O: "#abcdef", T: "#654321", S: "#ccc111", Z: "#aa3333", J: "#33aabb", L: "#fff333"
    },
    boardBg: "#111111",
    boardFg: "#eeeeee"
  };
  TetrisTheme.setTheme(custom);
  assert(TetrisTheme.currentTheme().boardBg === "#111111", 'Custom theme not applied');
  // Validate theme system
  assert(TetrisTheme.presets.Monochrome.pieceColors.L === '#555', 'Preset color mismatch');
  console.log('All theme system tests passed!');
})();