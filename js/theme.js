// theme.js
// Custom Color Theme System for Tetris
(function(global) {
    // Default and Preset Themes
    const PRESET_THEMES = {
        Classic: {
            name: "Classic",
            pieces: {
                I: "#00ffff",
                O: "#ffff00",
                T: "#ff00ff",
                S: "#00ff00",
                Z: "#ff0000",
                J: "#0000ff",
                L: "#ffa500"
            },
            boardBg: "#222",
            boardFg: "#fff"
        },
        Neon: {
            name: "Neon",
            pieces: {
                I: "#00f0ff",
                O: "#fff940",
                T: "#f014e2",
                S: "#38ff9c",
                Z: "#ff3040",
                J: "#0a1aff",
                L: "#ffab3a"
            },
            boardBg: "#131327",
            boardFg: "#0ff"
        },
        Pastel: {
            name: "Pastel",
            pieces: {
                I: "#BEE1E6",
                O: "#FFD6F6",
                T: "#BFD8B8",
                S: "#FFA8B6",
                Z: "#B6D6F6",
                J: "#A2D2FF",
                L: "#FFB4A2"
            },
            boardBg: "#fff6f6",
            boardFg: "#e1bee1"
        },
        Retro: {
            name: "Retro",
            pieces: {
                I: "#5fe2ff",
                O: "#FFD140",
                T: "#D33C6A",
                S: "#91DC5A",
                Z: "#FF4144",
                J: "#3E87A6",
                L: "#FFA842"
            },
            boardBg: "#331a00",
            boardFg: "#ffcc29"
        },
        Monochrome: {
            name: "Monochrome",
            pieces: {
                I: "#cccccc",
                O: "#dddddd",
                T: "#b2b2b2",
                S: "#e2e2e2",
                Z: "#a9a9a9",
                J: "#888888",
                L: "#333333"
            },
            boardBg: "#111",
            boardFg: "#eee"
        }
    };

    function cloneTheme(theme) {
        return JSON.parse(JSON.stringify(theme));
    }

    function defaultTheme() {
        return cloneTheme(PRESET_THEMES.Classic);
    }

    // Theme management
    class TetrisThemeManager {
        constructor() {
            this._current = defaultTheme();
            this._customThemes = this.loadCustomThemes();
        }

        currentTheme() {
            return this._current;
        }

        presetThemes() {
            return PRESET_THEMES;
        }

        customThemes() {
            return this._customThemes;
        }

        applyTheme(themeData) {
            this._current = cloneTheme(themeData);
            this.saveCurrentTheme();
        }

        resetTheme() {
            this._current = defaultTheme();
            this.saveCurrentTheme();
        }

        saveCurrentTheme() {
            if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.setItem('tetrisCurrentTheme', JSON.stringify(this._current));
            }
        }

        loadCurrentTheme() {
            if (typeof window !== 'undefined' && window.localStorage) {
                let saved = window.localStorage.getItem('tetrisCurrentTheme');
                if (saved) {
                    try {
                        this._current = JSON.parse(saved);
                    } catch (e) {
                        this._current = defaultTheme();
                    }
                }
            }
        }

        saveCustomThemes() {
            if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.setItem('tetrisCustomThemes', JSON.stringify(this._customThemes));
            }
        }

        loadCustomThemes() {
            if (typeof window !== 'undefined' && window.localStorage) {
                let saved = window.localStorage.getItem('tetrisCustomThemes');
                if (saved) {
                    try {
                        return JSON.parse(saved);
                    } catch (e) { }
                }
            }
            return [];
        }

        addCustomTheme(theme) {
            this._customThemes.push(cloneTheme(theme));
            this.saveCustomThemes();
        }

        removeCustomTheme(index) {
            this._customThemes.splice(index, 1);
            this.saveCustomThemes();
        }

        importThemeJSON(jsonStr) {
            try {
                let obj = JSON.parse(jsonStr);
                if (obj && obj.pieces && obj.boardBg && obj.boardFg) {
                    this.addCustomTheme(obj);
                    return obj;
                }
            } catch (e) { }
            return null;
        }

        exportThemeJSON(themeData) {
            return JSON.stringify(themeData, null, 2);
        }
    }

    // Export for browser and Node.js/test
    // We need 'global' for browser, 'global' or 'globalThis' for Node, and 'module' for Node.js
    // But raw JS files (no build tool) must ensure compatibility.
    // Fix: Use 'typeof module !== "undefined" && module.exports' for Node, otherwise put on 'global'.
    if (typeof module !== "undefined" && module.exports) {
        // Node.js
        module.exports = {
            TetrisThemeManager,
            PRESET_THEMES,
            defaultTheme,
            cloneTheme
        };
    } else {
        // Browser or other env
        if (typeof global.TetrisTheme === "undefined") {
            global.TetrisTheme = new TetrisThemeManager();
            if (typeof global.TetrisTheme.loadCurrentTheme === "function") {
                global.TetrisTheme.loadCurrentTheme();
            }
        }
        global.TetrisThemeManager = TetrisThemeManager;
        global.PRESET_THEMES = PRESET_THEMES;
        global.defaultTheme = defaultTheme;
        global.cloneTheme = cloneTheme;
    }

})(typeof module !== "undefined" && module.exports ? global : (typeof window !== "undefined" ? window : global));
