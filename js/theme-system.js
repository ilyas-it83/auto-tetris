/* theme-system.js
   Handles color theme management for Tetris game: presets, custom, localStorage, import/export, preview, reset.
*/
(function (root, factory) {
    if (typeof exports === 'object' && typeof module !== 'undefined') {
        // Node.js/CommonJS (for tests)
        module.exports = factory();
    } else {
        // Browser global
        root.ThemeSystem = factory();
        // Singleton instance on window
        if (typeof window !== 'undefined') {
            window.themeSystem = new root.ThemeSystem();
        }
    }
})(typeof self !== 'undefined' ? self : this, function () {
    class ThemeSystem {
        constructor() {
            this.presets = {
                Classic: {
                    name: 'Classic',
                    board: '#000000',
                    background: '#667eea',
                    pieces: {
                        I: '#00ffff',
                        O: '#ffff00',
                        T: '#ff00ff',
                        S: '#00ff00',
                        Z: '#ff0000',
                        J: '#0000ff',
                        L: '#ffa500'
                    }
                },
                Neon: {
                    name: 'Neon',
                    board: '#101320',
                    background: '#0f0f22',
                    pieces: {
                        I: '#00ffe6',
                        O: '#fffa8c',
                        T: '#f23dff',
                        S: '#33ff5a',
                        Z: '#ff3860',
                        J: '#2b6fff',
                        L: '#ffad34'
                    }
                },
                Pastel: {
                    name: 'Pastel',
                    board: '#f0f0f0',
                    background: '#ffefba',
                    pieces: {
                        I: '#a7ffeb',
                        O: '#ffe082',
                        T: '#e1bee7',
                        S: '#b2dfdb',
                        Z: '#ffcdd2',
                        J: '#bbdefb',
                        L: '#ffd180'
                    }
                },
                Retro: {
                    name: 'Retro',
                    board: '#2d1f14',
                    background: '#cdaa7d',
                    pieces: {
                        I: '#3dffdf',
                        O: '#ffe800',
                        T: '#e176e7',
                        S: '#1de588',
                        Z: '#ff251a',
                        J: '#6266fc',
                        L: '#ff960d'
                    }
                },
                Monochrome: {
                    name: 'Monochrome',
                    board: '#222',
                    background: '#404040',
                    pieces: {
                        I: '#cccccc',
                        O: '#bbbbbb',
                        T: '#aaaaaa',
                        S: '#999999',
                        Z: '#888888',
                        J: '#777777',
                        L: '#666666'
                    }
                }
            };
            // Load or default
            this.activeTheme = this.loadTheme() || this.getPreset('Classic');
        }

        getPreset(name) {
            return JSON.parse(JSON.stringify(this.presets[name]));
        }

        setTheme(theme) {
            this.activeTheme = JSON.parse(JSON.stringify(theme));
            this.saveTheme();
        }

        saveTheme() {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('tetrisTheme', JSON.stringify(this.activeTheme));
            }
        }

        loadTheme() {
            if (typeof localStorage !== 'undefined') {
                let raw = localStorage.getItem('tetrisTheme');
                if (raw) {
                    try {
                        let parsed = JSON.parse(raw);
                        if (parsed && parsed.pieces) return parsed;
                    } catch (e) {}
                }
            }
            return null;
        }

        resetTheme() {
            this.setTheme(this.getPreset('Classic'));
            if (typeof localStorage !== 'undefined') {
                localStorage.removeItem('tetrisTheme');
            }
        }

        exportTheme() {
            return JSON.stringify(this.activeTheme, null, 2);
        }

        importTheme(json) {
            try {
                let theme = JSON.parse(json);
                if (theme && theme.pieces && theme.board && theme.background) {
                    theme = JSON.parse(JSON.stringify(theme)); // deep copy
                    theme.name = 'Custom'; // Always assign name 'Custom' after import
                    this.setTheme(theme);
                    return true;
                }
            } catch(e) {}
            return false;
        }
    }
    return ThemeSystem;
});
