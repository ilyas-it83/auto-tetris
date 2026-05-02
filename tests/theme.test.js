// Minimal assert helper
function assert(cond, msg) {
  if (!cond) throw new Error((msg||'Assertion failed'));
}

// Import theme system for headless usage
var themeApi = typeof TetrisTheme !== 'undefined' ? TetrisTheme : (typeof require==='function' ? require('../js/theme.js') : null);

function testPresets() {
  var presets = themeApi.getPresets();
  assert(presets.Classic.pieceColors.I === '#00ffff', 'Classic I color');
  assert(presets.Neon.boardBg === '#12032c', 'Neon bg color');
}

function testSetTheme() {
  var orig = themeApi.currentTheme();
  var testTheme = {
    name: 'UnitTest',
    pieceColors: {I:'#123',O:'#456',T:'#789',S:'#abc',Z:'#def',J:'#fed',L:'#fff'},
    boardBg: '#101010',
    boardFg: '#202020'
  };
  themeApi.setTheme(testTheme);
  var cur = themeApi.currentTheme();
  assert(cur.name === 'UnitTest', 'Set theme by API');
  assert(cur.pieceColors.L === '#fff', 'L color');
}

function testImportExport() {
  var themeJson = '{"name":"Xyz","pieceColors":{"I":"#1","O":"#2","T":"#3","S":"#4","Z":"#5","J":"#6","L":"#7"},"boardBg":"#010101","boardFg":"#020202"}';
  assert(themeApi.importTheme(themeJson) === true, 'Import theme JSON');
  var exported = themeApi.exportTheme();
  var th = JSON.parse(exported);
  assert(th.name === 'Xyz', 'Export matches imported');
  assert(th.boardBg === '#010101', 'Bg export ok');
}

(function runTests(){
  try {
    testPresets();
    testSetTheme();
    testImportExport();
    console.log('All theme.js tests passed!');
    document.body && (document.body.innerHTML="<b style='color:green'>theme.test.js PASSED.</b>");
  } catch(e) {
    console.error('theme.js test failed', e);
    document.body && (document.body.innerHTML="<b style='color:red'>theme.test.js FAILED: </b>" + e.message);
  }
})();
