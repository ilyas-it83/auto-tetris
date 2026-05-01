// theme.js
(function(global) {
    // --- Theme Definitions ---
    const PIECE_KEYS = ["I", "O", "T", "S", "Z", "J", "L"];

    // Preset themes
    const PRESET_THEMES = {
        Classic: {
            name: "Classic",
            type: "preset",
            pieces: {
                I: "#00ffff",
                O: "#ffff00",
                T: "#ff00ff",
                S: "#00ff00",
                Z: "#ff0000",
                J: "#0000ff",
                L: "#ffa500"
            },
            boardBg: "#000",
            boardFg: "#fff"
        },
        Neon: {
            name: "Neon",
            type: "preset",
            pieces: {
                I: "#0ff",
                O: "#ff0",
                T: "#f0f",
                S: "#5fff75",
                Z: "#fb387c",
                J: "#1ef2ff",
                L: "#ffb74c"
            },
            boardBg: "#19161a",
            boardFg: "#00f7ff"
        },
        Pastel: {
            name: "Pastel",
            type: "preset",
            pieces: {
                I: "#a3f2fd",
                O: "#fafd9d",
                T: "#e1b6f5",
                S: "#adec9c",
                Z: "#fcb6ba",
                J: "#bac8fa",
                L: "#ffd8b6"
            },
            boardBg: "#fafaff",
            boardFg: "#c5c5dd"
        },
        Retro: {
            name: "Retro",
            type: "preset",
            pieces: {
                I: "#1fd655",
                O: "#f7de00",
                T: "#b5316a",
                S: "#53ff1f",
                Z: "#ff4a4a",
                J: "#2d5bd7",
                L: "#ef963b"
            },
            boardBg: "#233e41",
            boardFg: "#bfb181"
        },
        Monochrome: {
            name: "Monochrome",
            type: "preset",
            pieces: {
                I: "#e0e0e0",
                O: "#bbbbbb",
                T: "#888888",
                S: "#cccccc",
                Z: "#999999",
                J: "#666666",
                L: "#444444"
            },
            boardBg: "#111",
            boardFg: "#aaa"
        }
    };
    const DEFAULT_THEME = PRESET_THEMES.Classic;

    function getStorage() {
        if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
        return null;
    }
    function getDocument() {
        if (typeof document !== 'undefined') return document;
        return null;
    }
    function getWindow() {
        if (typeof window !== 'undefined') return window;
        return null;
    }

    let currentTheme = loadThemeFromStorage() || DEFAULT_THEME;

    function applyTheme(theme) {
        currentTheme = theme;
        // Save custom theme if not preset
        if (theme.type !== 'preset') {
            saveThemeToStorage(theme);
        } else {
            saveThemeToStorage(null);
        }
        // Change CSS background, etc.
        var doc = getDocument();
        if (doc && doc.body && theme.boardBg) {
            doc.body.style.background = theme.bgGradient || theme.boardBg;
        }
        // Signal renderer to re-render if needed
        var win = getWindow();
        if (win && win.renderer && typeof win.renderer.drawGrid === 'function') {
            win.renderer.drawGrid();
            if (typeof win.renderer.drawPiece === 'function') win.renderer.drawPiece();
        }
    }

    function saveThemeToStorage(theme) {
        var storage = getStorage();
        if (storage) {
            if (theme && theme.type !== 'preset') {
                storage.setItem('tetrisTheme', JSON.stringify(theme));
            } else {
                storage.removeItem('tetrisTheme');
            }
        }
    }

    function loadThemeFromStorage() {
        var storage = getStorage();
        if (storage) {
            const data = storage.getItem('tetrisTheme');
            if (data) {
                try {
                    return JSON.parse(data);
                } catch(e) { return null; }
            }
        }
        return null;
    }

    function getThemeList() {
        return Object.values(PRESET_THEMES);
    }
    function getCurrentTheme() {
        return currentTheme;
    }
    function resetTheme() {
        applyTheme(DEFAULT_THEME);
        return DEFAULT_THEME;
    }
    function exportThemeJSON(theme) {
        return JSON.stringify(theme, null, 2);
    }
    function importThemeJSON(str) {
        try {
            const theme = JSON.parse(str);
            validateTheme(theme);
            theme.type = 'custom';
            return theme;
        } catch(e) {
            throw new Error('Invalid theme JSON');
        }
    }
    function validateTheme(theme) {
        if (!theme || typeof theme !== 'object') throw new Error('Invalid theme');
        if (!theme.pieces) throw new Error('Theme missing pieces');
        PIECE_KEYS.forEach(key => {
            if (!theme.pieces[key]) throw new Error('Theme missing piece color: ' + key);
        });
        if (!theme.boardBg) throw new Error('Theme missing board background');
    }

    // --- UI ---
    function setupThemeUI() {
        var doc = getDocument();
        if (!doc) return;
        // Create panel
        let panel = doc.getElementById('theme-panel');
        if (!panel) {
            panel = doc.createElement('div');
            panel.id = 'theme-panel';
            panel.className = 'theme-panel';
            doc.body.appendChild(panel);
        }
        panel.innerHTML = renderThemePanel();
        bindThemeUI(panel);
        // Create modal (hidden)
        let modal = doc.getElementById('theme-modal');
        if (!modal) {
            modal = doc.createElement('div');
            modal.id = 'theme-modal';
            modal.className = 'theme-modal';
            modal.style.display = 'none';
            doc.body.appendChild(modal);
        }
    }
    function renderThemePanel() {
        let presetThemes = getThemeList();
        let current = getCurrentTheme();
        let html = `<h3>Theme Gallery</h3>
            <div class="theme-gallery">`;
        for (let preset of presetThemes) {
            html += `<div class="theme-thumb" data-theme="${preset.name}">
                <div class="theme-preview">${renderThemePreviewBoard(preset)}</div>
                <div class="theme-title">${preset.name}</div>
                <button class="theme-apply-btn" data-theme="${preset.name}">Apply</button>
            </div>`;
        }
        html += `</div>
            <div class="theme-actions">
                <button id="customize-theme-btn">Customize</button>
                <button id="import-theme-btn">Import</button>
                <button id="export-theme-btn">Export</button>
                <button id="reset-theme-btn">Reset</button>
            </div>`;
        html += `<div id="theme-custom-live-preview" class="theme-preview-board"></div>`;
        html += '<div id="theme-json-export-container" style="display:none"><textarea id="theme-json-export" readonly rows="7"></textarea><button id="copy-theme-json-btn">Copy</button></div>';
        html += `<div id="theme-share-code-container"></div>`;
        return html;
    }
    function renderThemePreviewBoard(theme) {
        let rows = 4, cols = 4;
        let pieceKeys = PIECE_KEYS;
        let box = '<div class="board-mini">';
        for(let r=0;r<rows;r++) {
            box += '<div class="board-mini-row">';
            for(let c=0;c<cols;c++) {
                let idx = r*cols + c;
                let k = pieceKeys[idx%pieceKeys.length];
                box += `<span class="mini-block" style="background:${theme.pieces[k]};box-shadow:0 1px 4px #0002"></span>`;
            }
            box += '</div>';
        }
        box += '</div>';
        return box;
    }
    function bindThemeUI(panel) {
        // Apply preset
        let btns = panel.querySelectorAll('.theme-apply-btn');
        btns.forEach(btn => {
            btn.onclick = function() {
                let t = PRESET_THEMES[btn.getAttribute('data-theme')];
                if (t) {
                    applyTheme(t);
                    setupThemeUI();
                }
            };
        });
        // Customize
        panel.querySelector('#customize-theme-btn').onclick = showCustomizeModal;
        // Export
        panel.querySelector('#export-theme-btn').onclick = function() {
            let data = exportThemeJSON(getCurrentTheme());
            let field = getDocument().getElementById('theme-json-export');
            let box = getDocument().getElementById('theme-json-export-container');
            field.value = data;
            box.style.display = '';
        };
        // Copy export
        panel.querySelector('#copy-theme-json-btn').onclick = function() {
            let field = getDocument().getElementById('theme-json-export');
            field.select();
            if (typeof document !== 'undefined' && document.execCommand) document.execCommand('copy');
        };
        // Import
        panel.querySelector('#import-theme-btn').onclick = function() {
            showImportModal();
        };
        // Reset theme
        panel.querySelector('#reset-theme-btn').onclick = function() {
            resetTheme();
            setupThemeUI();
        };
    }

    function showCustomizeModal() {
        var doc = getDocument();
        let modal = doc.getElementById('theme-modal');
        let theme = JSON.parse(JSON.stringify(getCurrentTheme()));
        if (theme.type === 'preset') {
            // start from a copy for customization
            theme = JSON.parse(JSON.stringify(DEFAULT_THEME));
        }
        let html = `<div class="modal-content customize-theme-modal">
            <h2>Customize Theme</h2><form id="customize-theme-form">
            <div class="piece-customizers">`;
        for(let k of PIECE_KEYS) {
            html += `<label>${k} <input type="color" class="piece-color-input" name="${k}" value="${theme.pieces[k]}"></label>`;
        }
        html += `</div>
            <label>Board Background <input type="color" name="boardBg" value="${theme.boardBg}"></label>
            <label>Board Border <input type="color" name="boardFg" value="${theme.boardFg || '#fff'}"></label>
            <div class="modal-actions">
                <button type="button" id="preview-custom-theme">Preview</button>
                <button type="submit">Save & Apply</button>
                <button type="button" id="cancel-custom-theme">Cancel</button>
            </div>
            </form><div id="custom-theme-live-preview" class="theme-preview-board"></div>
        </div>`;
        modal.innerHTML = html;
        modal.style.display = 'block';
        bindCustomizeModal(theme);
    }
    function bindCustomizeModal(draftTheme) {
        var doc = getDocument();
        let modal = doc.getElementById('theme-modal');
        let form = modal.querySelector('#customize-theme-form');
        form.onsubmit = function(e) {
            e.preventDefault();
            const t = Object.assign({}, draftTheme, {
                pieces: {}
            });
            let f = new FormData(form);
            PIECE_KEYS.forEach(k => {
                t.pieces[k] = f.get(k);
            });
            t.boardBg = f.get('boardBg');
            t.boardFg = f.get('boardFg');
            t.type = 'custom';
            applyTheme(t);
            setupThemeUI();
            modal.style.display = 'none';
        };
        modal.querySelector('#cancel-custom-theme').onclick = function() {
            modal.style.display = 'none';
        };
        modal.querySelector('#preview-custom-theme').onclick = function() {
            const t = Object.assign({}, draftTheme, {
                pieces: {}
            });
            let f = new FormData(form);
            PIECE_KEYS.forEach(k => {
                t.pieces[k] = f.get(k);
            });
            t.boardBg = f.get('boardBg');
            t.boardFg = f.get('boardFg');
            t.type = 'custom';
            // Render live preview
            let prevDiv = modal.querySelector('#custom-theme-live-preview');
            prevDiv.innerHTML = renderThemePreviewBoard(t);
        };
    }

    function showImportModal() {
        var doc = getDocument();
        let modal = doc.getElementById('theme-modal');
        let html = `<div class="modal-content import-theme-modal">
        <h2>Import Theme JSON</h2>
        <textarea id="import-theme-json" rows="8" style="width:99%"></textarea>
        <div class="modal-actions">
            <button id="import-theme-apply">Import & Apply</button>
            <button id="import-theme-cancel">Cancel</button>
        </div></div>`;
        modal.innerHTML = html;
        modal.style.display = 'block';
        modal.querySelector('#import-theme-apply').onclick = function() {
            let str = modal.querySelector('#import-theme-json').value;
            try {
                let theme = importThemeJSON(str);
                applyTheme(theme);
                setupThemeUI();
                modal.style.display = 'none';
            } catch(e) {
                alert('Import failed: '+e.message);
            }
        };
        modal.querySelector('#import-theme-cancel').onclick = function() {
            modal.style.display = 'none';
        };
    }

    // -- Share code feature --
    function getThemeCode(theme) {
        // Create short code: (base64 json)
        if (typeof btoa === 'function') {
            return btoa(unescape(encodeURIComponent(JSON.stringify(theme))));
        } else if (typeof Buffer !== 'undefined') {
            return Buffer.from(JSON.stringify(theme), 'utf8').toString('base64');
        } else {
            throw new Error('No base64 support in this environment');
        }
    }
    function setThemeFromCode(code) {
        try {
            var json;
            if (typeof atob === 'function') {
                json = decodeURIComponent(escape(atob(code)));
            } else if (typeof Buffer !== 'undefined') {
                json = Buffer.from(code, 'base64').toString('utf8');
            } else {
                throw new Error('No base64 support in this environment');
            }
            let obj = JSON.parse(json);
            validateTheme(obj);
            applyTheme(obj);
            return true;
        } catch(e) {
            return false;
        }
    }
    // Show code after theme applied
    function updateThemeShareCode() {
        var doc = getDocument();
        let cont = doc.getElementById('theme-share-code-container');
        if (!cont) return;
        let code = getThemeCode(getCurrentTheme());
        cont.innerHTML = `<div class="share-theme-block"><label>Share Theme Code:</label><input id="theme-share-code" value="${code}" readonly style="max-width:320px;">
        <button id="copy-theme-code">Copy</button>
        <button id="load-theme-code">Load</button></div>`;
        cont.querySelector('#copy-theme-code').onclick = function() {
            let c = doc.getElementById('theme-share-code');
            c.select();
            if (typeof document !== 'undefined' && document.execCommand) document.execCommand('copy');
        };
        cont.querySelector('#load-theme-code').onclick = function() {
            let c = typeof prompt === 'function' ? prompt('Paste theme code:') : null;
            if (c && setThemeFromCode(c)) {
                setupThemeUI();
            } else {
                alert('Invalid code!');
            }
        };
    }
    // ---- Styles (inject minimal for theme UI) ----
    function injectThemeStyles() {
        var doc = getDocument();
        if (!doc.getElementById('theme-ui-style')) {
            let style = doc.createElement('style');
            style.id = 'theme-ui-style';
            style.innerHTML = `
        .theme-panel {
            margin: 28px auto 0 auto; background:rgba(0,0,0,0.22); color:#fff; padding:16px 16px 4px 16px; border-radius:13px; max-width:560px; min-width:300px; box-shadow:0 4px 30px #0003; position:relative;z-index:10; font-size:1em;
        }
        .theme-gallery { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:16px; margin-bottom:11px;}
        .theme-thumb { background:rgba(0,0,0,0.13); border-radius:8px; padding:9px; text-align:center; box-shadow:0 2px 10px #0014; border:1.5px solid #333;position:relative;}
        .theme-title { font-size:1.05em;font-weight:500; margin-bottom:7px; margin-top:8px;}
        .theme-preview { margin:0 auto 7px auto;}
        .theme-preview-board, .board-mini {display:inline-block;}
        .board-mini-row { display:flex;}
        .mini-block { display:inline-block;width:16px; height:16px; margin:1px;border-radius:4px;border:1px solid #2222; box-shadow:0 0 5px #00000060 inset;}
        .theme-actions { margin:12px 0 5px 0; display:flex; flex-direction:row; gap:9px; justify-content:center;}
        .theme-actions button { padding:7px 14px; font-size:0.96em; }
        .theme-modal { position:fixed;z-index:999;left:0;top:0;width:100vw;height:100vh;display:flex;align-items:center;justify-content:center;background:rgba(16,14,30,0.54);}
        .modal-content { background: #151528; color:#ddd; border-radius:13px; padding:24px 28px 18px 28px; min-width:260px; max-width:95vw; box-shadow:0 8px 48px #112; text-align:left; position:relative;}
        .piece-customizers { display:grid; grid-template-columns:repeat(4,1fr); gap:7px 15px; margin-bottom:13px;}
        .piece-customizers label { font-size:1em; display:flex; flex-direction:row; gap:7px; align-items:center; }
        .modal-actions { margin-top:16px; display:flex; gap:8px; }
        .modal-actions button { padding:7px 13px; font-size:1em; }
        #theme-json-export { width: 98%; font-size:1em; margin-top:4px;margin-bottom:5px;}
        #theme-json-export-container { margin-top:11px; }
        .share-theme-block {margin-top:9px;}
        #theme-share-code {font-size:1em;width:180px;}
        .theme-thumb button {margin-top:6px; font-size:0.91em;padding:5px 11px;}
        #custom-theme-live-preview {margin-top:14px; text-align:center;}
        .theme-thumb .theme-preview {margin-bottom:2px;}
        `;
            doc.head.appendChild(style);
        }
    }

    // --- On page load ---
    function bootThemeSystem() {
        injectThemeStyles();
        setupThemeUI();
        updateThemeShareCode();
    }

    // Expose API
    global.TetrisTheme = {
        getPresets: getThemeList,
        currentTheme: getCurrentTheme,
        apply: applyTheme,
        exportTheme: exportThemeJSON,
        importTheme: importThemeJSON,
        reset: resetTheme,
        getThemeCode: getThemeCode,
        setThemeFromCode: setThemeFromCode,
        setupUI: setupThemeUI
    };

    // Auto-init on DOMContentLoaded
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('DOMContentLoaded', function() {
            bootThemeSystem();
        });
    }

})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
