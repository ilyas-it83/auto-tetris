// theme.js
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TetrisTheme = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function () {
    // Default Piece Colors by Key (Classic)
    const PIECE_KEYS = ["I", "J", "L", "O", "S", "T", "Z"];
    const defaultClassic = {
        name: 'Classic',
        type: 'preset',
        boardBg: '#000000',
        boardFg: '#ffffff',
        pieces: {
            I: '#17d6f8',
            O: '#f1e42b',
            T: '#a547e2',
            S: '#4cec51',
            Z: '#ff003e',
            J: '#2234fa',
            L: '#f9a72b',
        }
    };
    const presetThemes = [
        defaultClassic,
        {
            name: 'Neon',
            type: 'preset',
            boardBg: '#161426',
            boardFg: '#39ff14',
            pieces: {
                I: '#00f0ff',
                O: '#fff700',
                T: '#f500f5',
                S: '#00ff8c',
                Z: '#ff0050',
                J: '#0078ff',
                L: '#ff9100',
            }
        },
        {
            name: 'Pastel',
            type: 'preset',
            boardBg: '#fdf6e3',
            boardFg: '#bcbcbc',
            pieces: {
                I: '#a3e7fc',
                O: '#fffacb',
                T: '#dab6f6',
                S: '#bffcc6',
                Z: '#fd8a8a',
                J: '#a9def9',
                L: '#fabc87',
            }
        },
        {
            name: 'Retro',
            type: 'preset',
            boardBg: '#2f1b0c',
            boardFg: '#eeba67',
            pieces: {
                I: '#00fff7',
                O: '#ffe800',
                T: '#a262cb',
                S: '#d0ff14',
                Z: '#ff4154',
                J: '#242fff',
                L: '#ffad31',
            }
        },
        {
            name: 'Monochrome',
            type: 'preset',
            boardBg: '#ffffff',
            boardFg: '#101010',
            pieces: {
                I: '#323232',
                O: '#858585',
                T: '#3d3d3d',
                S: '#aaaaaa',
                Z: '#555555',
                J: '#bbbbbb',
                L: '#646464',
            }
        },
    ];
    // LocalStorage Keys
    const STORAGE_KEY = 'tetris_theme_custom_v2';
    const STORAGE_KEY_LAST = 'tetris_theme_last_v2';
    // Theme Model
    let userThemes = [];
    let _currentThemeObj = null; // DO NOT use "currentTheme" as variable; name collides with API function
    // Util
    function cloneTheme(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    // Universal isWindow function
    function isWindowScope() {
        return (typeof window !== 'undefined' && typeof window.document !== 'undefined');
    }
    // Only use storage if window is present
    function writeThemesToLocal() {
        if (!isWindowScope()) return;
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(userThemes));
    }
    function readThemesFromLocal() {
        if (!isWindowScope()) {
            userThemes = [];
            return;
        }
        const js = window.localStorage.getItem(STORAGE_KEY);
        if (js) {
            try { userThemes = JSON.parse(js) || []; } catch (e){ userThemes = []; }
        } else {
            userThemes = [];
        }
    }
    function writeLastTheme(themeName) {
        if (!isWindowScope()) return;
        window.localStorage.setItem(STORAGE_KEY_LAST, themeName);
    }
    function readLastTheme() {
        if (!isWindowScope()) return 'Classic';
        return window.localStorage.getItem(STORAGE_KEY_LAST) || 'Classic';
    }
    function findThemeByName(name) {
        for (let t of getAllThemes()) {
            if (t.name === name) return t;
        }
        return null;
    }
    function getAllThemes() {
        return presetThemes.concat(getUserThemes());
    }
    function getUserThemes() {
        return userThemes || [];
    }
    function validColor(hex) {
        return /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/.test(hex);
    }
    //---
    // Main API
    const ThemeAPI = {
        listPresets: function() { return presetThemes.slice(); },
        listCustom: function() { return getUserThemes().slice(); },
        allThemes: function() { return getAllThemes(); },
        addCustomTheme: function(theme) {
            theme.type = 'custom';
            // Remove by name if exists
            userThemes = userThemes.filter(t => t.name !== theme.name);
            userThemes.push(cloneTheme(theme));
            writeThemesToLocal();
        },
        getTheme: function(name) { return findThemeByName(name); },
        removeCustomTheme: function(name) {
            userThemes = userThemes.filter(t => t.name !== name);
            writeThemesToLocal();
        },
        loadThemesFromLocalStorage: function() { readThemesFromLocal(); },
        currentTheme: function() {
            // Always guarantee an object w/ .name
            if (!_currentThemeObj) return cloneTheme(defaultClassic);
            return cloneTheme(_currentThemeObj);
        },
        setCurrentThemeByName: function(themeName) {
            let t = findThemeByName(themeName);
            if (t) {
                _currentThemeObj = cloneTheme(t);
                writeLastTheme(themeName);
            }
            return ThemeAPI.currentTheme();
        },
        setCurrentTheme: function(themeObj) {
            _currentThemeObj = cloneTheme(themeObj);
            writeLastTheme(_currentThemeObj.name);
        },
        resetToDefault: function() {
            _currentThemeObj = cloneTheme(defaultClassic);
            writeLastTheme('Classic');
        },
        exportTheme: function(themeName) {
            let t = findThemeByName(themeName);
            if (!t) return null;
            return JSON.stringify(t, null, 2);
        },
        importTheme: function(jsonStr) {
            try {
                let t = JSON.parse(jsonStr);
                if (!t.name || !t.pieces) return {error: 'Invalid theme: missing name or pieces'};
                t.type = 'custom';
                // Validate piece keys/colors, board colors
                for (let k of PIECE_KEYS) {
                    if (!t.pieces[k]) return {error: 'Missing color for piece ' + k};
                    if (!validColor(t.pieces[k])) return {error: 'Bad hex color for piece ' + k};
                }
                if (t.boardBg && !validColor(t.boardBg)) return {error: 'Invalid boardBg color'};
                if (t.boardFg && !validColor(t.boardFg)) return {error: 'Invalid boardFg color'};
                ThemeAPI.addCustomTheme(t);
                return {theme: t};
            } catch (e) {
                return {error: 'Failed to parse theme: ' + e};
            }
        },
        getThemeJSON: function(themeObj) {
            return JSON.stringify(themeObj, null, 2);
        },
        getThemeCode: function(themeObj) {
            // For sharing via code
            if (typeof btoa === 'function' && typeof encodeURIComponent === 'function') {
                return btoa(unescape(encodeURIComponent(JSON.stringify(themeObj))));
            } else if (typeof Buffer !== 'undefined') { // Node
                return Buffer.from(JSON.stringify(themeObj)).toString('base64');
            }
            return '';
        },
        decodeThemeCode: function(code) {
            try {
                let str;
                if (typeof atob === 'function' && typeof decodeURIComponent === 'function') {
                    str = decodeURIComponent(escape(atob(code)));
                } else if (typeof Buffer !== 'undefined') { // Node
                    str = Buffer.from(code, 'base64').toString('utf8');
                }
                let obj = JSON.parse(str);
                return obj;
            } catch (e) {
                return null;
            }
        },
        PIECE_KEYS: PIECE_KEYS.slice(),
        defaultClassic: cloneTheme(defaultClassic)
    };
    // On load: read custom themes
    if (isWindowScope()) {
        readThemesFromLocal();
        let last = readLastTheme();
        _currentThemeObj = findThemeByName(last) || cloneTheme(defaultClassic);
        // Attach API globally
        window.TetrisTheme = ThemeAPI;
    } else {
        // Not a browser: initialize memory storage only
        readThemesFromLocal();
        let last = readLastTheme();
        _currentThemeObj = findThemeByName(last) || cloneTheme(defaultClassic);
    }
    return ThemeAPI;
}));
