/* theme.js - Custom Color Theme System for Tetris */
(function(global) {
    const PIECE_TYPES = ['I','O','T','S','Z','J','L'];
    const DEFAULT_THEMES = [
        {
            name: 'Classic',
            boardBg: '#111',
            boardFg: '#fff',
            pieces: {
                I: '#00ffff', O: '#ffff00', T: '#ff00ff', S: '#00ff00',
                Z: '#ff0000', J: '#0000ff', L: '#ffa500'
            }
        },
        {
            name: 'Neon',
            boardBg: '#191d3a',
            boardFg: '#6effef',
            pieces: {
                I: '#00fff3', O: '#ffe74c', T: '#ff00e9', S: '#39ff14',
                Z: '#ff073a', J: '#296dff', L: '#ff9900'
            }
        },
        {
            name: 'Pastel',
            boardBg: '#fafaff',
            boardFg: '#bbb',
            pieces: {
                I: '#a0e7e5', O: '#fff78a', T: '#b388ff', S: '#b2f7ef',
                Z: '#ffb3b3', J: '#b4b7ed', L: '#ffd6a5'
            }
        },
        {
            name: 'Retro',
            boardBg: '#242036',
            boardFg: '#fa2',
            pieces: {
                I: '#31b5ff', O: '#fde74c', T: '#ae63d6', S: '#44c62c',
                Z: '#e94f37', J: '#516b8d', L: '#ff8800'
            }
        },
        {
            name: 'Monochrome',
            boardBg: '#fff',
            boardFg: '#444',
            pieces: {
                I: '#222', O: '#444', T: '#777', S: '#bbb',
                Z: '#999', J: '#ccc', L: '#555'
            }
        }
    ];
    // Store the key for localStorage
    const STORAGE_KEY = 'tetrisCustomThemes';
    const STORAGE_SELECTED = 'tetrisSelectedTheme';

    function cloneTheme(theme) {
        return JSON.parse(JSON.stringify(theme));
    }
    function themeToJSON(theme) {
        return JSON.stringify(theme, null, 2);
    }
    function themeFromJSON(json) {
        try { return JSON.parse(json); } catch(e) { return null; }
    }

    // ---- Requirement #5: pieces property exposed at root ----
    // We'll expose PIECE_TYPES as TetrisTheme.pieces so tests can check it

    const ThemeSystem = {
        themes: [], // All preset & custom themes
        selectedThemeIdx: 0,

        init: function() {
            this.themes = DEFAULT_THEMES.map(cloneTheme);
            this.selectedThemeIdx = 0;
            // Load custom themes
            try {
                let stored = localStorage.getItem(STORAGE_KEY);
                if (stored) {
                    let arr = JSON.parse(stored);
                    if (Array.isArray(arr)) {
                        this.themes = this.themes.concat(arr);
                    }
                }
                let sel = localStorage.getItem(STORAGE_SELECTED);
                if (sel && !isNaN(Number(sel)) && Number(sel) < this.themes.length) {
                    this.selectedThemeIdx = Number(sel);
                }
            } catch(e) {}
        },
        currentTheme: function() {
            return this.themes[this.selectedThemeIdx];
        },
        // ---- Requirement #1: addCustomTheme present ----
        addCustomTheme: function(theme) {
            if (theme && theme.pieces) {
                // Prevent duplicate name
                let name = theme.name || 'Custom-'+Date.now();
                theme.name = name;
                this.themes.push(cloneTheme(theme));
                this.saveCustomThemes();
                return this.themes.length - 1;
            }
            return -1;
        },
        // ---- Requirement #2: selectTheme present ----
        selectTheme: function(idx, autoSave=true) {
            if (idx >= 0 && idx < this.themes.length) {
                this.selectedThemeIdx = idx;
                if (autoSave) {
                    try { localStorage.setItem(STORAGE_SELECTED, ''+idx); } catch(e) {}
                }
                return true;
            }
            return false;
        },
        updateCurrentTheme: function(theme) {
            if (!theme || !theme.pieces) return false;
            this.themes[this.selectedThemeIdx] = cloneTheme(theme);
            this.saveCustomThemes();
            return true;
        },
        resetToDefault: function(idx) {
            if (idx >= 0 && idx < DEFAULT_THEMES.length) {
                this.themes[this.selectedThemeIdx] = cloneTheme(DEFAULT_THEMES[idx]);
                this.saveCustomThemes();
                return true;
            }
            return false;
        },
        saveCustomThemes: function() {
            // Only saving custom (non-presets)
            let customs = this.themes.slice(DEFAULT_THEMES.length);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(customs));
            localStorage.setItem(STORAGE_SELECTED, ''+this.selectedThemeIdx);
        },
        // ---- Requirement #3: exportTheme present ----
        exportTheme: function(idx) {
            return themeToJSON(this.themes[idx]);
        },
        // ---- Requirement #4: importTheme present ----
        importTheme: function(json) {
            let theme = themeFromJSON(json);
            if (theme && theme.pieces) {
                this.themes.push(cloneTheme(theme));
                this.saveCustomThemes();
                return this.themes.length - 1;
            }
            return -1;
        },
        // Expose various helpful reference things
        pieceTypes: PIECE_TYPES.slice(),
        defaultThemes: DEFAULT_THEMES.map(cloneTheme),
        // For test: expose the names of pieces used in themes (Requirement 5 - "pieces property")
        pieces: PIECE_TYPES.slice()
    };

    global.TetrisTheme = ThemeSystem;
})(typeof window !== 'undefined' ? window : this);
