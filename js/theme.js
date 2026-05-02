// theme.js - Custom Color Theme System for Auto-Playing Tetris
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TetrisTheme = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function() {
    // --- Theme Presets ---
    const PRESET_THEMES = {
        'Classic': {
            name: 'Classic',
            boardBg: '#121212',
            boardFg: '#fff',
            I: '#00f0f0',
            J: '#0000f0',
            L: '#ff9900',
            O: '#f8f000',
            S: '#00f000',
            T: '#a000f0',
            Z: '#f00000',
            ghost: 'rgba(255,255,255,0.19)',
        },
        'Neon': {
            name: 'Neon',
            boardBg: '#191a2f',
            boardFg: '#11e3fa',
            I: '#30ffd7',
            J: '#6c6df7',
            L: '#ffae4f',
            O: '#ffff56',
            S: '#86f78d',
            T: '#c169d0',
            Z: '#fc5252',
            ghost: 'rgba(255,255,255,0.25)',
        },
        'Pastel': {
            name: 'Pastel',
            boardBg: '#f7f5ff',
            boardFg: '#9e9ea7',
            I: '#91f0f0',
            J: '#98b6ff',
            L: '#ffdeab',
            O: '#f7fb92',
            S: '#baf5d4',
            T: '#deacf5',
            Z: '#ffcccc',
            ghost: 'rgba(150,150,150,0.12)',
        },
        'Retro': {
            name: 'Retro',
            boardBg: '#27221d',
            boardFg: '#e7c978',
            I: '#5bccff',
            J: '#1d2b53',
            L: '#ffbe0b',
            O: '#ffe066',
            S: '#a3ffd6',
            T: '#b073ef',
            Z: '#ff595e',
            ghost: 'rgba(255,255,170,0.16)',
        },
        'Monochrome': {
            name: 'Monochrome',
            boardBg: '#222',
            boardFg: '#aaa',
            I: '#bcbcbc',
            J: '#5a5a5a',
            L: '#c8c8c8',
            O: '#e0e0e0',
            S: '#8e8e8e',
            T: '#adadad',
            Z: '#575757',
            ghost: 'rgba(180,180,180,0.10)',
        }
    };

    const PIECE_KEYS = ['I','J','L','O','S','T','Z'];
    const THEME_STORAGE_KEY = 'tetris-custom-theme';
    const THEME_CODE_PREFIX = 'TETR_THEME_';

    // --- State ---
    let currentTheme = null;
    let themePreview = null; // If set, is what's previewed (not live)
    let themeUpdatedCallback = null; // Renderer/main can bind to this

    // --- Utility --
    function clone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }
    function colorsValid(theme) {
        for (let k of PIECE_KEYS) {
            if (!/^#[0-9a-fA-F]{6}$/.test(theme[k])) return false;
        }
        return !!theme.boardBg && !!theme.boardFg;
    }
    function themeToExportObj(theme) {
        return Object.fromEntries(Object.entries(theme).filter(([k])=>k==='name'||k==='boardBg'||k==='boardFg'||PIECE_KEYS.includes(k)||k==='ghost'));
    }
    function createDefaultTheme() {
        return clone(PRESET_THEMES['Classic']);
    }

    // --- Theme Core API ---
    const Theme = {
        presetThemes() { return clone(PRESET_THEMES); },
        currentTheme() { return themePreview ? themePreview : (currentTheme ? currentTheme : createDefaultTheme()); },
        isPreviewing() { return !!themePreview; },

        // Apply or Preview
        applyTheme(newTheme) {
            currentTheme = clone(newTheme);
            themePreview = null;
            this.saveCustomThemeToStorage();
            if (themeUpdatedCallback) themeUpdatedCallback();
        },
        previewTheme(tempTheme) {
            themePreview = clone(tempTheme);
            if (themeUpdatedCallback) themeUpdatedCallback();
        },
        clearPreview() {
            themePreview = null;
            if (themeUpdatedCallback) themeUpdatedCallback();
        },
        // Reset
        resetToDefault() {
            currentTheme = createDefaultTheme();
            themePreview = null;
            this.saveCustomThemeToStorage();
            if (themeUpdatedCallback) themeUpdatedCallback();
        },
        // Storage
        saveCustomThemeToStorage() {
            try {
                window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(themeToExportObj(currentTheme)));
            } catch(e) {}
        },
        loadCustomThemeFromStorage() {
            try {
                const str = window.localStorage.getItem(THEME_STORAGE_KEY);
                if (str) {
                    const theme = JSON.parse(str);
                    if (colorsValid(theme)) {
                        currentTheme = theme;
                    }
                }
            } catch(e) {}
        },
        // Import/Export (JSON or short code)
        exportThemeJSON() {
            return JSON.stringify(themeToExportObj(this.currentTheme()), null, 2);
        },
        importThemeFromJSON(json) {
            try {
                const theme = typeof json === 'string' ? JSON.parse(json) : json;
                if (!colorsValid(theme)) throw new Error('Invalid color theme');
                this.applyTheme(theme);
                return true;
            } catch(e) { return false; }
        },
        exportThemeCode() {
            // Shorter: encode as base64 after minify json
            let obj = themeToExportObj(this.currentTheme());
            let min = JSON.stringify(obj);
            let code = THEME_CODE_PREFIX + btoa(unescape(encodeURIComponent(min)));
            return code;
        },
        importThemeFromCode(code) {
            if (code.startsWith(THEME_CODE_PREFIX)) {
                try {
                    let min = decodeURIComponent(escape(atob(code.slice(THEME_CODE_PREFIX.length))));
                    let obj = JSON.parse(min);
                    if (!colorsValid(obj)) throw new Error('Invalid');
                    this.applyTheme(obj);
                    return true;
                } catch(e) { return false; }
            }
            return false;
        },
        // API event binding
        onThemeUpdated(cb) { themeUpdatedCallback = cb; },
    };

    // --- UI and DOM (vanilla, no framework, invoked from main.js)
    if (typeof window !== 'undefined') {
        window.addEventListener('DOMContentLoaded', () => {
            Theme.loadCustomThemeFromStorage();
            initializeThemeUi();
        });
    }

    // --- UI Implementation ---
    function initializeThemeUi() {
        // Add DOM elements for theme controls
        let container = document.createElement('div');
        container.className = 'theme-panel';
        container.innerHTML = themePanelHtml();

        // Insert after .game-wrapper
        let gameWrapper = document.querySelector('.game-wrapper');
        if (gameWrapper && !document.getElementById('theme-panel')) {
            container.id = 'theme-panel';
            gameWrapper.parentNode.insertBefore(container, gameWrapper.nextSibling);
        }
        populateThemeGallery();
        bindThemeUiEvents();
        // Inform renderer/main of redraw on theme update
        Theme.onThemeUpdated(() => {
            if (window.renderer && typeof window.renderer.drawAll === 'function') {
                window.renderer.drawAll();
            }
            updateThemeUiVisuals();
        });
        updateThemeUiVisuals();
    }
    // --- Theme UI Panel HTML ---
    function themePanelHtml() {
        return `
        <h2>Color Theme</h2>
        <div class="theme-gallery" id="theme-gallery"></div>
        <button id="custom-theme-btn">Customize...</button>
        <div id="custom-theme-modal" class="theme-modal" style="display:none"></div>
        <div class="theme-actions">
            <button id="export-theme-btn">Export Theme (JSON)</button>
            <button id="import-theme-btn">Import Theme</button>
            <button id="export-code-btn">Share Theme Code</button>
            <button id="import-code-btn">Load Theme Code</button>
            <button id="reset-theme-btn">Reset to Default</button>
        </div>
        <div id="theme-msgbox" style="margin-top:8px;color:#ffd700;min-height:24px"></div>
        `;
    }
    // --- Populate Theme Gallery ---
    function populateThemeGallery() {
        let gallery = document.getElementById('theme-gallery');
        gallery.innerHTML = '';
        let themes = Theme.presetThemes();
        for (let preset in themes) {
            let t = themes[preset];
            let el = document.createElement('div');
            el.className = 'theme-thumb';
            el.innerHTML = `<div class="theme-preview-board" style="background:${t.boardBg};border:2px solid ${t.boardFg}">`+
                PIECE_KEYS.map(k => `<span style="background:${t[k]}"></span>`).join('') +
            `</div><div class="theme-name">${t.name}</div>`;
            el.title = 'Preview this theme';
            el.addEventListener('mouseover',()=>{Theme.previewTheme(t);});
            el.addEventListener('mouseout',()=>{Theme.clearPreview();});
            el.addEventListener('click',()=>{Theme.applyTheme(t); showThemeMsg('Theme applied: '+t.name,'#ffd700');});
            gallery.appendChild(el);
        }
        addLivePreviewBoard();
    }
    // --- Live Board Theme Preview ---
    function addLivePreviewBoard() {
        let gallery = document.getElementById('theme-gallery');
        let el = document.createElement('div');
        el.className = 'theme-live-preview';
        el.innerHTML = `<div class="theme-preview-board" id="theme-live-preview-board"></div><div style="font-size:0.9em">Live Preview</div>`;
        gallery.appendChild(el);
        renderLivePreviewBoard();
    }
    function renderLivePreviewBoard() {
        let board = document.getElementById('theme-live-preview-board');
        if (!board) return;
        let theme = Theme.currentTheme();
        board.style.background = theme.boardBg;
        board.style.border = '2px solid '+theme.boardFg;
        board.innerHTML = PIECE_KEYS.map(k => `<span style="background:${theme[k]}"></span>`).join('');
    }
    // --- Theme Customizer Modal ---
    function showCustomThemeModal() {
        let theme = Theme.currentTheme();
        let modal = document.getElementById('custom-theme-modal');
        let closeModal = () => { modal.style.display = 'none'; };
        let colors = PIECE_KEYS.map(k =>
            `<div class="picker-row">
                <label>${k}:</label>
                <input type="color" value="${theme[k]}" id="color-picker-${k}">
            </div>`).join('');
        modal.innerHTML = `
            <div class="theme-modal-content">
                <span class="theme-modal-close" id="close-custom-theme">&times;</span>
                <h3>Customize Theme Colors</h3>
                <form id="custom-theme-form">
                    ${colors}
                    <div class="picker-row"><label>Background:</label><input type="color" value="${theme.boardBg}" id="color-picker-bg"></div>
                    <div class="picker-row"><label>Border:</label><input type="color" value="${theme.boardFg}" id="color-picker-fg"></div>
                    <div class="picker-row"><label>Ghost:</label><input type="color" value="${theme.ghost||'#cccccc'}" id="color-picker-ghost"></div>
                    <div style="margin-top:16px"><button type="submit" id="save-custom-theme-btn">Save Theme</button> <button type="button" id="cancel-custom-theme-btn">Cancel</button></div>
                </form>
                <div id="custom-theme-preview"><h4>Preview</h4><div class="theme-preview-board" id="custom-theme-preview-board"></div></div>
            </div>
        `;
        modal.style.display = 'block';
        // Bind events
        let form = document.getElementById('custom-theme-form');
        let colorInputs = form.querySelectorAll('input[type=color]');
        let previewBoard = document.getElementById('custom-theme-preview-board');
        previewBoard.innerHTML = PIECE_KEYS.map(k=>`<span></span>`).join('');
        function updatePreview() {
            let temp = Object.assign({},themeToExportObj(theme));
            PIECE_KEYS.forEach(k=>{temp[k]=form.querySelector('#color-picker-'+k).value;});
            temp.boardBg = form.querySelector('#color-picker-bg').value;
            temp.boardFg = form.querySelector('#color-picker-fg').value;
            temp.ghost = form.querySelector('#color-picker-ghost').value;
            previewBoard.style.background=temp.boardBg;
            previewBoard.style.border='2px solid '+temp.boardFg;
            Array.from(previewBoard.children).forEach((s,i) => {
                s.style.background = temp[PIECE_KEYS[i]];
            });
            Theme.previewTheme(temp);
        }
        colorInputs.forEach(inp => inp.addEventListener('input', updatePreview));
        updatePreview();
        form.onsubmit = function(e) {
            e.preventDefault();
            let temp = Object.assign({},themeToExportObj(theme));
            PIECE_KEYS.forEach(k=>{temp[k]=form.querySelector('#color-picker-'+k).value;});
            temp.boardBg = form.querySelector('#color-picker-bg').value;
            temp.boardFg = form.querySelector('#color-picker-fg').value;
            temp.ghost = form.querySelector('#color-picker-ghost').value;
            if (!colorsValid(temp)) {
                showThemeMsg('Please pick all colors!','#fa6');
                return;
            }
            Theme.applyTheme(temp);
            closeModal();
            showThemeMsg('Custom theme applied','#ffd700');
        };
        form.querySelector('#cancel-custom-theme-btn').onclick = function() {
            Theme.clearPreview();
            closeModal();
        };
        document.getElementById('close-custom-theme').onclick = function() {
            Theme.clearPreview();
            closeModal();
        };
        // ESC closes
        modal.onkeydown = function(e){ if(e.key==='Escape'){Theme.clearPreview();closeModal();} };
    }
    // --- Import/Export Modal ---
    function showExportJsonModal() {
        let themeStr = Theme.exportThemeJSON();
        window.prompt('Copy this theme JSON:', themeStr);
    }
    function showImportJsonModal() {
        let val = window.prompt('Paste theme JSON:');
        if (val) {
            if (Theme.importThemeFromJSON(val)) {
                showThemeMsg('Theme imported!','#ffd700');
            } else {
                showThemeMsg('Invalid theme JSON','#fa6');
            }
        }
    }
    function showExportCodeModal() {
        let code = Theme.exportThemeCode();
        window.prompt('Copy this theme code for sharing:', code);
    }
    function showImportCodeModal() {
        let code = window.prompt('Paste theme code:');
        if (Theme.importThemeFromCode(code||'')) {
            showThemeMsg('Theme code loaded!','#ffd700');
        } else {
            showThemeMsg('Invalid theme code','#fa6');
        }
    }
    // --- Reset ---
    function handleResetTheme() {
        Theme.resetToDefault();
        showThemeMsg('Theme reset to default','#ffd700');
    }
    // --- Show message ---
    function showThemeMsg(msg,color) {
        let b = document.getElementById('theme-msgbox');
        b.textContent = msg;
        b.style.color = color||'#ffd700';
        setTimeout(()=>{b.textContent='';},2800);
    }
    // --- Bind All Theme Panel Events ---
    function bindThemeUiEvents() {
        let cbtn = document.getElementById('custom-theme-btn');
        let exportBtn = document.getElementById('export-theme-btn');
        let importBtn = document.getElementById('import-theme-btn');
        let exportCodeBtn = document.getElementById('export-code-btn');
        let importCodeBtn = document.getElementById('import-code-btn');
        let resetBtn = document.getElementById('reset-theme-btn');
        cbtn.onclick = showCustomThemeModal;
        exportBtn.onclick = showExportJsonModal;
        importBtn.onclick = showImportJsonModal;
        exportCodeBtn.onclick = showExportCodeModal;
        importCodeBtn.onclick = showImportCodeModal;
        resetBtn.onclick = handleResetTheme;
    }
    function updateThemeUiVisuals() {
        renderLivePreviewBoard();
    }

    // --- Styles for Theme Panel ---
    if (typeof window !== 'undefined') {
        const style = document.createElement('style');
        style.innerHTML = `
        .theme-panel { background: rgba(0,0,0,0.18); border-radius:8px; margin:32px auto 16px auto; padding:18px 10px; max-width:600px; text-align:center; box-shadow:0 4px 16px rgba(0,0,0,0.08); }
        .theme-gallery { display:flex; flex-wrap:wrap; gap:16px; justify-content:center; margin-bottom:19px; }
        .theme-thumb { background:#222; border-radius:8px; padding:8px 12px; margin:4px; box-shadow:0 3px 14px rgba(0,0,0,0.09); cursor:pointer; text-align:center; user-select:none; transition:transform .07s; }
        .theme-thumb:hover { transform:scale(1.06); box-shadow:0 6px 18px rgba(0,0,0,0.16); }
        .theme-preview-board { display:flex; gap:4px; background:#222; border:2px solid #fff; border-radius:4px; padding:5px 2px; margin:4px auto 6px auto; min-width:80px; min-height:24px; width:fit-content; }
        .theme-preview-board span { display:inline-block; width:18px; height:18px; border-radius:4px; margin:0 1px; box-shadow:0 0 5px #2222; }
        .theme-name { font-size:0.93em; color:#ffd700; text-shadow: 0 1px 2px #111; }
        .theme-live-preview { margin-left:18px; }
        .theme-modal { position:fixed; left:0; top:0; width:100vw; height:100vh; background:rgba(50,50,50,0.12); z-index:9999; display:flex; justify-content:center; align-items: center; }
        .theme-modal-content { background:#181b52; color:#fff; border-radius:10px; padding:30px 20px 23px 20px; min-width:300px; text-align:center; box-shadow:0 8px 46px rgba(0,0,0,0.38); position:relative; }
        .theme-modal-close { position:absolute; right:16px; top:12px; font-size:2em; font-weight:bold; color:#fff; cursor:pointer; }
        .picker-row { margin:10px auto; display:flex; align-items:center; justify-content: center; gap:10px; }
        .picker-row label { width:67px; font-weight:bold; font-size:1em; }
        .theme-actions { margin:14px 0 0 0; display:flex; flex-wrap:wrap; gap:10px; justify-content: center; }
        .theme-actions button { font-size:0.98em; padding:8px 16px; background:linear-gradient(92deg,#333,#666 85%,#1a7aee); color:#fff; border:none; border-radius:4px; cursor:pointer; margin:0 2px; }
        #custom-theme-preview-board span { display:inline-block; width:17px; height:17px; border-radius:3px; margin:0 2px; }
        #custom-theme-preview-board { background:#222; border:2px solid #fff; border-radius:4px; padding:5px 2px 4px 2px; min-width:74px; margin:4px auto; }
        #custom-theme-preview h4 { margin: 14px 0 0 0; font-size:1em; color:#ffd700; }
        `;
        document.head.appendChild(style);
    }
    // --- Expose API ---
    return Theme;
}));
