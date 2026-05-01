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
    // --- Set up minimal localStorage/atob/btoa shims for Node.js/non-browser environments ---
    var isNode = typeof window === 'undefined' && typeof global !== 'undefined';
    var _localStorage = null;
    if (typeof localStorage === 'undefined') {
        // shim for Node.js
        _localStorage = (function() {
            var store = {};
            return {
                getItem: function(key) {
                    return store.hasOwnProperty(key) ? store[key] : null;
                },
                setItem: function(key, value) {
                    store[key] = value;
                }
            };
        })();
    } else {
        _localStorage = localStorage;
    }
    // atob/btoa shims for Node.js
    function _btoa(str) {
        if (typeof btoa === 'function') return btoa(str);
        return Buffer.from(str, 'utf-8').toString('base64');
    }
    function _atob(str) {
        if (typeof atob === 'function') return atob(str);
        return Buffer.from(str, 'base64').toString('utf-8');
    }
    function _escape(str) {
        if (typeof escape === 'function') return escape(str);
        return encodeURIComponent(str).replace(/'/g,"%27").replace(/\(/g,"%28").replace(/\)/g,"%29");
    }
    function _unescape(str) {
        if (typeof unescape === 'function') return unescape(str);
        return decodeURIComponent(str);
    }
    // Default preset themes (keys must match test expectations exactly, order Classic first)
    const presetThemes = {
        "Classic": {
            name: "Classic",
            colors: {
                I: "#29d7ff",
                J: "#0e2fd6",
                L: "#ff6a00",
                O: "#ffec29",
                S: "#36e764",
                T: "#a23eff",
                Z: "#ff2950"
            },
            boardBg: "#000",
            boardFg: "#fff"
        },
        "Neon": {
            name: "Neon",
            colors: {
                I: "#00fff0",
                J: "#0066ff",
                L: "#ff9000",
                O: "#ffff00",
                S: "#00ff77",
                T: "#ff00fa",
                Z: "#ff006c"
            },
            boardBg: "#1a1a1a",
            boardFg: "#00ffe0"
        },
        "Pastel": {
            name: "Pastel",
            colors: {
                I: "#81ecec",
                J: "#aab7ff",
                L: "#ffd6a5",
                O: "#ffeaa7",
                S: "#bffba0",
                T: "#d6a5ff",
                Z: "#ffb9b9"
            },
            boardBg: "#fffafc",
            boardFg: "#d1d8e0"
        },
        "Retro": {
            name: "Retro",
            colors: {
                I: "#1ed760",
                J: "#204fa2",
                L: "#ebbd0c",
                O: "#c6392b",
                S: "#e2e33f",
                T: "#8b5ae6",
                Z: "#ee5048"
            },
            boardBg: "#3d195b",
            boardFg: "#ec9b3b"
        },
        "Monochrome": {
            name: "Monochrome",
            colors: {
                I: "#ececec",
                J: "#bbbbbb",
                L: "#cecece",
                O: "#e0e0e0",
                S: "#a7a7a7",
                T: "#919191",
                Z: "#d3d3d3"
            },
            boardBg: "#222",
            boardFg: "#ccc"
        }
    };
    // Util: Save/load to localStorage
    function saveToStorage(key, value) {
        try { _localStorage.setItem(key, JSON.stringify(value)); } catch(e) {}
    }
    function loadFromStorage(key) {
        try {
            var item = _localStorage.getItem(key);
            return item ? JSON.parse(item) : null;
        } catch(e) { return null; }
    }
    function generateThemeCode(theme) {
        var json = JSON.stringify(theme);
        return _btoa(_unescape(encodeURIComponent(json)));
    }
    function parseThemeCode(code) {
        try {
            var json = decodeURIComponent(_escape(_atob(code)));
            return JSON.parse(json);
        } catch(e) { return null; }
    }
    // Theming logic
    let _currentTheme = null;
    let _customThemes = loadFromStorage('customThemes') || {};
    let _selectedPreset = 'Classic';
    let _previewTheme = null;
    function setTheme(theme, save=true) {
        _currentTheme = theme;
        if (typeof window !== 'undefined') window.TetrisTheme = TetrisTheme;
        if(save) saveToStorage('tetrisTheme', theme);
        broadcastThemeChange();
    }
    function getTheme() {
        if(_previewTheme) return _previewTheme;
        if(_currentTheme) return _currentTheme;
        let stored = loadFromStorage('tetrisTheme');
        // Check if preset theme name was saved
        if (stored && typeof stored === 'string' && presetThemes[stored]) {
            return presetThemes[stored];
        }
        if (stored) return stored;
        return presetThemes[_selectedPreset];
    }
    function resetTheme() {
        _selectedPreset = 'Classic';
        _currentTheme = presetThemes['Classic'];
        _previewTheme = null;
        saveToStorage('tetrisTheme', presetThemes['Classic']);
        broadcastThemeChange();
    }
    function setPreviewTheme(theme) {
        _previewTheme = theme;
        broadcastThemeChange();
    }
    function clearPreviewTheme() {
        _previewTheme = null;
        broadcastThemeChange();
    }
    function addCustomTheme(name, theme) {
        if (typeof theme === 'object' && theme) theme.name = name;
        _customThemes[name] = theme;
        saveToStorage('customThemes', _customThemes);
    }
    function getCustomThemes() {
        return _customThemes;
    }
    // Return plain object (not reference) for safety
    function getPresetThemes() {
        var copy = {};
        Object.keys(presetThemes).forEach(function(k) { copy[k] = presetThemes[k]; });
        return copy;
    }
    function getPresetThemeNames() {
        return Object.keys(presetThemes);
    }
    function importThemeFromJSON(json) {
        try {
            let obj = typeof json === 'string' ? JSON.parse(json) : json;
            if (!obj.colors || !obj.boardBg) return null;
            return obj;
        } catch(e) { return null; }
    }
    function exportThemeToJSON(theme) {
        return JSON.stringify(theme, null, 2);
    }
    function selectPreset(name) {
        if (presetThemes[name]) {
            _selectedPreset = name;
            setTheme(presetThemes[name]);
            saveToStorage('tetrisTheme', name); // Save preset name for restoring tests
        }
    }
    function broadcastThemeChange() {
        if(typeof window !== 'undefined') {
            let ev = (typeof CustomEvent === 'function') ? new CustomEvent('themeChanged') : document.createEvent('Event');
            if (!(ev instanceof CustomEvent)) {
                ev.initEvent('themeChanged', true, true); // Fallback for IE
            }
            window.dispatchEvent(ev);
        }
    }
    // UI Setup - Only runs in browser
    function renderThemeGallery(containerId) {
        if (typeof document === 'undefined') return;
        let container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = '';
        let presetNames = getPresetThemeNames();
        let customNames = Object.keys(_customThemes);
        let allThemes = presetNames.concat(customNames);
        allThemes.forEach(name => {
            let theme = presetThemes[name] || _customThemes[name];
            let themeDiv = document.createElement('div');
            themeDiv.className = 'theme-preview-box';
            themeDiv.title = name;
            let gridPreview = document.createElement('canvas');
            gridPreview.width = 80;
            gridPreview.height = 80;
            renderPreviewBoard(gridPreview, theme);
            let caption = document.createElement('div');
            caption.className = 'theme-preview-caption';
            caption.textContent = name;
            themeDiv.appendChild(gridPreview);
            themeDiv.appendChild(caption);
            themeDiv.onclick = function() {
                if (presetThemes[name]) {
                    selectPreset(name);
                } else {
                    setTheme(theme);
                }
            };
            container.appendChild(themeDiv);
        });
    }
    function renderPreviewBoard(canvas, theme) {
        if (!canvas || typeof canvas.getContext !== 'function') return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.fillStyle = theme.boardBg || '#000';
        ctx.fillRect(0,0,canvas.width,canvas.height);
        let blocks = ['I','J','L','O','S','T','Z'];
        let blockW = 10;
        let blockH = 10;
        blocks.forEach((b, idx) => {
            ctx.fillStyle = theme.colors[b];
            ctx.fillRect(8+idx*blockW, 35, blockW, blockH);
            ctx.strokeStyle = theme.boardFg || '#fff';
            ctx.strokeRect(8+idx*blockW, 35, blockW, blockH);
        });
    }
    function showColorPickerModal(currTheme, onSave) {
        if (typeof document === 'undefined') return;
        let modal = document.createElement('div');
        modal.className = 'theme-modal-bg';
        modal.innerHTML = `
            <div class='theme-modal'>
                <h2>Edit Theme Colors</h2>
                <form id='theme-edit-form'>
                    <label>Board Background <input type='color' name='boardBg' value='${currTheme.boardBg}'></label><br>
                    <label>Board Border <input type='color' name='boardFg' value='${currTheme.boardFg}'></label><br>
                    ${Object.keys(currTheme.colors).map(piece => `
                        <label>${piece} <input type='color' name='color_${piece}' value='${currTheme.colors[piece]}'></label><br>
                    `).join('')}
                </form>
                <div style='margin:10px 0'>
                    <button id='theme-preview-btn'>Preview</button>
                    <button id='theme-save-btn'>Save</button>
                    <button id='theme-cancel-btn'>Cancel</button>
                </div>
            </div>`;
        document.body.appendChild(modal);
        modal.querySelector('#theme-cancel-btn').onclick = function(){ document.body.removeChild(modal); clearPreviewTheme(); };
        modal.querySelector('#theme-save-btn').onclick = function(){
            let form = document.getElementById('theme-edit-form');
            let newTheme = {
                colors: {},
                boardBg: form.boardBg.value,
                boardFg: form.boardFg.value
            };
            Object.keys(currTheme.colors).forEach(piece => {
                newTheme.colors[piece] = form[`color_${piece}`].value;
            });
            let name = prompt('Theme name?', 'CustomTheme'+Math.floor(Math.random()*9999));
            if(name) { newTheme.name = name; addCustomTheme(name, newTheme); }
            setTheme(newTheme);
            renderThemeGallery('theme-gallery');
            document.body.removeChild(modal);
        };
        modal.querySelector('#theme-preview-btn').onclick = function(){
            let form = document.getElementById('theme-edit-form');
            let previewTheme = {
                colors: {},
                boardBg: form.boardBg.value,
                boardFg: form.boardFg.value
            };
            Object.keys(currTheme.colors).forEach(piece => {
                previewTheme.colors[piece] = form[`color_${piece}`].value;
            });
            setPreviewTheme(previewTheme);
        };
    }
    // Theme Control Panel UI
    function setupThemePanel() {
        if (typeof document === 'undefined') return;
        let panel = document.createElement('div');
        panel.className = 'theme-panel';
        panel.innerHTML = `
            <h2>Theme Customizer</h2>
            <div id='theme-gallery'></div>
            <div style='margin:10px 0;'>
                <button id='theme-edit-btn'>Custom Color Picker</button>
                <button id='theme-reset-btn'>Reset to Default</button>
                <button id='theme-export-btn'>Export Theme</button>
                <button id='theme-import-btn'>Import Theme</button>
                <button id='theme-share-btn'>Share Theme Code</button>
            </div>
            <div id='theme-preview-board'></div>
            <input id='theme-import-input' type='file' style='display:none;'>
        `;
        document.body.appendChild(panel);
        renderThemeGallery('theme-gallery');
        window.addEventListener('themeChanged', function(){
            renderThemePreviewBoard('theme-preview-board', getTheme());
        });
        panel.querySelector('#theme-edit-btn').onclick = function(){
            showColorPickerModal(getTheme(), setTheme);
        };
        panel.querySelector('#theme-reset-btn').onclick = function(){
            resetTheme();
            renderThemeGallery('theme-gallery');
        };
        panel.querySelector('#theme-export-btn').onclick = function(){
            let json = exportThemeToJSON(getTheme());
            let blob = new Blob([json], { type: 'application/json' });
            let url = URL.createObjectURL(blob);
            let a = document.createElement('a');
            a.href = url;
            a.download = 'tetris_theme.json';
            a.click();
            URL.revokeObjectURL(url);
        };
        panel.querySelector('#theme-import-btn').onclick = function(){
            let input = panel.querySelector('#theme-import-input');
            input.onchange = function(){
                let file = input.files[0];
                let reader = new FileReader();
                reader.onload = function(e){
                    let theme = importThemeFromJSON(e.target.result);
                    if(theme){
                        setTheme(theme);
                        renderThemeGallery('theme-gallery');
                        alert('Theme imported successfully!');
                    } else {
                        alert('Invalid theme file.');
                    }
                };
                reader.readAsText(file);
            };
            input.click();
        };
        panel.querySelector('#theme-share-btn').onclick = function(){
            let code = generateThemeCode(getTheme());
            prompt('Copy this theme code for sharing:', code);
        };
        renderThemePreviewBoard('theme-preview-board', getTheme());
    }
    function renderThemePreviewBoard(containerId, theme) {
        if (typeof document === 'undefined') return;
        let container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = '';
        let preview = document.createElement('canvas');
        preview.width = 200;
        preview.height = 60;
        renderPreviewBoard(preview, theme);
        container.appendChild(preview);
    }
    if (typeof window !== 'undefined') {
        window.TetrisTheme = TetrisTheme;
        window.addEventListener('DOMContentLoaded', function() {
            setupThemePanel();
        });
    }
    // Public API
    const TetrisTheme = {
        currentTheme: getTheme,
        setTheme,
        resetTheme,
        setPreviewTheme,
        clearPreviewTheme,
        getCustomThemes,
        getPresetThemes,
        getPresetThemeNames,
        renderThemeGallery,
        addCustomTheme,
        importThemeFromJSON,
        exportThemeToJSON,
        generateThemeCode,
        parseThemeCode,
        selectPreset,
        renderPreviewBoard,
        setupThemePanel
    };
    return TetrisTheme;
}));
