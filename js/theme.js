// theme.js
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TetrisTheme = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function () {
    // --- Piece names ---
    var PIECE_KEYS = ["I","O","T","S","Z","J","L"];
    var PIECE_LABELS = {
        I: "I (Cyan)",
        O: "O (Yellow)",
        T: "T (Purple)",
        S: "S (Green)",
        Z: "Z (Red)",
        J: "J (Blue)",
        L: "L (Orange)"
    };

    // --- Preset themes ---
    var PRESETS = {
        "Classic": {
            name: "Classic",
            pieceColors: {
                I: "#00f0f0",
                O: "#f0f000",
                T: "#a000f0",
                S: "#00f000",
                Z: "#f00000",
                J: "#0000f0",
                L: "#f0a000"
            },
            boardBg: "#000000",
            boardFg: "#fff"
        },
        "Neon": {
            name: "Neon",
            pieceColors: {
                I: "#41fff9",
                O: "#fffa41",
                T: "#f441ff",
                S: "#78ff41",
                Z: "#ff415d",
                J: "#417bff",
                L: "#ffc041"
            },
            boardBg: "#1a0036",
            boardFg: "#49ebff"
        },
        "Pastel": {
            name: "Pastel",
            pieceColors: {
                I: "#8ef6e4",
                O: "#f6e7a6",
                T: "#b9aedc",
                S: "#bff6a6",
                Z: "#ffaaa7",
                J: "#9ec1cf",
                L: "#ffdac1"
            },
            boardBg: "#ffe5ec",
            boardFg: "#537188"
        },
        "Retro": {
            name: "Retro",
            pieceColors: {
                I: "#70dbdb",
                O: "#dbd570",
                T: "#a570db",
                S: "#70db87",
                Z: "#db7070",
                J: "#7078db",
                L: "#dba570"
            },
            boardBg: "#181821",
            boardFg: "#ffaa00"
        },
        "Monochrome": {
            name: "Monochrome",
            pieceColors: {
                I: "#cccccc",
                O: "#b3b3b3",
                T: "#999999",
                S: "#bfbfbf",
                Z: "#a6a6a6",
                J: "#999999",
                L: "#e6e6e6"
            },
            boardBg: "#222",
            boardFg: "#fff"
        }
    };

    // --- Default Theme is Classic ---
    var DEFAULT_THEME = JSON.parse(JSON.stringify(PRESETS.Classic));
    var LOCALSTORAGE_KEY = "TetrisCustomThemes_v1";

    // --- Current state ---
    var state = {
        current: loadTheme() || DEFAULT_THEME,
        customThemes: loadCustomThemes(),
        lastThemeName: null
    };

    // --- Storage helpers ---
    function saveTheme(theme) {
        try {
            if (typeof localStorage !== 'undefined')
                localStorage.setItem(LOCALSTORAGE_KEY + '_current', JSON.stringify(theme));
        } catch (e) {}
    }
    function loadTheme() {
        var t = null;
        try {
            if (typeof localStorage !== 'undefined')
                t = localStorage.getItem(LOCALSTORAGE_KEY + '_current');
            if (!t) return null;
            var json = JSON.parse(t);
            if (!json.pieceColors) return null;
            return json;
        } catch (e) { return null; }
    }
    function saveCustomThemes(customs) {
        try {
            if (typeof localStorage !== 'undefined')
                localStorage.setItem(LOCALSTORAGE_KEY + '_customs', JSON.stringify(customs));
        } catch (e) {}
    }
    function loadCustomThemes() {
        try {
            if (typeof localStorage !== 'undefined') {
                var s = localStorage.getItem(LOCALSTORAGE_KEY + '_customs');
                if (s) return JSON.parse(s);
            }
            return [];
        } catch (e) { return []; }
    }

    function currentTheme() { return state.current; }
    function setTheme(theme) {
        state.current = JSON.parse(JSON.stringify(theme));
        saveTheme(state.current);
        if (typeof window !== 'undefined' && window.renderer) {
            window.renderer.drawGrid && window.renderer.drawGrid();
            if (window.themePreviewRenderer && window.themePreviewRenderer.drawGrid)
                window.themePreviewRenderer.drawGrid();
        }
    }
    function resetTheme() { setTheme(DEFAULT_THEME); }
    function exportTheme(theme) {
        var code = JSON.stringify(theme, null, 2);
        var blob;
        if (typeof Blob !== 'undefined') {
            blob = new Blob([code], {type: "application/json"});
        } else {
            blob = { data: code };
        }
        var url;
        if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
            url = URL.createObjectURL(blob);
        } else {
            url = "";
        }
        var tmp = (typeof document === 'undefined') ? null : document.createElement('a');
        if (tmp && typeof document !== 'undefined') {
            tmp.href = url;
            tmp.download = (theme.name || 'tetris-theme') + '.json';
            document.body.appendChild(tmp);
            tmp.click();
            setTimeout(function(){
                document.body.removeChild(tmp);
                if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
                  URL.revokeObjectURL(url);
                }
            }, 100);
        }
    }
    function importThemeJSON(file, cb) {
        // Accept Blob/File or string
        var reader;
        if (typeof FileReader !== 'undefined') {
            reader = new FileReader();
            reader.onload = function() {
                try {
                    var theme = JSON.parse(reader.result);
                    cb(theme);
                } catch (e) { cb(null); }
            };
            reader.readAsText(file);
        } else {
            // Node-like fallback
            try {
                var data = file.data || file;
                var theme = JSON.parse(data);
                cb(theme);
            } catch (e) { cb(null); }
        }
    }
    function saveCustomTheme(theme) {
        var customs = loadCustomThemes();
        var found = customs.findIndex(function(t){ return t.name === theme.name; });
        if (found !== -1) customs[found] = theme;
        else customs.push(theme);
        saveCustomThemes(customs);
        state.customThemes = customs;
    }
    function removeCustomTheme(name) {
        var customs = loadCustomThemes().filter(function(t){ return t.name !== name; });
        saveCustomThemes(customs);
        state.customThemes = customs;
    }
    function getAllThemes() {
        var arr = Object.values(PRESETS).map(function(t){ return Object.assign({}, t, { isPreset:true }); });
        state.customThemes = loadCustomThemes();
        if (state.customThemes && Array.isArray(state.customThemes)) {
            for (var i = 0; i < state.customThemes.length; ++i) {
                arr.push(Object.assign({}, state.customThemes[i], { isPreset:false }));
            }
        }
        return arr;
    }
    // --- UI Components ---
    function showThemeGallery(containerId) {
        var container = (typeof document !== 'undefined') ? document.getElementById(containerId) : null;
        if (!container) return;
        container.innerHTML = '';
        var themes = getAllThemes();
        var grid = document.createElement('div');
        grid.className = 'theme-gallery';
        themes.forEach(function(theme) {
            var item = document.createElement('div');
            item.className = 'theme-gallery-item';
            var c = document.createElement('canvas');
            c.width = 90; c.height = 54;
            theme._preview = c;
            drawThemePreview(c, theme);
            var label = document.createElement('div');
            label.className = 'theme-label';
            label.textContent = theme.name;
            item.appendChild(c);
            item.appendChild(label);
            if (!theme.isPreset) {
                var del = document.createElement('button');
                del.textContent = '\u2716';
                del.className = 'theme-delete-btn';
                del.onclick = function(e){
                    e.stopPropagation();
                    if (typeof confirm === 'undefined' || confirm('Delete theme ' + theme.name + '?')) {
                        removeCustomTheme(theme.name);
                        showThemeGallery(containerId);
                    }
                };
                item.appendChild(del);
            }
            item.tabIndex = 0;
            item.onclick = function(){
                previewTheme(theme);
            };
            grid.appendChild(item);
        });
        var createBtn = document.createElement('button');
        createBtn.className = 'theme-create-btn';
        createBtn.textContent = '+ Custom';
        createBtn.onclick = function(){ openThemeEditor(); };
        container.appendChild(grid);
        container.appendChild(createBtn);
    }
    function drawThemePreview(canvas, theme) {
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = theme.boardBg || '#000';
        ctx.fillRect(0,0,canvas.width, canvas.height);
        var w = 5, h = 3, sz = 16, gap = 2;
        var pieces = PIECE_KEYS;
        for (var i=0;i<5;++i) {
            for (var j=0;j<3;++j) {
                var p = PIECE_KEYS[(i+j)%pieces.length];
                ctx.fillStyle = theme.pieceColors[p];
                ctx.fillRect(i*(sz+gap)+2, j*(sz+gap)+2, sz, sz);
            }
        }
        ctx.strokeStyle = theme.boardFg || '#fff';
        ctx.strokeRect(0,0,canvas.width, canvas.height);
    }
    function previewTheme(theme) {
        showLivePreview(theme);
        setTheme(theme);
        updateThemeEditor(theme);
    }
    var previewGame, previewRenderer;
    function showLivePreview(theme) {
        var canvas = (typeof document !== 'undefined') ? document.getElementById('theme-preview-canvas') : null;
        if (!canvas) return;
        if (!previewGame) {
            previewGame = new (typeof window !== 'undefined' && window.TetrisGame ? window.TetrisGame : function(){ this.grid=[]; })();
            previewGame.grid = [
                [0,0,0,0,0,0,0,0,0,0],
                [0,0,0,0,0,0,0,'blue', 0,0],
                [0,0,0,0, 0,0,0,0,0,0],
                [0,0,'orange', 0, 0, 0,0,0,0,0],
                [0,0,0,0, 0,'red',0,0,0,0],
                [0,0,0,0, 0,0,0,0,0,0],
                ['cyan',0,0,0, 0,0,0,0,0,0],
                [0,0,'green',0,0,0,0,0,0,0],
                [0,0,0,0, 0,0,0,'yellow',0,0],
                [0,0,0,0, 0,0,0,0,'purple',0]
            ];
            previewGame.rows = 10;
            previewGame.cols = 10;
            previewGame.blockSize = 20;
        }
        if (!previewRenderer && typeof Renderer !== 'undefined') {
            previewRenderer = new Renderer(canvas, null, previewGame);
            if (typeof window !== 'undefined') window.themePreviewRenderer = previewRenderer;
        }
        if (previewRenderer) {
            previewRenderer.game = previewGame;
            previewRenderer.drawGrid = function() {
                this.gameCtx.fillStyle = theme.boardBg || '#000';
                this.gameCtx.fillRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
                for (var row = 0; row < 10; row++) {
                    for (var col = 0; col < 10; col++) {
                        var cell = previewGame.grid[row][col];
                        if (cell) {
                            var t = theme, key = null;
                            if (typeof window !== 'undefined' && window.TetrisTheme) {
                                key = findPieceColorKey(cell, t);
                            }
                            var color = (t && t.pieceColors && key) ? t.pieceColors[key] : cell;
                            previewRenderer.drawBlock(previewRenderer.gameCtx, col, row, color, 20);
                        }
                    }
                }
                this.gameCtx.strokeStyle = theme.boardFg || '#fff';
                this.gameCtx.lineWidth = 2;
                this.gameCtx.strokeRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
            };
            previewRenderer.drawGrid();
        }
    }
    function openThemeEditor(existingTheme) {
        if (typeof document === 'undefined') return;
        var overlay = document.getElementById('theme-editor-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'theme-editor-overlay';
            overlay.className = 'theme-editor-overlay';
            overlay.innerHTML = '<div class="theme-editor-modal" id="theme-editor-modal"></div>';
            document.body.appendChild(overlay);
        }
        overlay.style.display = '';
        var modal = document.getElementById('theme-editor-modal');
        var theme = Object.assign({}, DEFAULT_THEME, existingTheme || {});
        modal.innerHTML = '<h2>'+ (existingTheme ? 'Edit' : 'Create')+ ' Theme</h2>' +
            '<label>Name: <input type="text" id="theme-editor-name" value="'+(theme.name||'')+'" maxlength="20"></label>' +
            '<div class="piece-color-pickers">' +
                PIECE_KEYS.map(function(k){
                    return '<div><label>'+PIECE_LABELS[k]+
                    ': <input type="color" id="theme-piece-'+k+'" value="'+rgb2hex(theme.pieceColors[k]||'#888')+'"/> </label></div>';
                }).join('') +
            '</div>'+
            '<div><label>Board BG: <input type="color" id="theme-board-bg" value="'+rgb2hex(theme.boardBg||'#000')+'"></label></div>'+
            '<div><label>Board FG: <input type="color" id="theme-board-fg" value="'+rgb2hex(theme.boardFg||'#fff')+'"></label></div>'+
            '<div style="margin-top:10px">'
            +'<button id="theme-editor-preview">Preview</button> '
            +'<button id="theme-editor-save">Save</button> '
            +'<button id="theme-editor-export">Export JSON</button> '
            +'<button id="theme-editor-cancel">Cancel</button> '
            +(existingTheme ? '<button id="theme-editor-delete" style="color:#d00">Delete</button> ' : '')
            +'</div>';
        modal.querySelector('#theme-editor-cancel').onclick = function(){ overlay.style.display='none'; };
        modal.querySelector('#theme-editor-preview').onclick = function(){
            var t = gatherEditorTheme();
            previewTheme(t);
        };
        modal.querySelector('#theme-editor-save').onclick = function(){
            var t = gatherEditorTheme();
            t.name = modal.querySelector('#theme-editor-name').value.trim() || 'Custom'+(Math.random()*1000|0);
            saveCustomTheme(t);
            setTheme(t);
            showThemeGallery('theme-gallery');
            overlay.style.display='none';
        };
        modal.querySelector('#theme-editor-export').onclick = function(){
            exportTheme(gatherEditorTheme());
        };
        if (existingTheme && modal.querySelector('#theme-editor-delete')) {
            modal.querySelector('#theme-editor-delete').onclick = function(){
                if (typeof confirm === 'undefined' || confirm('Delete this theme?')) {
                    removeCustomTheme(existingTheme.name);
                    showThemeGallery('theme-gallery');
                    overlay.style.display='none';
                }
            };
        }
        function gatherEditorTheme() {
            var t = {
                pieceColors:{},
                boardBg: modal.querySelector('#theme-board-bg').value,
                boardFg: modal.querySelector('#theme-board-fg').value
            };
            PIECE_KEYS.forEach(function(k){
                t.pieceColors[k] = modal.querySelector('#theme-piece-'+k).value;
            });
            t.name = modal.querySelector('#theme-editor-name').value.trim();
            return t;
        }
    }
    function updateThemeEditor(theme) {
        if (typeof document === 'undefined') return;
        var modal = document.getElementById('theme-editor-modal');
        if (!modal) return;
        PIECE_KEYS.forEach(function(k){
            var inp = modal.querySelector('#theme-piece-'+k);
            if (inp && theme.pieceColors[k]) inp.value = rgb2hex(theme.pieceColors[k]);
        });
        if (modal.querySelector('#theme-board-bg')) modal.querySelector('#theme-board-bg').value = rgb2hex(theme.boardBg);
        if (modal.querySelector('#theme-board-fg')) modal.querySelector('#theme-board-fg').value = rgb2hex(theme.boardFg);
        if (modal.querySelector('#theme-editor-name')) modal.querySelector('#theme-editor-name').value = theme.name;
    }
    // Theme import
    function setupThemeImportButton(btnId) {
        if (typeof document === 'undefined') return;
        var btn = document.getElementById(btnId);
        if (!btn) return;
        var fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = '.json,application/json';
        fileInput.style.display = 'none';
        btn.parentNode.insertBefore(fileInput, btn.nextSibling);
        btn.onclick = function(){ fileInput.click(); };
        fileInput.onchange = function(){
            if (fileInput.files && fileInput.files[0]) {
                importThemeJSON(fileInput.files[0], function(theme){
                    if (theme && theme.pieceColors) {
                        theme.name = theme.name || 'Imported'+(Math.random()*10000|0);
                        saveCustomTheme(theme);
                        setTheme(theme);
                        showThemeGallery('theme-gallery');
                    } else {
                        alert('Invalid theme file!');
                    }
                });
            }
        };
    }
    // --- Share theme as JSON code ---
    function showShareThemeCodes(theme, containerId) {
        if (typeof document === 'undefined') return;
        var container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = '';
        var code = JSON.stringify(theme, null, 2);
        var textarea = document.createElement('textarea');
        textarea.value = code;
        textarea.rows = 9;
        textarea.style.width = '98%';
        container.appendChild(textarea);
        var btns = document.createElement('div');
        btns.style = 'margin:5px 0';
        var copyBtn = document.createElement('button');
        copyBtn.textContent = 'Copy JSON';
        copyBtn.onclick = function(){
            textarea.select();
            try { document.execCommand('copy'); } catch(e) {}
        };
        btns.appendChild(copyBtn);
        container.appendChild(btns);
    }
    // --- Helper: Map piece name/color symbol to theme key ---
    function findPieceColorKey(color, theme) {
        if (!theme || !theme.pieceColors) return null;
        for (var k in theme.pieceColors) {
            var c = theme.pieceColors[k];
            if (typeof c === 'string' && (c === color || rgb2hex(c) === rgb2hex(color))) return k;
        }
        var fallback = {
            cyan: 'I', yellow:'O', purple:'T', green:'S', red:'Z', blue:'J', orange:'L',
            '#00f0f0':'I', '#f0f000':'O', '#a000f0':'T', '#00f000':'S', '#f00000':'Z',
            '#0000f0':'J', '#f0a000':'L'
        };
        if (typeof color === 'string' && fallback[color.toLowerCase()]) return fallback[color.toLowerCase()];
        return null;
    }
    function rgb2hex(rgb) {
        if (!rgb) return '#000000';
        if (rgb[0]==='#' && rgb.length===7) return rgb;
        if(rgb.startsWith("rgb")){
            var parts = rgb.match(/\d+/g).map(Number);
            return "#"+parts.map(function(x){return x.toString(16).padStart(2,'0');}).join('');
        }
        if (typeof document !== 'undefined') {
            var d = document.createElement('div');
            d.style.color = rgb;
            document.body.appendChild(d);
            var cs = getComputedStyle(d).color;
            document.body.removeChild(d);
            if(cs.startsWith('rgb')){
                var parts = cs.match(/\d+/g).map(Number);
                return "#"+parts.map(function(x){return x.toString(16).padStart(2,'0');}).join('');
            }
            return rgb;
        } else {
            // Node fallback
            return '#000000';
        }
    }
    return {
        currentTheme: currentTheme,
        setTheme: setTheme,
        resetTheme: resetTheme,
        showThemeGallery: showThemeGallery,
        openThemeEditor: openThemeEditor,
        previewTheme: previewTheme,
        exportTheme: exportTheme,
        importThemeJSON: importThemeJSON,
        saveCustomTheme: saveCustomTheme,
        getAllThemes: getAllThemes,
        setupThemeImportButton: setupThemeImportButton,
        showShareThemeCodes: showShareThemeCodes,
        findPieceColorKey: findPieceColorKey
    };
}));