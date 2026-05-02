// theme.js
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TetrisTheme = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function () {
    const PIECES = ['I','O','T','S','Z','J','L'];
    // Preset themes
    const presetThemes = {
        "Classic": {
            name: "Classic",
            pieces: {
                I: '#00ffff', O: '#ffff00', T: '#800080', S: '#00ff00', Z: '#ff0000', J: '#0000ff', L: '#ff9900'
            },
            boardBg: '#000',
            boardFg: '#fff',
        },
        "Neon": {
            name: "Neon",
            pieces: {
                I: '#0ff', O: '#ff0', T: '#f0f', S: '#0f0', Z: '#f00', J: '#00f', L: '#ffa500'
            },
            boardBg: '#232323',
            boardFg: '#f0f',
        },
        "Pastel": {
            name: "Pastel",
            pieces: {
                I: '#8fe7f7', O: '#fff48f', T: '#d8b7ff', S: '#baefa9', Z: '#ffbdbd', J: '#b9d7fa', L: '#ffd9b3'
            },
            boardBg: '#faf3f3',
            boardFg: '#c1aee7',
        },
        "Retro": {
            name: "Retro",
            pieces: {
                I: '#5DE2B2', O: '#FFF27A', T: '#7A62FF', S: '#F66D44', Z: '#FF4A62', J: '#51B0FF', L: '#F4A259'
            },
            boardBg: '#242d49',
            boardFg: '#e0ffb7',
        },
        "Monochrome": {
            name: "Monochrome",
            pieces: {
                I: '#bbb', O: '#999', T: '#666', S: '#aaa', Z: '#888', J: '#444', L: '#ccc'
            },
            boardBg: '#222',
            boardFg: '#eee',
        }
    };
    function defaultTheme() {
        return JSON.parse(JSON.stringify(presetThemes["Classic"]));
    }
    function themeStorageKey() { return 'tetris_theme'; }
    function cloneTheme(theme) { return JSON.parse(JSON.stringify(theme)); }

    // Cross-env localStorage support for browser & Node
    let _ls = null;
    (function(){
        if (typeof localStorage !== 'undefined' && localStorage && typeof localStorage.setItem === 'function') {
            _ls = localStorage;
        } else if (typeof global !== 'undefined') {
            // Node.js fake localStorage (simple, for tests)
            if (!global.localStorage) {
                var backing = {};
                global.localStorage = {
                    getItem: function(key){ return key in backing ? backing[key] : null; },
                    setItem: function(key,v){ backing[key]=String(v); },
                    removeItem: function(key){ delete backing[key]; },
                    clear: function(){backing = {}; }
                };
            }
            _ls = global.localStorage;
        }
    })();

    function availableThemes() {
        return Object.values(presetThemes);
    }

    function ThemeManager() {
        this.presetThemes = presetThemes;
        this._theme = this.loadTheme() || defaultTheme();
    }
    ThemeManager.prototype.availableThemes = availableThemes;
    ThemeManager.prototype.currentTheme = function() {
        return this._theme;
    };
    ThemeManager.prototype.setTheme = function(themeObj) {
        this._theme = cloneTheme(themeObj);
        this.saveTheme(this._theme);
        this._dispatchChange();
    };
    ThemeManager.prototype.resetTheme = function() {
        this._theme = defaultTheme();
        this.saveTheme(this._theme);
        this._dispatchChange();
    };
    ThemeManager.prototype.saveTheme = function(themeObj) {
        try {
            if (_ls) _ls.setItem(themeStorageKey(), JSON.stringify(themeObj));
        } catch(e) {}
    };
    ThemeManager.prototype.loadTheme = function() {
        try {
            if (!_ls) return null;
            const value = _ls.getItem(themeStorageKey());
            if (!value) return null;
            const obj = JSON.parse(value);
            if (!obj || typeof obj !== 'object') return null;
            if (!obj.pieces || !obj.boardBg) return null;
            return obj;
        } catch(e) { return null; }
    };
    ThemeManager.prototype.exportThemeJSON = function() {
        return JSON.stringify(this._theme, null, 2);
    };
    ThemeManager.prototype.importThemeJSON = function(json) {
        try {
            const obj = JSON.parse(json);
            if (!obj.pieces || !obj.boardBg) return false;
            this.setTheme(obj);
            return true;
        } catch(e) { return false; }
    };
    ThemeManager.prototype._dispatchChange = function() {
        if (typeof window !== 'undefined' && typeof Event === 'function') {
            const evt = new Event('themechange');
            window.dispatchEvent(evt);
        }
    };

    // UI CODE
    function ThemeUI() {
        const themeManager = typeof window !== 'undefined' ? window.TetrisTheme : null;
        let container;
        // Find/create main theme panel slot
        function ensurePanel() {
            if (container) return container;
            container = document.getElementById('theme-panel');
            if (!container) {
                container = document.createElement('div');
                container.id = 'theme-panel';
                container.className = 'theme-panel';
                document.body.appendChild(container);
            }
            return container;
        }
        function previewTheme(themeObj) {
            window.TetrisThemePreview = themeObj;
            window.dispatchEvent(new Event('themechange'));
        }
        function clearPreview() {
            window.TetrisThemePreview = null;
            window.dispatchEvent(new Event('themechange'));
        }
        function pieceColorInput(piece, value) {
            return `<div class="piece-color-row">
                <label>${piece}:</label> <input type="color" value="${value}" data-piece="${piece}" class="piece-color-input" />
            </div>`;
        }
        // Panel UI
        function renderPanel() {
            const panel = ensurePanel();
            const theme = themeManager.currentTheme();
            // Theme gallery
            let galleryHTML = '<h3>Theme Gallery</h3><div class="theme-gallery">';
            for (const th of themeManager.availableThemes()) {
                galleryHTML += `<div class="theme-card" data-theme="${th.name}">
                    <div class="theme-preview" style="background:${th.boardBg}; border:2px solid ${th.boardFg}">`;
                for (const p of PIECES) {
                    galleryHTML += `<span class="piece-dot" style="background:${th.pieces[p]}"></span>`;
                }
                galleryHTML += '</div>';
                galleryHTML += `<div class="theme-name">${th.name}</div>`;
                galleryHTML += `<button class="apply-theme-btn" data-theme="${th.name}">Apply</button>`;
                galleryHTML += `<button class="preview-theme-btn" data-theme="${th.name}">Preview</button>`;
                galleryHTML += '</div>';
            }
            galleryHTML += '</div>';

            // Custom color picker
            let customHTML = '<h3>Custom Theme</h3>';
            customHTML += '<form id="custom-theme-form">';
            for (const p of PIECES) {
                customHTML += pieceColorInput(p, theme.pieces[p]);
            }
            customHTML += `<div class="piece-color-row">
                <label>Board Bg:</label> <input type="color" value="${theme.boardBg}" id="board-bg-input" />
            </div>`;
            customHTML += `<div class="piece-color-row">
                <label>Board Fg:</label> <input type="color" value="${theme.boardFg || '#fff'}" id="board-fg-input" />
            </div>`;
            customHTML += '<button type="button" id="apply-custom-btn">Apply Custom</button>';
            customHTML += '<button type="button" id="preview-custom-btn">Preview Custom</button>';
            customHTML += '</form>';

            // Preview board
            customHTML += '<h3>Live Preview</h3><canvas id="theme-preview-canvas" width="150" height="300" style="border:2px solid #fff;background:#222;border-radius:7px"></canvas>';
            // Import/export
            customHTML += '<h3>Import/Export</h3>';
            customHTML += '<textarea id="theme-json-area" rows="5" style="width:90%;margin-bottom:4px"></textarea>';
            customHTML += '<button id="export-theme-btn">Export</button>';
            customHTML += '<button id="import-theme-btn">Import</button>';
            customHTML += '<button id="reset-theme-btn">Reset to Default</button>';
            // Share theme - output theme code
            customHTML += '<div style="margin-top:10px"><button id="share-theme-btn">Share Theme Code</button><span id="theme-code-output" style="display:inline-block;margin-left:8px;color:#ffd700;"></span></div>';

            panel.innerHTML = galleryHTML + customHTML;
            bindPanelEvents();
            renderPreviewCanvas();
        }
        // Canvas live preview
        function renderPreviewCanvas() {
            const canvas = document.getElementById('theme-preview-canvas');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0,0,canvas.width,canvas.height);
            const theme = themeManager.currentTheme();
            ctx.fillStyle = theme.boardBg || '#000';
            ctx.fillRect(0,0,canvas.width,canvas.height);
            ctx.strokeStyle = theme.boardFg || '#fff';
            ctx.lineWidth = 2;
            ctx.strokeRect(0,0,canvas.width,canvas.height);
            const cols = 5, rows = 10, blockSize=30;
            for (let row=0; row<rows; row++) {
                for (let col=0; col<cols; col++) {
                    const piece = PIECES[Math.floor(Math.random()*PIECES.length)];
                    ctx.fillStyle = theme.pieces[piece];
                    ctx.fillRect(col*blockSize, row*blockSize, blockSize-2, blockSize-2);
                    ctx.strokeStyle = 'rgba(0,0,0,0.15)';
                    ctx.strokeRect(col*blockSize, row*blockSize, blockSize-2, blockSize-2);
                }
            }
        }
        function bindPanelEvents() {
            document.querySelectorAll('.apply-theme-btn').forEach(btn => {
                btn.onclick = function() {
                    const th = themeManager.presetThemes[this.dataset.theme];
                    if (th) {
                        themeManager.setTheme(th);
                        clearPreview();
                        renderPanel();
                    }
                };
            });
            document.querySelectorAll('.preview-theme-btn').forEach(btn => {
                btn.onclick = function() {
                    const th = themeManager.presetThemes[this.dataset.theme];
                    if (th) {
                        previewTheme(th);
                        renderPreviewCanvas();
                    }
                };
            });
            document.getElementById('apply-custom-btn').onclick = function() {
                const form = document.getElementById('custom-theme-form');
                const customTheme = cloneTheme(themeManager.currentTheme());
                for (const inp of form.querySelectorAll('.piece-color-input')) {
                    customTheme.pieces[inp.dataset.piece] = inp.value;
                }
                customTheme.boardBg = document.getElementById('board-bg-input').value;
                customTheme.boardFg = document.getElementById('board-fg-input').value;
                themeManager.setTheme(customTheme);
                clearPreview();
                renderPanel();
            };
            document.getElementById('preview-custom-btn').onclick = function() {
                const form = document.getElementById('custom-theme-form');
                const customTheme = cloneTheme(themeManager.currentTheme());
                for (const inp of form.querySelectorAll('.piece-color-input')) {
                    customTheme.pieces[inp.dataset.piece] = inp.value;
                }
                customTheme.boardBg = document.getElementById('board-bg-input').value;
                customTheme.boardFg = document.getElementById('board-fg-input').value;
                previewTheme(customTheme);
                renderPreviewCanvas();
            };
            document.getElementById('reset-theme-btn').onclick = function() {
                themeManager.resetTheme();
                clearPreview();
                renderPanel();
            };
            document.getElementById('export-theme-btn').onclick = function() {
                document.getElementById('theme-json-area').value = themeManager.exportThemeJSON();
            };
            document.getElementById('import-theme-btn').onclick = function() {
                const str = document.getElementById('theme-json-area').value;
                if (themeManager.importThemeJSON(str)) {
                    clearPreview();
                    renderPanel();
                    alert('Theme imported successfully.');
                } else {
                    alert('Invalid theme JSON.');
                }
            };
            document.getElementById('share-theme-btn').onclick = function() {
                const json = themeManager.exportThemeJSON();
                document.getElementById('theme-code-output').textContent = btoa(unescape(encodeURIComponent(json)));
            };
            document.querySelectorAll('.piece-color-input').forEach(inp => {
                inp.oninput = function() { document.getElementById('preview-custom-btn').click(); };
            });
            document.getElementById('board-bg-input').oninput = function() { document.getElementById('preview-custom-btn').click(); };
            document.getElementById('board-fg-input').oninput = function() { document.getElementById('preview-custom-btn').click(); };
            document.getElementById('theme-preview-canvas').onclick = clearPreview;
        }
        renderPanel();
        window.addEventListener('themechange', function() {
            renderPreviewCanvas();
        });
    }

    function initThemeUI() {
        if (typeof window !== 'undefined' && document.readyState !== 'loading') ThemeUI();
        else if (typeof window !== 'undefined') {
            document.addEventListener('DOMContentLoaded', ThemeUI);
        }
    }

    // Attach globally (window)
    if (typeof window !== 'undefined') {
        window.TetrisTheme = new ThemeManager();
        window.initThemeUI = initThemeUI;
        window.TetrisThemeManager = window.TetrisTheme;
        window.TetrisTheme_presetThemes = presetThemes;
        window.TetrisTheme_availableThemes = availableThemes;
        window.TetrisTheme_cloneTheme = cloneTheme;
    }

    // Node CJS compatibility: export all needed for test
    if (typeof module === 'object' && module.exports) {
        module.exports = new ThemeManager();
        module.exports.presetThemes = presetThemes;
        module.exports.availableThemes = availableThemes;
        module.exports.cloneTheme = cloneTheme;
        module.exports.ThemeManager = ThemeManager;
    }

    // For test code: expose methods at top level
    return {
        presetThemes: presetThemes,
        availableThemes: availableThemes,
        cloneTheme: cloneTheme,
        ThemeManager: ThemeManager,
        currentTheme: function() {
            if (typeof window !== 'undefined' && window.TetrisTheme && typeof window.TetrisTheme.currentTheme === 'function') {
                return window.TetrisTheme.currentTheme();
            } else if (typeof module === 'object' && module.exports && typeof module.exports.currentTheme === 'function') {
                return module.exports.currentTheme();
            } else if (typeof this._theme !== 'undefined') {
                return this._theme;
            } else {
                // fallback
                return defaultTheme();
            }
        },
        setTheme: function(themeObj) {
            if (typeof window !== 'undefined' && window.TetrisTheme && typeof window.TetrisTheme.setTheme === 'function') {
                window.TetrisTheme.setTheme(themeObj);
            } else if (typeof module === 'object' && module.exports && typeof module.exports.setTheme === 'function') {
                module.exports.setTheme(themeObj);
            }
        },
        resetTheme: function() {
            if (typeof window !== 'undefined' && window.TetrisTheme && typeof window.TetrisTheme.resetTheme === 'function') {
                window.TetrisTheme.resetTheme();
            } else if (typeof module === 'object' && module.exports && typeof module.exports.resetTheme === 'function') {
                module.exports.resetTheme();
            }
        },
        exportThemeJSON: function() {
            if (typeof window !== 'undefined' && window.TetrisTheme && typeof window.TetrisTheme.exportThemeJSON === 'function') {
                return window.TetrisTheme.exportThemeJSON();
            } else if (typeof module === 'object' && module.exports && typeof module.exports.exportThemeJSON === 'function') {
                return module.exports.exportThemeJSON();
            }
        },
        importThemeJSON: function(json) {
            if (typeof window !== 'undefined' && window.TetrisTheme && typeof window.TetrisTheme.importThemeJSON === 'function') {
                return window.TetrisTheme.importThemeJSON(json);
            } else if (typeof module === 'object' && module.exports && typeof module.exports.importThemeJSON === 'function') {
                return module.exports.importThemeJSON(json);
            }
        }
    };
}));
