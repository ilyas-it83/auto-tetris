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
    // --- Preset themes ---
    const PIECE_TYPES = ['I','O','T','S','Z','J','L'];
    const DEFAULT_THEMES = [
        {
            id: 'classic',
            name: 'Classic',
            pieces: {
                I: '#40caff', O: '#fff16b', T: '#ae2fff', S: '#46df47', Z: '#ff5353', J: '#4160e7', L: '#ffb33c'
            },
            boardBg: '#111',
            boardFg: '#eee',
            preview: null // lazy-generated
        },
        {
            id: 'neon',
            name: 'Neon',
            pieces: {
                I: '#00faff', O: '#f8ff3d', T: '#b627ff', S: '#09ff7b', Z: '#ff2525', J: '#298bff', L: '#ffa938'
            },
            boardBg: '#141926',
            boardFg: '#00fff7',
            preview: null
        },
        {
            id: 'pastel',
            name: 'Pastel',
            pieces: {
                I: '#73e6e5', O: '#f5e3a9', T: '#e5aee6', S: '#b8ecc4', Z: '#ffb3b3', J: '#b5b3ec', L: '#ffd7b3'
            },
            boardBg: '#f7f7fc',
            boardFg: '#b9afd7',
            preview: null
        },
        {
            id: 'retro',
            name: 'Retro',
            pieces: {
                I: '#1dcaff', O: '#fff826', T: '#ba00eb', S: '#1bea4a', Z: '#eb2747', J: '#1f43ae', L: '#ff9000'
            },
            boardBg: '#1d1c20',
            boardFg: '#ff9000',
            preview: null
        },
        {
            id: 'mono',
            name: 'Monochrome',
            pieces: {
                I: '#bbb', O: '#fff', T: '#888', S: '#ccc', Z: '#555', J: '#e7e7e7', L: '#999'
            },
            boardBg: '#232323',
            boardFg: '#555',
            preview: null
        }
    ];
    
    // --- Utilities ---
    function saveCustomTheme(themeObj) {
        localStorage.setItem('customTetrisTheme', JSON.stringify(themeObj));
    }
    function loadCustomTheme() {
        let raw = localStorage.getItem('customTetrisTheme');
        if (!raw) return null;
        try { return JSON.parse(raw); } catch { return null; }
    }
    function currentTheme() {
        if (window.TetrisTheme._themeMode === 'custom') {
            return window.TetrisTheme.customTheme || DEFAULT_THEMES[0];
        }
        // Find by id
        let preset = DEFAULT_THEMES.find(t => t.id === window.TetrisTheme._themeMode);
        return preset || DEFAULT_THEMES[0];
    }
    function setTheme(mode, customThemeObj) {
        window.TetrisTheme._themeMode = mode; // 'classic'/id or 'custom'
        if (mode === 'custom' && customThemeObj) {
            window.TetrisTheme.customTheme = customThemeObj;
            saveCustomTheme(customThemeObj);
        }
        // Apply background
        let t = currentTheme();
        if (typeof document !== 'undefined') {
            document.body.style.background = t.boardBg.startsWith('linear-gradient') ? t.boardBg : t.boardBg;
        }
        window.dispatchEvent(new CustomEvent('tetris-theme-changed', {detail:{theme: t}}));
    }
    function resetTheme() {
        window.TetrisTheme._themeMode = 'classic';
        window.TetrisTheme.customTheme = null;
        localStorage.removeItem('customTetrisTheme');
        setTheme('classic');
    }
    function importTheme(json) {
        let obj;
        try {
            obj = typeof json === 'string' ? JSON.parse(json) : json;
        } catch {
            alert('Invalid theme JSON!');
            return false;
        }
        if (!obj.pieces || !obj.boardBg) {
            alert('Theme JSON missing fields.');
            return false;
        }
        setTheme('custom', obj);
        return true;
    }
    function exportTheme(themeObj) {
        return JSON.stringify(themeObj, null, 2);
    }
    // For UI theme gallery
    function allPresets() {
        return DEFAULT_THEMES;
    }
    // --- UI Rendering (Browser Only) ---
    function setupThemeUI() {
        if (typeof document === 'undefined') return;
        // --- Add Theme Gallery ---
        let galleryDiv = document.createElement('div');
        galleryDiv.id = 'theme-gallery-panel';
        galleryDiv.className = 'theme-gallery-panel';
        galleryDiv.innerHTML = '<h3>Themes</h3>';
        let presetWrap = document.createElement('div');
        presetWrap.className = 'theme-gallery-list';
        // Gallery
        DEFAULT_THEMES.forEach((theme, idx) => {
            let item = document.createElement('div');
            item.className = 'theme-gallery-item';
            item.title = theme.name;
            // Preview
            let preview = document.createElement('canvas');
            preview.width = 60;
            preview.height = 36;
            drawThemePreview(preview, theme);
            item.appendChild(preview);
            // Label
            let label = document.createElement('div');
            label.innerText = theme.name;
            item.appendChild(label);
            item.addEventListener('click', function() {
                setTheme(theme.id);
                updateAllThemeUI();
            });
            presetWrap.appendChild(item);
        });
        galleryDiv.appendChild(presetWrap);
        // --- Custom Theme Button ---
        let customBtn = document.createElement('button');
        customBtn.innerText = 'Customize Colors';
        customBtn.type = 'button';
        customBtn.style.marginTop = '12px';
        customBtn.addEventListener('click', () => {
            showColorPickerModal();
        });
        galleryDiv.appendChild(customBtn);

        // Place panel in DOM
        let infoPanel = document.querySelector('.info-panel');
        if (infoPanel) {
            infoPanel.appendChild(galleryDiv);
        } else {
            document.body.appendChild(galleryDiv);
        }
        // --- Export/Import/Reset ---
        let importBtn = document.createElement('button');
        importBtn.innerText = 'Import Theme';
        importBtn.style.marginTop = '6px';
        importBtn.addEventListener('click', function() {
            let t = prompt('Paste theme JSON here:');
            if (t) importTheme(t);
        });
        let exportBtn = document.createElement('button');
        exportBtn.innerText = 'Export Theme';
        exportBtn.style.marginLeft = '8px';
        exportBtn.addEventListener('click', function() {
            let theme = currentTheme();
            let text = exportTheme(theme);
            window.prompt('Copy your theme JSON below:', text);
        });
        let shareBtn = document.createElement('button');
        shareBtn.innerText = 'Share Theme Code';
        shareBtn.style.marginLeft = '8px';
        shareBtn.addEventListener('click', function() {
            let theme = currentTheme();
            let code = btoa(unescape(encodeURIComponent(exportTheme(theme))));
            window.prompt('Share this code to let others import your theme:', code);
        });
        let codeImportBtn = document.createElement('button');
        codeImportBtn.innerText = 'Import From Code';
        codeImportBtn.style.marginLeft = '8px';
        codeImportBtn.addEventListener('click', function() {
            let code = prompt('Paste theme code:');
            if (!code) return;
            try {
                let json = decodeURIComponent(escape(atob(code)));
                importTheme(json);
            } catch {
                alert('Invalid code!');
            }
        });
        let resetBtn = document.createElement('button');
        resetBtn.innerText = 'Reset Default';
        resetBtn.style.marginLeft = '8px';
        resetBtn.addEventListener('click', function() {
            resetTheme();
            updateAllThemeUI();
        });
        let advancedBar = document.createElement('div');
        advancedBar.style.paddingTop = '10px';
        advancedBar.append(importBtn, exportBtn, shareBtn, codeImportBtn, resetBtn);
        galleryDiv.appendChild(advancedBar);
    }
    function updateAllThemeUI() {
        // Update checkmarks in gallery
        let t = currentTheme();
        let items = document.querySelectorAll('.theme-gallery-item');
        items.forEach((el, idx) => {
            let preset = DEFAULT_THEMES[idx];
            if (window.TetrisTheme._themeMode === preset.id) {
                el.style.outline = '2px solid #ffd700';
            } else {
                el.style.outline = 'none';
            }
        });
        // Update preview board (if present)
        let previewBoard = document.getElementById('live-theme-preview-canvas');
        if (previewBoard) {
            drawThemePreview(previewBoard, t, true);
        }
    }
    function drawThemePreview(canvas, theme, isLive) {
        let ctx = canvas.getContext('2d');
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.fillStyle = theme.boardBg;
        ctx.fillRect(0,0,canvas.width,canvas.height);
        // Draw sample blocks (O, I, L, T, S, Z, J)
        let size = Math.floor(canvas.width/7);
        PIECE_TYPES.forEach((type,i) => {
            ctx.fillStyle = theme.pieces[type] || '#ccc';
            ctx.fillRect(i*size+2,canvas.height/2 - size/2,size-4,size-4);
            ctx.strokeStyle = '#1116';
            ctx.strokeRect(i*size+2,canvas.height/2 - size/2,size-4,size-4);
        });
        if (isLive) {
            // Draw board border
            ctx.strokeStyle = theme.boardFg || '#fff';
            ctx.lineWidth = 2;
            ctx.strokeRect(1,1,canvas.width-2,canvas.height-2);
        }
    }
    // --- Color Picker Modal for Customization ---
    function showColorPickerModal() {
        let modal = document.createElement('div');
        modal.className = 'theme-modal';
        modal.innerHTML = `
      <div class="theme-modal-inner">
        <h2>Customize Theme Colors</h2>
        <div style="display:flex;flex-wrap:wrap;gap:16px;justify-content:center;align-items:center;padding:12px 0;">
          <div>
            <label>I-piece<br><input type="color" id="theme-I" value="#40caff"></label>
          </div>
          <div>
            <label>O-piece<br><input type="color" id="theme-O" value="#fff16b"></label>
          </div>
          <div>
            <label>T-piece<br><input type="color" id="theme-T" value="#ae2fff"></label>
          </div>
          <div>
            <label>S-piece<br><input type="color" id="theme-S" value="#46df47"></label>
          </div>
          <div>
            <label>Z-piece<br><input type="color" id="theme-Z" value="#ff5353"></label>
          </div>
          <div>
            <label>J-piece<br><input type="color" id="theme-J" value="#4160e7"></label>
          </div>
          <div>
            <label>L-piece<br><input type="color" id="theme-L" value="#ffb33c"></label>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:18px;justify-content:center;align-items:center;padding:8px 0;">
          <div>
            <label>Board BG<br><input type="color" id="theme-bg" value="#111111"></label>
          </div>
          <div>
            <label>Board Border<br><input type="color" id="theme-fg" value="#eeeeee"></label>
          </div>
        </div>
        <div style="padding:8px 0;text-align:center">
          <canvas id="live-theme-preview-canvas" width="210" height="44" style="background:#222;border-radius:6px;"></canvas>
        </div>
        <div style="display:flex;gap:8px;justify-content:center;margin-top:8px">
          <button id="modalApply">Apply</button>
          <button id="modalCancel">Cancel</button>
        </div>
      </div>
    `;
        // Overlay:
        let overlay = document.createElement('div');
        overlay.className = 'theme-modal-overlay';
        overlay.appendChild(modal);
        document.body.appendChild(overlay);
        // Init color values
        let t = currentTheme();
        PIECE_TYPES.forEach(type => {
            let el = modal.querySelector('#theme-' + type);
            if (el) el.value = toHex(t.pieces[type] || '#ffffff');
        });
        modal.querySelector('#theme-bg').value = toHex(t.boardBg || '#222');
        modal.querySelector('#theme-fg').value = toHex(t.boardFg || '#eee');
        // Live update preview
        function updatePreview() {
            let tempTheme = {
                pieces:{},
                boardBg: modal.querySelector('#theme-bg').value,
                boardFg: modal.querySelector('#theme-fg').value
            };
            PIECE_TYPES.forEach(type => {
                tempTheme.pieces[type] = modal.querySelector('#theme-' + type).value;
            });
            let canvas = document.getElementById('live-theme-preview-canvas');
            drawThemePreview(canvas, tempTheme, true);
        }
        overlay.addEventListener('input', updatePreview);
        updatePreview();
        modal.querySelector('#modalCancel').onclick = function() {
            document.body.removeChild(overlay);
        };
        modal.querySelector('#modalApply').onclick = function() {
            let newTheme = {
                name: 'Custom',
                id: 'custom',
                pieces: {},
                boardBg: modal.querySelector('#theme-bg').value,
                boardFg: modal.querySelector('#theme-fg').value
            };
            PIECE_TYPES.forEach(type => {
                newTheme.pieces[type] = modal.querySelector('#theme-' + type).value;
            });
            setTheme('custom', newTheme);
            updateAllThemeUI();
            document.body.removeChild(overlay);
        };
    }
    function toHex(color) {
        // Accepts named/hex/rgb and returns #rrggbb
        let ctx = document.createElement('canvas').getContext('2d');
        ctx.fillStyle = color;
        return ctx.fillStyle;
    }
    // --- INIT ---
    if (typeof window !== 'undefined') {
        window.TetrisTheme = {
            currentTheme,
            setTheme,
            importTheme,
            exportTheme,
            allPresets,
            resetTheme,
            _themeMode: 'classic',
            showColorPicker: showColorPickerModal,
            customTheme: loadCustomTheme()
        };
        if (loadCustomTheme()) {
            setTheme('custom', loadCustomTheme());
        } else {
            setTheme('classic');
        }
        // Setup UI (DOM Ready)
        if (document.readyState === 'complete' || document.readyState === 'interactive') {
            setTimeout(setupThemeUI, 50);
        } else {
            document.addEventListener('DOMContentLoaded', setupThemeUI);
        }
        // For theme popups elsewhere
        window.addEventListener('tetris-theme-changed', function(ev) {
            updateAllThemeUI();
        });
    }
    // Expose API
    return {
        currentTheme,
        setTheme,
        importTheme,
        exportTheme,
        allPresets,
        resetTheme,
        showColorPicker: showColorPickerModal
    };
}));
