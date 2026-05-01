// theme.js
(function (global) {
    var themeKey = 'tetrisThemeV1';
    var current = null;
    var presets = {
        Classic: {
            name: 'Classic',
            pieces: {
                I: '#00ffff', O: '#ffff00', T: '#a000f0', S: '#00ff00', Z: '#ff0000', J: '#0000ff', L: '#ff9900'
            },
            boardBg: '#111',
            boardFg: '#fff'
        },
        Neon: {
            name: 'Neon',
            pieces: {
                I: '#00ffe6', O: '#ffe600', T: '#f000ff', S: '#00ff88', Z: '#ff0066', J: '#3377ff', L: '#ffd400'
            },
            boardBg: '#0a1221',
            boardFg: '#0fffc0'
        },
        Pastel: {
            name: 'Pastel',
            pieces: {
                I: '#90e0ef', O: '#ffffb5', T: '#cdb4db', S: '#b5ead7', Z: '#ffb3c6', J: '#a9def9', L: '#fff1b5'
            },
            boardBg: '#f6fff8',
            boardFg: '#91a9bd'
        },
        Retro: {
            name: 'Retro',
            pieces: {
                I: '#48e', O: '#fe0', T: '#a5f', S: '#0f0', Z: '#f44', J: '#08f', L: '#fa0'
            },
            boardBg: '#222',
            boardFg: '#fdc'
        },
        Monochrome: {
            name: 'Monochrome',
            pieces: {
                I: '#ddd', O: '#aaa', T: '#bbb', S: '#aaa', Z: '#bbb', J: '#888', L: '#ccc'
            },
            boardBg: '#191919',
            boardFg: '#f7f7f7'
        }
    };
    function clampColor(val) {
        // If valid hex, return standardized hex (ensure starts with #)
        if (typeof val === 'string' && (/^#[a-f0-9]{6}$/i).test(val)) return val.toLowerCase();
        // Try short hex
        if (typeof val === 'string' && (/^#[a-f0-9]{3}$/i).test(val)) return val.toLowerCase();
        return '#fff';
    }
    function copyTheme(t) {
        return {
            name: t.name,
            pieces: Object.assign({}, t.pieces),
            boardBg: t.boardBg,
            boardFg: t.boardFg
        };
    }
    function saveTheme(theme) {
        try {
            if (typeof localStorage !== 'undefined' && localStorage) {
                localStorage.setItem(themeKey, JSON.stringify(theme));
            }
        } catch (e) {}
    }
    function loadSavedTheme() {
        try {
            if (typeof localStorage !== 'undefined' && localStorage) {
                var s = localStorage.getItem(themeKey);
                if (s) {
                    var t = JSON.parse(s);
                    return t;
                }
            }
        } catch (e) {}
        return null;
    }
    function applyTheme(theme) {
        if (!theme || !theme.pieces) return;
        current = copyTheme(theme);
        // set CSS variables for board background/foreground if in browser
        if (typeof document !== 'undefined' && document.documentElement) {
            document.documentElement.style.setProperty('--tetris-board-bg', theme.boardBg);
            document.documentElement.style.setProperty('--tetris-board-fg', theme.boardFg);
        }
        // Notify renderers to redraw if needed (in simple cases, do nothing)
    }
    function currentTheme() {
        if (current) return copyTheme(current);
        var saved = loadSavedTheme();
        if (saved && saved.pieces && saved.name) {
            applyTheme(saved);
            return copyTheme(current);
        }
        // default
        applyTheme(presets.Classic);
        return copyTheme(current);
    }
    // On load: try auto-load
    if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('DOMContentLoaded', function () {
            var saved = loadSavedTheme();
            if (saved) {
                applyTheme(saved);
            } else {
                applyTheme(presets.Classic);
            }
        });
    } else {
        // non-browser (Node.js test)
        var saved = loadSavedTheme();
        if (saved) {
            applyTheme(saved);
        } else {
            applyTheme(presets.Classic);
        }
    }
    global.TetrisTheme = {
        presets: presets,
        saveTheme: saveTheme,
        loadSavedTheme: loadSavedTheme,
        applyTheme: applyTheme,
        currentTheme: currentTheme
    };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : global));
