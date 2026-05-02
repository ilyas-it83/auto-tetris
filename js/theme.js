/* theme.js - Custom Color Theme System for Auto-Playing Tetris */

(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TetrisTheme = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function() {
    // Utility
    function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

    // Piece Names
    const PIECE_ORDER = ['I','O','T','S','Z','J','L'];

    // Preset Themes
    const THEMES = {
        'Classic': {
            name: 'Classic',
            pieceColors: {
                I: '#00ffff',
                O: '#ffff00',
                T: '#aa00ff',
                S: '#00ff00',
                Z: '#ff0033',
                J: '#0074d9',
                L: '#ff8200'
            },
            boardBg: '#000000',
            boardFg: '#ffffff',
        },
        'Neon': {
            name: 'Neon',
            pieceColors: {
                I: '#00fff7',
                O: '#e3ff00',
                T: '#ff00f7',
                S: '#39ff14',
                Z: '#ff266e',
                J: '#1e7fff',
                L: '#ff9500'
            },
            boardBg: '#12032c',
            boardFg: '#39ff14',
        },
        'Pastel': {
            name: 'Pastel',
            pieceColors: {
                I: '#81ecec',
                O: '#ffeaa7',
                T: '#a29bfe',
                S: '#55efc4',
                Z: '#fab1a0',
                J: '#74b9ff',
                L: '#fdcb6e'
            },
            boardBg: '#f1f2f6',
            boardFg: '#636e72',
        },
        'Retro': {
            name: 'Retro',
            pieceColors: {
                I: '#5de2ff',
                O: '#f8e16c',
                T: '#af19ff',
                S: '#6affb9',
                Z: '#ff6768',
                J: '#1773af',
                L: '#f98e3c'
            },
            boardBg: '#211f24',
            boardFg: '#fffd37',
        },
        'Monochrome': {
            name: 'Monochrome',
            pieceColors: {
                I: '#eeeeee',
                O: '#cccccc',
                T: '#bbbbbb',
                S: '#999999',
                Z: '#888888',
                J: '#666666',
                L: '#444444',
            },
            boardBg: '#232323',
            boardFg: '#a0a0a0',
        }
    };

    // Storage Key
    const STORAGE_KEY = 'tetris-theme';

    // Default Theme
    let activeTheme = deepClone(THEMES['Classic']);
    let customThemes = [];

    // --- Internal ---
    function saveThemeToStorage(theme) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
    }
    function loadThemeFromStorage() {
        let d = localStorage.getItem(STORAGE_KEY);
        if (d) {
            try {
                let t = JSON.parse(d);
                if (t && typeof t === 'object' && t.pieceColors) return t;
            } catch(e){}
        }
        return null;
    }

    function setTheme(theme) {
        activeTheme = deepClone(theme);
        saveThemeToStorage(activeTheme);
        renderThemePreviewBoard();
    }

    function resetToDefault() {
        setTheme(THEMES['Classic']);
    }

    function getThemeList() {
        // Return all presets and any custom themes
        let arr = Object.keys(THEMES).map(k=>THEMES[k]);
        return arr.concat(customThemes);
    }

    function importCustomTheme(json) {
        let theme;
        try { theme = JSON.parse(json); } catch (e) { return false; }
        if (!theme || !theme.name || !theme.pieceColors) return false;
        // Add or replace
        customThemes = customThemes.filter(t=>t.name !== theme.name);
        customThemes.push(theme);
        setTheme(theme);
        renderThemeUI();
        return true;
    }
    function exportCurrentTheme() {
        return JSON.stringify(activeTheme, null, 2);
    }

    // Public API
    let API = {
        getPresets: () => deepClone(THEMES),
        currentTheme: () => activeTheme,
        setTheme: setTheme,
        resetTheme: resetToDefault,
        importTheme: importCustomTheme,
        exportTheme: exportCurrentTheme,
        getAllThemes: getThemeList,
    };

    // --- UI ---
    function renderThemeUI() {
        // Insert UI into page
        let existing = document.getElementById('tetris-theme-panel');
        if (existing) existing.parentNode.removeChild(existing);
        let panel = document.createElement('div');
        panel.id = 'tetris-theme-panel';
        panel.className = 'theme-panel';
        panel.innerHTML = `<h2>🎨 Themes</h2>
            <div class='theme-gallery' id='theme-gallery'></div>
            <div style='margin-top:18px'>
                <button id='theme-customize-btn'>Custom Colors</button>
                <button id='theme-export-btn'>Export Theme</button>
                <button id='theme-import-btn'>Import Theme</button>
                <button id='theme-reset-btn'>Reset to Default</button>
            </div>
            <div id='theme-preview-container'>
                <h4>Live Preview</h4>
                <canvas id='theme-preview-canvas' width='150' height='300' style='background:#222;border-radius:5px;'></canvas>
            </div>
            <div id='theme-import-area' style='display:none;margin-top:14px;'>
                <textarea id='theme-import-input' rows='4' style='width:90%'></textarea><br>
                <button id='theme-import-submit'>Import</button>
                <button id='theme-import-cancel'>Cancel</button>
            </div>
            <div id='theme-customize-modal' class='theme-modal' tabindex='-1'></div>
        `;
        document.body.appendChild(panel);
        // Theme gallery rendering
        renderThemeGallery();
        // Preview
        renderThemePreviewBoard();
        // Attach listeners
        document.getElementById('theme-customize-btn').onclick = showCustomizeModal;
        document.getElementById('theme-export-btn').onclick = showExportTheme;
        document.getElementById('theme-import-btn').onclick = showImportThemeArea;
        document.getElementById('theme-reset-btn').onclick = function(){
            resetToDefault();
            renderThemeGallery();
            renderThemePreviewBoard();
        };
    }

    function renderThemeGallery() {
        let gallery = document.getElementById('theme-gallery');
        if (!gallery) return;
        let allThemes = getThemeList();
        let out = '';
        allThemes.forEach(function(theme,i){
            out += `<div class='theme-card${activeTheme.name===theme.name ? ' selected':''}' data-themeidx='${i}'>
                <div class='theme-card-name'>${theme.name}</div>
                <canvas data-themeidx='${i}' width='60' height='24' class='theme-preview-mini'></canvas>
                <button class='theme-apply-btn' data-themeidx='${i}'>Apply</button>
                <button class='theme-share-btn' data-themeidx='${i}'>Share</button>
            </div>`;
        });
        gallery.innerHTML = out;
        // Render mini-previews
        let miniCanvases = gallery.querySelectorAll('.theme-preview-mini');
        miniCanvases.forEach(function(canvas) {
            let theme = allThemes[parseInt(canvas.dataset.themeidx)];
            themePreviewMini(canvas, theme);
        });
        // Apply buttons
        gallery.querySelectorAll('.theme-apply-btn').forEach(function(btn){
            btn.onclick = function(){
                setTheme(allThemes[parseInt(btn.dataset.themeidx)]);
                // highlight
                renderThemeGallery();
                renderThemePreviewBoard();
            };
        });
        // Share feature
        gallery.querySelectorAll('.theme-share-btn').forEach(function(btn){
            btn.onclick = function(){
                let idx = parseInt(btn.dataset.themeidx);
                let theme = allThemes[idx];
                let code = JSON.stringify(theme);
                showShareModal(code, theme.name);
            };
        });
    }

    function themePreviewMini(canvas, theme) {
        let ctx = canvas.getContext('2d');
        ctx.clearRect(0,0,canvas.width,canvas.height);
        let w = canvas.width;
        let h = canvas.height;
        ctx.fillStyle = theme.boardBg || '#000';
        ctx.fillRect(0,0,w,h);
        let x=3; PIECE_ORDER.forEach((p,i)=>{
            ctx.fillStyle = theme.pieceColors[p]||'#fff';
            ctx.globalAlpha = 0.92;
            ctx.fillRect(x+7*i, 6, 6, 13);
        });
        ctx.globalAlpha=1.0;
        ctx.strokeStyle = theme.boardFg||'#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(1,1,w-2,h-2);
    }

    function renderThemePreviewBoard() {
        let canvas = document.getElementById('theme-preview-canvas');
        if (!canvas) return;
        let ctx = canvas.getContext('2d');
        ctx.save();
        ctx.fillStyle = activeTheme.boardBg||'#000';
        ctx.fillRect(0,0,canvas.width,canvas.height);
        // 2x7 matrix, show colored squares
        PIECE_ORDER.forEach(function(p,i){
            ctx.fillStyle = activeTheme.pieceColors[p]||'#fff';
            ctx.fillRect(18+(i%4)*28,16+Math.floor(i/4)*56,24,48);
        });
        // border
        ctx.strokeStyle = activeTheme.boardFg||'#fff';
        ctx.lineWidth=3;
        ctx.strokeRect(0,0,canvas.width,canvas.height);
        ctx.restore();
    }

    function showCustomizeModal() {
        let modal = document.getElementById('theme-customize-modal');
        modal.style.display = 'block';
        modal.innerHTML = `<div class='custom-modal-dialog' tabindex='-1'>
            <h3>Edit Custom Colors</h3>
            <div id='custom-piece-colors'></div>
            <div style='margin:12px 0;'>
                <label>Board Background: <input type='color' id='custom-board-bg' value='${activeTheme.boardBg||'#000000'}'></label>
                &nbsp;&nbsp;<label>Board Outline: <input type='color' id='custom-board-fg' value='${activeTheme.boardFg||'#ffffff'}'></label>
            </div>
            <div style='margin-top:10px;'>
                <input id='custom-theme-name' value='${activeTheme.name?activeTheme.name:''}' maxlength='18' style='font-size:1em;padding:2px'/>
            </div>
            <div style='margin-top:10px;'>
                <button id='custom-save-btn'>Save as Custom</button> <button id='custom-cancel-btn'>Cancel</button>
            </div>
        </div>`;
        modal.tabIndex=-1;
        modal.focus();
        // Piece color pickers
        let pc = document.getElementById('custom-piece-colors');
        let html = PIECE_ORDER.map(p=>{
            let cname = pieceNameToFull(p);
            return `<span style='display:inline-block;width:88px;margin-bottom:8px;'>
                ${cname}: <input type='color' value='${activeTheme.pieceColors[p]||'#ffffff'}' id='color-picker-${p}'>
            </span>`;
        }).join('');
        pc.innerHTML = html;
        // Color pickers
        PIECE_ORDER.forEach(p=>{
            document.getElementById('color-picker-'+p).oninput = function(e) {
                activeTheme.pieceColors[p] = e.target.value;
                renderThemePreviewBoard();
            };
        });
        // Board
        document.getElementById('custom-board-bg').oninput = function(e){
            activeTheme.boardBg = e.target.value;
            renderThemePreviewBoard();
        };
        document.getElementById('custom-board-fg').oninput = function(e){
            activeTheme.boardFg = e.target.value;
            renderThemePreviewBoard();
        };
        // Save button
        document.getElementById('custom-save-btn').onclick = function(){
            let name = document.getElementById('custom-theme-name').value.trim();
            if (!name) { alert('Theme name required!'); return; }
            let newTheme = deepClone(activeTheme);
            newTheme.name = name;
            customThemes = customThemes.filter(t=>t.name!==name);
            customThemes.push(newTheme);
            setTheme(newTheme);
            renderThemeGallery();
            renderThemePreviewBoard();
            modal.style.display = 'none';
        };
        document.getElementById('custom-cancel-btn').onclick = function() {
            modal.style.display = 'none';
            renderThemePreviewBoard();
        };
    }
    function pieceNameToFull(c) {
        return {I:'I (Cyan)',O:'O (Yellow)',T:'T (Purple)',S:'S (Green)',Z:'Z (Red)',J:'J (Blue)',L:'L (Orange)'}[c]||c;
    }

    function showExportTheme(){
        let json = exportCurrentTheme();
        let win = window.open('', 'Export Theme');
        win.document.write('<pre>'+json+'</pre>');
    }

    function showImportThemeArea(){
        let area = document.getElementById('theme-import-area');
        area.style.display = 'block';
        document.getElementById('theme-import-input').value = '';
        document.getElementById('theme-import-submit').onclick = function(){
            let data = document.getElementById('theme-import-input').value;
            if (!data) return;
            let ok = importCustomTheme(data);
            if (ok) {
                area.style.display = 'none';
                renderThemeGallery();
                renderThemePreviewBoard();
            } else {
                alert('Invalid theme JSON.');
            }
        };
        document.getElementById('theme-import-cancel').onclick = function(){
            area.style.display = 'none';
        };
    }

    function showShareModal(code, name) {
        let modal = document.createElement('div');
        modal.className = 'theme-modal-show';
        modal.innerHTML = `<div class='custom-modal-dialog'>
            <h3>Share Theme: ${name}</h3>
            <textarea rows='4' style='width:99%;margin-bottom:8px;'>${code}</textarea><br>
            <button id='copy-theme-code'>Copy</button> <button id='close-share-modal'>Close</button>
        </div>`;
        document.body.appendChild(modal);
        modal.querySelector('#copy-theme-code').onclick = function(){
            let ta = modal.querySelector('textarea');
            ta.select();
            document.execCommand('copy');
        };
        modal.querySelector('#close-share-modal').onclick = function(){
            document.body.removeChild(modal);
        };
    }

    // --- Initialize Theme System UI and Load Theme
    if (typeof document !== 'undefined') {
        window.addEventListener('DOMContentLoaded', function() {
            let stored = loadThemeFromStorage();
            if (stored) activeTheme = stored;
            renderThemeUI();
        });
    }

    // Update CSS background on board theme change
    function updateBodyBg() {
        if (!activeTheme.boardBg) return;
        document.body.style.background = activeTheme.boardBg;
    }
    if (typeof document !== 'undefined') {
        let _orig_setTheme = setTheme;
        setTheme = function(theme) {
            _orig_setTheme(theme);
            updateBodyBg();
        };
        // Also call initially
        window.addEventListener('DOMContentLoaded', updateBodyBg);
    }

    // Expose API
    return API;
}));
