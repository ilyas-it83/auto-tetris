// theme.test.js
// Simple test cases for theme system
function assert(cond, msg) {
  if (!cond) throw new Error(msg || "Assertion failed");
}

function testPresets() {
  const presets = window.TetrisTheme.getAllPresets();
  assert(Array.isArray(presets) && presets.length >= 5, "There should be at least 5 presets.");
  presets.forEach(theme => {
    assert(window.TetrisTheme.validateTheme(theme), "Preset should be valid.");
  });
}

function testImportExport() {
  const preset = window.TetrisTheme.getDefaultTheme();
  const json = window.TetrisTheme.exportThemeToJSON();
  assert(typeof json === "string", "Exported theme should be a string.");
  let success = window.TetrisTheme.importThemeFromJSON(json);
  assert(success, "Import from JSON should succeed.");
  let exported2 = window.TetrisTheme.exportThemeToJSON();
  assert(exported2 === json, "Export after import should be consistent.");
}

function testCustomThemeSaveLoad() {
  let custom = window.TetrisTheme.getDefaultTheme();
  custom.pieces.I = "#123456";
  window.TetrisTheme.applyTheme(custom);
  let loaded = window.TetrisTheme.loadSavedTheme();
  assert(loaded.pieces.I === "#123456", "Custom theme color should persist after reload.");
}

function testReset() {
  window.TetrisTheme.resetTheme();
  let theme = window.TetrisTheme.currentTheme();
  assert(theme.name === "Classic", "Reset should revert to Classic theme.");
}

function runThemeTests() {
  try {
    testPresets();
    testImportExport();
    testCustomThemeSaveLoad();
    testReset();
    document.body.innerHTML += '<div style="color:#0F0;">Theme tests passed!</div>';
  } catch (e) {
    document.body.innerHTML += '<div style="color:#F00;">Theme test failed: '+e+'</div>';
  }
}

window.runThemeTests = runThemeTests;
