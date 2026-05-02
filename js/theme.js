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
    // --- Default & Preset Themes ---
    const PIECE_KEYS = ["I", "O", "T", "S", "Z", "J", "L"];
    const DEFAULT_THEME = {
        name: "Classic",
        pieceColors: {
            I: "#00fff7",
            O: "#ffe800",
            T: "#9A27E6",
            S: "#00d06d",
            Z: "#ff3542",
            J: "#205cff",
            L: "#ff9800"
        },
        boardBg: "#161616",
        boardFg: "#eee"
    };
    const PRESET_THEMES = [
        {
            name: "Classic",
            pieceColors: DEFAULT_THEME.pieceColors,
            boardBg: "#161616",
            boardFg: "#eee"
        },
        {
            name: "Neon",
            pieceColors: {
                I: "#00fff7",
                O: "#fff900",
                T: "#e100ff",
                S: "#39ff14",
                Z: "#ff1361",
                J: "#00e4ff",
                L: "#ff8500"
            },
            boardBg: "#05112b",
            boardFg: "#6cf"
        },
        {
            name: "Pastel",
            pieceColors: {
                I: "#a3e7ed",
                O: "#ffe6aa",
                T: "#daa7e2",
                S: "#b6e5b7",
                Z: "#fdafb1",
                J: "#a3c8e7",
                L: "#ffc6a0"
            },
            boardBg: "#f7f7f7",
            boardFg: "#bbb"
        },
        {
            name: "Retro",
            pieceColors: {
                I: "#27e2ff",
                O: "#ffe37d",
                T: "#d268d3",
                S: "#4bd86e",
                Z: "#f23d2b",
                J: "#4957ff",
                L: "#ff9800"
            },
            boardBg: "#144136",
            boardFg: "#b2a24c"
        },
        {
            name: "Monochrome",
            pieceColors: {
                I: "#bbb",
                O: "#ccc",
                T: "#ddd",
                S: "#eee",
                Z: "#888",
                J: "#aaa",
                L: "#666"
            },
            boardBg: "#232323",
            boardFg: "#fff"
        }
    ];
    function clone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }
    // --- Theme Storage Management ---
    const LOCALSTORAGE_KEY = 'tetris-theme-custom';
    function saveCustomTheme(theme) {
        if (typeof localStorage !== "undefined") {
            localStorage.setItem(LOCALSTORAGE_KEY, JSON.stringify(theme));
        }
    }
    function loadCustomTheme() {
        if (typeof localStorage !== "undefined" && localStorage.getItem(LOCALSTORAGE_KEY)) {
            try { return JSON.parse(localStorage.getItem(LOCALSTORAGE_KEY)); } catch(e) {}
        }
        return null;
    }
    function resetCustomTheme() {
        if (typeof localStorage !== "undefined") {
            localStorage.removeItem(LOCALSTORAGE_KEY);
        }
    }
    // --- Theme State & API ---
    let _currentIndex = 0; // index in allThemes. -1 = custom
    let _customTheme = loadCustomTheme();

    // Get all built-in + custom theme if available
    function allThemes() {
        let arr = clone(PRESET_THEMES);
        if (_customTheme) {
            // Always show custom theme as last theme
            let customCopy = clone(_customTheme);
            if (!customCopy.name) customCopy.name = "Custom";
            arr.push(customCopy);
        }
        return arr;
    }
    // For compatibility, PRESET_THEMES should be global (array)
    if (typeof window !== "undefined") {
        window.PRESET_THEMES = PRESET_THEMES;
    } else if (typeof global !== 'undefined') {
        global.PRESET_THEMES = PRESET_THEMES;
    }

    // Get current theme (preset or custom or fallback)
    function currentTheme() {
        // If _currentIndex is a preset theme
        if (_currentIndex >= 0 && _currentIndex < PRESET_THEMES.length) {
            return PRESET_THEMES[_currentIndex];
        } else if (_currentIndex === PRESET_THEMES.length && _customTheme) {
            // If custom theme is selected (placed last)
            let customCopy = clone(_customTheme);
            if (!customCopy.name) customCopy.name = "Custom";
            return customCopy;
        }
        // Fallback
        return DEFAULT_THEME;
    }

    // Set current theme index (0-based; last=custom)
    function setThemeIndex(idx) {
        let themes = allThemes();
        if (typeof idx !== "number" || idx < 0 || idx >= themes.length) {
            // out of bounds, fallback to default
            _currentIndex = 0;
        } else {
            _currentIndex = idx;
        }
        // Fire event
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === "function" && typeof CustomEvent !== "undefined") {
            window.dispatchEvent(new CustomEvent("themeChanged", {detail: currentTheme()}));
        }
        updateLivePreview();
    }
    // Set a new custom theme (and set as current)
    function setCustomTheme(themeObj) {
        _customTheme = clone(themeObj);
        saveCustomTheme(_customTheme);
        _currentIndex = PRESET_THEMES.length;
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === "function" && typeof CustomEvent !== "undefined") {
            window.dispatchEvent(new CustomEvent("themeChanged", {detail: currentTheme()}));
        }
        updateLivePreview();
    }
    function getCustomTheme() {
        return _customTheme ? clone(_customTheme) : null;
    }
    // Reset everything to default
    function resetThemeToDefault() {
        resetCustomTheme();
        _customTheme = null;
        _currentIndex = 0;
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === "function" && typeof CustomEvent !== "undefined") {
            window.dispatchEvent(new CustomEvent("themeChanged", {detail: currentTheme()}));
        }
        updateLivePreview();
    }
    // Only the built-in presets, for UI
    function presetThemes() {
        return clone(PRESET_THEMES);
    }
    // --- Export/Import ---
    function exportCustomThemeJson() {
        let theme = getCustomTheme();
        if (!theme) return "";
        return JSON.stringify(theme, null, 2);
    }
    function importCustomThemeFromJson(json) {
        try {
            let obj = JSON.parse(json);
            if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
            if (!obj.pieceColors || typeof obj.pieceColors !== 'object') return false;
            for (let key of PIECE_KEYS) {
                if (!obj.pieceColors.hasOwnProperty(key)) return false;
            }
            setCustomTheme(obj);
            return true;
        } catch(e) { return false; }
    }
    // --- DOM UI Components ---
    // 1. Theme gallery
    // 2. Color picker modal
    // 3. Preview board
    // ... [unchanged code from here forward, all remains as before]
    function renderThemePanel() {
        if (typeof document === 'undefined') return;
        let panel = document.getElementById('theme-panel');
        if (panel) panel.remove();
        panel = document.createElement('div');
        panel.id = 'theme-panel';
        panel.className = 'theme-panel';
        // Tabs for Preset, Custom, JSON import/export
        panel.innerHTML = `
            <h2>Themes</h2>
            <div class='theme-gallery' id='theme-gallery'></div>
            <button id="open-customize-btn">Customize</button>
            <button id="theme-reset-btn">Reset To Default</button>
            <button id="theme-export-btn">Export Theme JSON</button>
            <button id="theme-import-btn">Import Theme JSON</button>
            <button id="theme-share-btn">Share Theme Code</button>
            <div id='customize-panel' style='display:none'></div>
            <div id='theme-import-export-modal' class='modal' style='display:none'></div>
            <div id="theme-preview-wrapper"><h3>Live Preview</h3><canvas id="theme-preview-canvas" width="180" height="360"></canvas></div>
        `;
        // Insert after .info-panel or at bottom
        let gc = document.querySelector('.info-panel');
        if (gc && gc.parentNode) {
            gc.parentNode.insertBefore(panel, gc.nextSibling);
        } else {
            document.body.appendChild(panel);
        }
        drawThemeGallery();
        setupThemeHandlers(panel);
        updateLivePreview();
    }
    function drawThemeGallery() {
        if (typeof document === 'undefined') return;
        let wrap = document.getElementById('theme-gallery');
        if (!wrap) return;
        wrap.innerHTML = '';
        let all = allThemes();
        for (let i = 0; i < all.length; ++i) {
            let t = all[i];
            let btn = document.createElement('button');
            btn.className = 'theme-thumb-btn';
            if (_currentIndex === i) btn.classList.add('active');
            btn.title = t.name;
            let blocks = PIECE_KEYS.map(key => `<span class=\"theme-block\" style=\"background:${t.pieceColors[key]}\"></span>`).join('');
            btn.innerHTML = `<div class=\"theme-thumb-title\">${t.name}</div><div class=\"theme-thumb-blocks\">${blocks}</div>`;
            btn.onclick = function() { setThemeIndex(i); updateLivePreview(); drawThemeGallery(); }
            wrap.appendChild(btn);
        }
    }
    function setupThemeHandlers(panel) {
        if (typeof document === 'undefined') return;
        let customizeBtn = panel.querySelector('#open-customize-btn');
        let customizePanel = panel.querySelector('#customize-panel');
        customizeBtn.onclick = () => {
            renderCustomizePanel(customizePanel);
            customizePanel.style.display = customizePanel.style.display==='none'? 'block' : 'none';
        };
        panel.querySelector('#theme-reset-btn').onclick = () => { resetThemeToDefault(); drawThemeGallery(); customizePanel.style.display = 'none'; };
        panel.querySelector('#theme-export-btn').onclick = () => {
            let modal = panel.querySelector('#theme-import-export-modal');
            modal.innerHTML = `<div class='modal-content'><textarea id='export-textarea' style='width:100%;height:120px'>${exportCustomThemeJson()}</textarea><button id='copy-export-btn'>Copy</button><button class='modal-close'>Close</button></div>`;
            modal.style.display = 'block';
            modal.querySelector('.modal-close').onclick = () => modal.style.display = 'none';
            modal.querySelector('#copy-export-btn').onclick = () => {
                let txt = modal.querySelector('#export-textarea');
                txt.select(); document.execCommand('copy');
            };
        };
        panel.querySelector('#theme-import-btn').onclick = () => {
            let modal = panel.querySelector('#theme-import-export-modal');
            modal.innerHTML = `<div class='modal-content'><textarea id='import-textarea' style='width:100%;height:120px' placeholder="Paste theme JSON here"></textarea><span id='import-note' style='color:#c00;font-size:0.95em;'></span><button id='do-import-btn'>Import</button><button class='modal-close'>Close</button></div>`;
            modal.style.display = 'block';
            let note = modal.querySelector('#import-note');
            modal.querySelector('.modal-close').onclick = () => modal.style.display = 'none';
            modal.querySelector('#do-import-btn').onclick = () => {
                let val = modal.querySelector('#import-textarea').value;
                if (importCustomThemeFromJson(val)) {
                    note.innerHTML = "Imported!";
                    drawThemeGallery();
                    updateLivePreview();
                    setTimeout(()=>modal.style.display='none',800);
                } else note.innerHTML = "Invalid theme JSON!";
            };
        };
        panel.querySelector('#theme-share-btn').onclick = () => {
            let theme = getCustomTheme();
            let code = btoa(unescape(encodeURIComponent(JSON.stringify(theme))));
            let shareStr = code;
            let modal = panel.querySelector('#theme-import-export-modal');
            modal.innerHTML = `<div class='modal-content'><input id='theme-share-code' style='width:100%' value="${shareStr}" readonly><button id='copy-share-code'>Copy</button><button class='modal-close'>Close</button>
            <p style='font-size:0.92em;color:#aaa;margin:4px 0 0'>Share this code so others can import your theme using the code.</p>
            <button id='paste-share-code'>Import Code...</button>
            <div id='import-code-panel' style='display:none'><input id='import-code-in' style='width:96%' placeholder='Paste theme code here'><span style='color:#b12'></span><button id='import-code-btn'>Import</button></div>
            </div>`;
            modal.style.display = 'block';
            modal.querySelector('.modal-close').onclick = () => modal.style.display = 'none';
            modal.querySelector('#copy-share-code').onclick = () => {
                let inp = modal.querySelector('#theme-share-code');
                inp.select(); document.execCommand('copy');
            };
            let impPanel = modal.querySelector('#import-code-panel');
            modal.querySelector('#paste-share-code').onclick = () => impPanel.style.display='block';
            modal.querySelector('#import-code-btn').onclick = () => {
                let code = modal.querySelector('#import-code-in').value.trim();
                try {
                    let str = decodeURIComponent(escape(atob(code)));
                    if (importCustomThemeFromJson(str)) {
                        impPanel.querySelector('span').innerHTML="Imported!";
                        drawThemeGallery();
                        updateLivePreview();
                        setTimeout(()=>modal.style.display='none',800);
                    } else throw 'Invalid code';
                } catch(e) {
                    impPanel.querySelector('span').innerHTML = "Invalid code!";
                }
            };
        };
    }
    function renderCustomizePanel(panel) {
        let theme = getCustomTheme() || clone(DEFAULT_THEME);
        panel.innerHTML = `
            <h4>Customize Colors</h4>
            <div><label>Name: <input id="custom-theme-name-in" value="${theme.name || 'Custom'}"></label></div>
            <div class="piece-picker-row">${PIECE_KEYS.map(key=>
                `<div class='piece-picker-group'><label>${key}<input type="color" value="${theme.pieceColors[key]}" data-piecekey="${key}" class="piece-color-in"></label></div>`).join('')}
            </div>
            <div><label>Board Background: <input type="color" value="${theme.boardBg}" id="theme-boardBg-in"></label></div>
            <div><label>Board Border/FG: <input type="color" value="${theme.boardFg}" id="theme-boardFg-in"></label></div>
            <button id='save-custom-theme-btn'>Save Custom Theme</button>
            <span id='theme-save-note'></span>
        `;
        panel.querySelectorAll('.piece-color-in').forEach(inp => {
            inp.oninput = (e) => {
                theme.pieceColors[inp.getAttribute('data-piecekey')] = inp.value;
                updateCustomizePreview(theme);
            };
        });
        panel.querySelector('#custom-theme-name-in').oninput = (e) => { theme.name = e.target.value; updateCustomizePreview(theme); }
        panel.querySelector('#theme-boardBg-in').oninput = (e) => { theme.boardBg = e.target.value; updateCustomizePreview(theme); };
        panel.querySelector('#theme-boardFg-in').oninput = (e) => { theme.boardFg = e.target.value; updateCustomizePreview(theme); };
        panel.querySelector('#save-custom-theme-btn').onclick = () => {
            setCustomTheme(theme);
            panel.querySelector('#theme-save-note').innerHTML = "Saved!";
            setTimeout(()=>panel.querySelector('#theme-save-note').innerHTML='',900);
            drawThemeGallery(); updateLivePreview();
        }
        updateCustomizePreview(theme);
    }
    // -- Live Preview Rendering --
    function updateCustomizePreview(theme) {
        updateLivePreview(theme);
    }
    function updateLivePreview(themeObj) {
        if (typeof document === 'undefined') return;
        let theme = themeObj || currentTheme();
        let canvas = document.getElementById('theme-preview-canvas');
        if (!canvas) return;
        let ctx = canvas.getContext('2d');
        ctx.save();
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.fillStyle = theme.boardBg;
        ctx.fillRect(0,0,canvas.width,canvas.height);
        // Draw a cute sample board: some stacked blocks + falling piece
        let cols = 10, rows = 20, block = 18;
        let grid = [
            [0,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0],
        ]; // fill 3 top
        let stack = [
            [0,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0],
            [0,0,0,0,0,0,0,0,0,0],
            ["I","I","I",0,0,0,0,0,0,0],
            [0,0,"O","O",0,0,0,0,0,0],
            [0,0,"O","O",0,0,0,"S","S"],
            [0,0,0,0,0,0,0,"S","S"],
            [0,0,0,0,"L","L",0,0,0,0],
            [0,0,0,"T","T","T",0,0,0,0],
        ];
        let merged = grid.concat(stack);
        // draw blocks
        for (let row = 0; row < merged.length; ++row) {
            for (let col = 0; col < cols; ++col) {
                let v = merged[row][col];
                if (v) {
                    ctx.save();
                    ctx.fillStyle = theme.pieceColors[v] || '#fff';
                    ctx.strokeStyle = theme.boardFg || '#222';
                    ctx.globalAlpha = 1;
                    ctx.fillRect(col*block, row*block, block-1, block-1);
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(col*block, row*block, block-1, block-1);
                    ctx.restore();
                }
            }
        }
        // draw border
        ctx.strokeStyle = theme.boardFg || '#222';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(0,0,block*cols,block*rows*0.55);
        ctx.restore();
    }
    // --- on page load: auto-render the panel ---
    if (typeof window !== 'undefined') {
        if (typeof window.addEventListener === 'function') {
            window.addEventListener('DOMContentLoaded', renderThemePanel);
        }
        // Allow direct access for code compatibility
        window.TetrisTheme = {
            currentTheme: currentTheme,
            setThemeIndex: setThemeIndex,
            presetThemes: presetThemes,
            setCustomTheme: setCustomTheme,
            getCustomTheme: getCustomTheme,
            resetThemeToDefault: resetThemeToDefault,
            exportCustomThemeJson: exportCustomThemeJson,
            importCustomThemeFromJson: importCustomThemeFromJson,
            allThemes: allThemes,
            PIECE_KEYS: PIECE_KEYS
        };
        // Also expose PRESET_THEMES for tests
        window.PRESET_THEMES = PRESET_THEMES;
    }
    return {
        currentTheme: currentTheme,
        setThemeIndex: setThemeIndex,
        presetThemes: presetThemes,
        setCustomTheme: setCustomTheme,
        getCustomTheme: getCustomTheme,
        resetThemeToDefault: resetThemeToDefault,
        exportCustomThemeJson: exportCustomThemeJson,
        importCustomThemeFromJson: importCustomThemeFromJson,
        allThemes: allThemes,
        PIECE_KEYS: PIECE_KEYS,
        PRESET_THEMES: PRESET_THEMES
    };
}));
