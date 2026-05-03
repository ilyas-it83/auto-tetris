// theme.js
// --- Matrix Rain Background + Pool Combination ---

// Utility: Get Katakana characters (Unicode U+30A0 to U+30FF inclusive, except the blank)
function getKatakanaPool() {
    var chars = [];
    for (var i = 0x30A0 + 1; i <= 0x30FF; i++) { // skip U+30A0 which is a blank
        chars.push(String.fromCharCode(i));
    }
    return chars;
}
// Utility: Get Latin (ASCII) characters (0-9, A-Z, a-z)
function getLatinPool() {
    var chars = [];
    for (var i = 48; i <= 57; i++) { // 0-9
        chars.push(String.fromCharCode(i));
    }
    for (var i = 65; i <= 90; i++) { // A-Z
        chars.push(String.fromCharCode(i));
    }
    for (var i = 97; i <= 122; i++) { // a-z
        chars.push(String.fromCharCode(i));
    }
    return chars;
}

// Concatenate pools as per requirement: Katakana first, then latin (digits, uppercase, lowercase)
function getMatrixRainCharPool() {
    return getKatakanaPool().concat(getLatinPool());
}

// Expose a constant for external use (for Matrix Rain background)
if (typeof window !== 'undefined') {
    window.MatrixRainCharPool = getMatrixRainCharPool();
} else if (typeof global !== 'undefined') {
    global.MatrixRainCharPool = getMatrixRainCharPool();
}

// Optional: Export functions for test
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        getKatakanaPool: getKatakanaPool,
        getLatinPool: getLatinPool,
        getMatrixRainCharPool: getMatrixRainCharPool
    };
}

// (Fallback mini-theme for TetrisTheme in browser if not present)
if (typeof window !== 'undefined') {
    window.TetrisTheme = window.TetrisTheme || {};
    window.TetrisTheme.currentTheme = window.TetrisTheme.currentTheme || function() {
        return {
            boardBg: '#000',
            boardFg: '#0f0',
            pieceColors: {
                I: '#0ff',
                O: '#ff0',
                T: '#f0f',
                S: '#0f0',
                Z: '#f00',
                J: '#00f',
                L: '#fa0'
            }
        };
    };
}
