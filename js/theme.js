// theme.js
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TetrisTheme = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function() {
    const PIECE_TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
    const DEFAULT_THEMES = {
        Classic: {
            name: 'Classic',
            boardBg: '#000000',
            boardFg: '#FFFFFF',
            colors: {
                I: '#00ffff',
                O: '#ffff00',
                T: '#ff00ff',
                S: '#00ff00',
                Z: '#ff0000',
                J: '#0000ff',
                L: '#ff9900'
            }
        },
        Neon: {
            name: 'Neon',
            boardBg: '#131c22',
            boardFg: '#edff00',
            colors: {
                I: '#0ff',
                O: '#fffb00',
                T: '#f0f',
                S: '#0ff600',
                Z: '#ff0572',
                J: '#1de1ff',
                L: '#ff8800'
            }
        },
        Pastel: {
            name: 'Pastel',
            boardBg: '#f6f6f6',
            boardFg: '#d3c6e8',
            colors: {
                I: '#6ee7b7',
                O: '#fcd34d',
                T: '#c4b5fd',
                S: '#a7f3d0',
                Z: '#fca5a5',
                J: '#93c5fd',
                L: '#fdba74'
            }
        },
        Retro: {
            name: 'Retro',
            boardBg: '#111',
            boardFg: '#bcff00',
            colors: {
                I: '#02e6e6',
                O: '#e6e600',
                T: '#d464fc',
                S: '#83e664',
                Z: '#fc6464',
                J: '#638cfa',
                L: '#e6974a'
            }
        },
        Monochrome: {
            name: 'Monochrome',
            boardBg: '#2f2f2f',
            boardFg: '#ffffff',
            colors: {
                I: '#c0c0c0',
                O: '#e0e0e0',
                T: '#a0a0a0',
                S: '#f0f0f0',
                Z: '#909090',
                J: '#606060',
                L: '#808080'
            }
        }
    };
    function loadFromStorage() {
        if (typeof localStorage === 'undefined') return null;
        let theme = localStorage.getItem('tetrisTheme');
        if (!theme) return null;
        try { return JSON.parse(theme); } catch (e) { return null; }
    }
    function saveToStorage(themeObj) {
        if (typeof localStorage === 'undefined') return;
        localStorage.setItem('tetrisTheme', JSON.stringify(themeObj));
    }
    function resetStorage() {
        if (typeof localStorage === 'undefined') return;
        localStorage.removeItem('tetrisTheme');
    }
    let _currentTheme = null;
    function getTheme(themeLike) {
        if (!themeLike || !themeLike.name) return DEFAULT_THEMES['Classic'];
        if (DEFAULT_THEMES[themeLike.name]) return DEFAULT_THEMES[themeLike.name];
        return themeLike; // Assume custom
    }
    // Universal root (global/window)
    let root = (typeof window !== 'undefined') ? window : (typeof global !== 'undefined' ? global : this);
    const TetrisTheme = {
        PIECE_TYPES: PIECE_TYPES,
        DEFAULT_THEMES: DEFAULT_THEMES,
        currentTheme: function() {
            if (!_currentTheme) {
                let theme = loadFromStorage() || DEFAULT_THEMES['Classic'];
                _currentTheme = getTheme(theme);
            }
            return _currentTheme;
        },
        setTheme: function(themeObj) {
            // Defensive: fill missing piece colors if needed
            let t = Object.assign({}, themeObj);
            if (!t.colors) t.colors = {};
            for (let k of PIECE_TYPES) {
                if (!t.colors[k]) t.colors[k] = '#ccc';
            }
            if (!t.boardBg) t.boardBg = '#000';
            if (!t.boardFg) t.boardFg = '#fff';
            if (!t.name) t.name = 'Custom';
            _currentTheme = t;
            saveToStorage(_currentTheme);
            TetrisTheme._notifyThemeListeners();
        },
        resetTheme: function() {
            _currentTheme = DEFAULT_THEMES['Classic'];
            resetStorage();
            TetrisTheme._notifyThemeListeners();
        },
        availablePresets: function() {
            return Object.values(DEFAULT_THEMES);
        },
        importTheme: function(jsonStr) {
            try {
                let th = JSON.parse(jsonStr);
                if (!th.colors || !th.boardBg) throw new Error('Missing fields');
                // Defensive: only allow valid keys
                let t = {
                    name: th.name || 'Custom-Imported',
                    boardBg: th.boardBg,
                    boardFg: th.boardFg || '#fff',
                    colors: {}
                };
                for (let k of PIECE_TYPES) {
                    t.colors[k] = th.colors[k] || '#ccc';
                }
                TetrisTheme.setTheme(t);
                return t;
            } catch (e) {
                return null;
            }
        },
        exportTheme: function() {
            // Defensive: fill colors for all pieces
            let t = Object.assign({}, _currentTheme);
            if (!t.colors) t.colors = {};
            for (let k of PIECE_TYPES) {
                if (!t.colors[k]) t.colors[k] = '#ccc';
            }
            return JSON.stringify(t, null, 2);
        },
        _themeListeners: [],
        addThemeListener: function(fn) {
            if (!TetrisTheme._themeListeners.includes(fn))
                TetrisTheme._themeListeners.push(fn);
        },
        removeThemeListener: function(fn) {
            let idx = TetrisTheme._themeListeners.indexOf(fn);
            if (idx !== -1) TetrisTheme._themeListeners.splice(idx, 1);
        },
        _notifyThemeListeners: function() {
            TetrisTheme._themeListeners.forEach(fn => {
                try { fn(_currentTheme); } catch (e) { }
            });
        },
        getCustomThemeFromUI: function() {
            // Look for color pickers in DOM
            let t = {
                name: 'Custom',
                boardBg: (typeof document !== 'undefined' && document.getElementById('theme-board-bg')) ? document.getElementById('theme-board-bg').value : '#000',
                boardFg: (typeof document !== 'undefined' && document.getElementById('theme-board-fg')) ? document.getElementById('theme-board-fg').value : '#fff',
                colors: {}
            };
            for (let k of PIECE_TYPES) {
                let el = (typeof document !== 'undefined') ? document.getElementById('picker-' + k) : null;
                if (el) t.colors[k] = el.value;
            }
            return t;
        },
        saveCustomThemeFromUI: function() {
            TetrisTheme.setTheme(TetrisTheme.getCustomThemeFromUI());
        }
    };
    // Save default theme on first run (browser only)
    if (typeof window !== 'undefined') {
        if (!loadFromStorage()) {
            saveToStorage(DEFAULT_THEMES['Classic']);
        }
    }
    // Expose for direct browser use
    if (typeof window !== 'undefined') {
        window.TetrisTheme = TetrisTheme;
    }
    return TetrisTheme;
}));