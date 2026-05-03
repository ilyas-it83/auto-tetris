// tests/pool-combination.test.js
// Test: Matrix Rain Pool Combination (Katakana + Latin)

// Allow running in browser or Node.js
defineAssert(typeof window !== 'undefined' ? window : global);

(function(){
    var matrixFns;
    if (typeof require === 'function') {
        // Node.js
        matrixFns = require('../js/theme.js');
    } else {
        // Browser, theme.js included globally
        matrixFns = window || {};
    }
    var getKatakanaPool = matrixFns.getKatakanaPool || (typeof window !== 'undefined' ? window.getKatakanaPool : undefined);
    var getLatinPool = matrixFns.getLatinPool || (typeof window !== 'undefined' ? window.getLatinPool : undefined);
    var getMatrixRainCharPool = matrixFns.getMatrixRainCharPool || (typeof window !== 'undefined' ? window.getMatrixRainCharPool : undefined);
    var MatrixRainCharPool = (typeof MatrixRainCharPool !== 'undefined') ? MatrixRainCharPool : (typeof window !== 'undefined' ? window.MatrixRainCharPool : (typeof global !== 'undefined' ? global.MatrixRainCharPool : undefined));

    // --- Test ---
    var katakana = getKatakanaPool();
    var latin = getLatinPool();
    var combined = getMatrixRainCharPool();

    assert(Array.isArray(katakana), 'Katakana pool should be array');
    assert(Array.isArray(latin), 'Latin pool should be array');
    assert(Array.isArray(combined), 'Combined pool should be array');
    assert(combined.length === katakana.length + latin.length, 'Combined pool length must equal sum');
    // Katakana should be first, then latin
    for (var i=0; i<katakana.length; i++) {
        assert(combined[i] === katakana[i], 'Combined begins with all katakana');
    }
    for (var i=0; i<latin.length; i++) {
        assert(combined[katakana.length+i] === latin[i], 'Combined after katakana is latin');
    }
    // Check Katakana codepoints: U+30A1 .. U+30FF
    var minK = 0x30A0 + 1, maxK = 0x30FF;
    for (var i=0; i<katakana.length; i++) {
        var code = katakana[i].charCodeAt(0);
        assert(code >= minK && code <= maxK, 'Katakana char 0x'+code.toString(16));
    }
    // Check Latin: 0-9, A-Z, a-z
    var code;
    for (var i=0; i<10; i++) {
        code = latin[i].charCodeAt(0);
        assert(code >= 48 && code <= 57, 'Latin digits code: '+code);
    }
    for (var i=10; i<36; i++) {
        code = latin[i].charCodeAt(0);
        assert(code >= 65 && code <= 90, 'Latin uppercase: '+code);
    }
    for (var i=36; i<latin.length; i++) {
        code = latin[i].charCodeAt(0);
        assert(code >= 97 && code <= 122, 'Latin lowercase: '+code);
    }
    // Combined pool should not have blanks
    for (var i=0; i<combined.length; i++) {
        assert(combined[i] && combined[i] !== '', 'No blank in combined pool');
    }
    console.log('Pool combination test passed!');
})();

function defineAssert(obj) {
    if (typeof obj.assert !== 'function') {
        obj.assert = function(cond, msg) {
            if (!cond) {
                throw new Error('Assertion failed'+(msg?': '+msg:''));
            }
        };
    }
}
