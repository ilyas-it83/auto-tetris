// theme.js
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TetrisTheme = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    const PIECE_TYPES = ['I','O','T','S','Z','J','L'];

    // Preset themes
    const PRESET_THEMES = {
        "Classic": {
            name: "Classic",
            colors: {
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
        "Neon": {
            name: "Neon",
            colors: {
                I: "#00fff7",
                O: "#eaff00",
                T: "#f900ff",
                S: "#39ff14",
                Z: "#f60043",
                J: "#00e1ff",
                L: "#ffb100"
            },
            boardBg: "#181c24",
            boardFg: "#39ff14"
        },
        "Pastel": {
            name: "Pastel",
            colors: {
                I: "#a7ede7",
                O: "#fff5ba",
                T: "#e5b0ea",
                S: "#b5ead7",
                Z: "#ffb3ba",
                J: "#aeb8fe",
                L: "#ffdac1"
            },
            boardBg: "#fcfcfa",
            boardFg: "#bdbdbd"
        },
        "Retro": {
            name: "Retro",
            colors: {
                I: "#36ffc9",
                O: "#ffec5c",
                T: "#b863ff",
                S: "#55ffa3",
                Z: "#ff5c8a",
                J: "#3e54ff",
                L: "#ffac41"
            },
            boardBg: "#232529",
            boardFg: "#ffd500"
        },
        "Monochrome": {
            name: "Monochrome",
            colors: {
                I: "#dddddd",
                O: "#bbbbbb",
                T: "#999999",
                S: "#757575",
                Z: "#dddddd",
                J: "#bbbbbb",
                L: "#999999"
            },
            boardBg: "#222",
            boardFg: "#888"
        }
    };

    function getDefaultTheme() {
        return Object.assign({}, PRESET_THEMES.Classic); // Shallow clone
    }

    // Utility: deep clone theme object
    function cloneTheme(theme) {
        return JSON.parse(JSON.stringify(theme));
    }

    // Exported theme manager
    const ThemeManager = {
        _current: null,
        _customThemes: {}, // name:theme mapping
        _imported: null,
        listeners: [],

        getPresets() {
            return PRESET_THEMES;
        },
        currentTheme() {
            if (!this._current) {
                this._current = this.loadTheme();
            }
            return this._current;
        },
        setTheme(theme, save=true) {
            this._current = cloneTheme(theme);
            if (save) {
                this.saveTheme(this._current);
            }
            this.notifyAll();
        },
        getCustomThemes() {
            if (!this._customThemesListLoaded) {
                try {
                    const custom = localStorage.getItem('tetrisCustomThemes');
                    this._customThemes = custom ? JSON.parse(custom) : {};
                } catch(e) {
                    this._customThemes = {};
                }
                this._customThemesListLoaded = true;
            }
            return this._customThemes;
        },
        saveCustomTheme(theme) {
            if (theme && theme.name) {
                this.getCustomThemes();
                this._customThemes[theme.name] = cloneTheme(theme);
                localStorage.setItem('tetrisCustomThemes', JSON.stringify(this._customThemes));
                this.notifyAll();
            }
        },
        removeCustomTheme(name) {
            this.getCustomThemes();
            if (name in this._customThemes) {
                delete this._customThemes[name];
                localStorage.setItem('tetrisCustomThemes', JSON.stringify(this._customThemes));
                this.notifyAll();
            }
        },
        loadTheme() {
            try {
                const stored = localStorage.getItem('tetrisTheme');
                if (stored) return JSON.parse(stored);
            } catch(e) {}
            return getDefaultTheme();
        },
        saveTheme(theme) {
            localStorage.setItem('tetrisTheme', JSON.stringify(theme));
        },
        resetToDefault() {
            this.setTheme(getDefaultTheme());
        },
        exportCurrentTheme() {
            return JSON.stringify(this.currentTheme(), null, 2);
        },
        importThemeFromJSON(json) {
            try {
                const theme = JSON.parse(json);
                if (!theme.colors || !theme.boardBg) throw new Error('Invalid theme');
                theme.name = theme.name || 'Imported';
                this.setTheme(theme, true);
                this._imported = theme;
                return {ok:true, theme:cloneTheme(theme)};
            } catch(e) {
                return {ok:false, error:"Could not import: "+e};
            }
        },
        onThemeChange(cb) {
            this.listeners.push(cb);
        },
        // Notify all listeners of theme change (eg. for re-render)
        notifyAll() {
            this.listeners.forEach(fn => typeof fn === 'function' && fn(this._current));
        }
    };

    // Theme UI injection
    function createThemePanel() {
        if (typeof document === 'undefined') return;
        let existing = document.getElementById('theme-panel');
        if (existing) return; // Prevent duplicate

        const panel = document.createElement('div');
        panel.id = 'theme-panel';
        panel.className = 'theme-panel';
        panel.innerHTML = `
            <h3>Theme Gallery</h3>
            <div id="theme-list" class="theme-list"></div>
            <hr/>
            <button id="custom-theme-btn">Create Custom Theme</button>
            <h4>My Themes</h4>
            <div id="custom-theme-list" class="theme-list"></div>
            <hr/>
            <button id="import-theme-btn">Import Theme JSON</button>
            <button id="export-theme-btn">Export Current Theme</button>
            <button id="reset-theme-btn">Reset to Default</button>
            <div id="theme-messages" class="theme-msg"></div>
        `;
        document.body.appendChild(panel);
        injectCSS();
        renderThemeLists(panel);
        setupThemePanelHandlers(panel);
    }
    function injectCSS() {
        if (document.getElementById('theme-panel-style')) return;
        const style = document.createElement('style');
        style.id = 'theme-panel-style';
        style.textContent = `
        .theme-panel {
            position: fixed;
            top: 32px;
            right: 32px;
            z-index: 200;
            background: rgba(18,24,33,0.95);
            color: #fff;
            padding: 22px 20px 16px 20px;
            border-radius: 18px;
            box-shadow: 0 4px 32px #1118;
            min-width: 310px;
            max-width: 420px;
        }
        .theme-list {display: flex; flex-wrap: wrap; gap: 16px 12px; margin-bottom: 10px;}
        .theme-swatch { display:inline-block; width:76px; cursor:pointer; border-radius:7px; background:#20242c; padding:7px 4px 6px 4px; box-shadow:0 2px 8px #0004; border:2px solid transparent; transition:box-shadow 0.2s,border-color 0.2s; min-width:76px;}
        .theme-swatch.selected {border-color:#ffd70080; box-shadow:0 2px 8px #ffd700;}
        .theme-swatch .swatch-title { text-align:center; font-size:0.98em; font-weight:bold; margin-bottom:2px;}
        .swatch-row {display:flex; justify-content:center; gap:2px;}
        .swatch-color { width:11px; height:11px; border-radius:2px; display:inline-block; margin:1px; border:1px solid #eee1; }
        .swatch-bg { width:14px; height:6px; border-radius:2px; border:1px solid #eee3; background:#222; display:inline-block; margin:0 2px; }
        #custom-theme-btn,#import-theme-btn,#export-theme-btn,#reset-theme-btn {margin:4px 2px 6px 2px;}
        .theme-msg { margin-top:8px; min-height:18px; line-height:1.35; color: #ffe88c; font-size:1em;}
        .theme-panel input[type='color'] { border:none; background:none; margin:1px 2px; width:33px; height:26px; }
        .theme-editor {padding:8px; background:#202337; margin:9px 0 12px 0; border-radius:11px;}
        .theme-editor label {min-width:52px; display:inline-block; margin-right:6px;}
        .theme-editor-head {display:flex; justify-content:space-between; margin-bottom:7px;}
        .theme-editor .reset-piece-colors-btn {float:right; margin-left:12px; font-size:0.93em;}
        .theme-editor-row {margin-bottom:6px;}
        .theme-preview-board { background:#000; border-radius:8px; padding:3px; display:inline-block; margin:6px 0;}
        .theme-swatch .delete {color:#fff; background:rgba(230,30,30,0.8); border-radius:5px; font-size:0.9em; float:right; margin:-2px -2px 0 2px; cursor:pointer; border:none; padding:1px 7px;}
        .theme-editor label { color: #ccc; }
        `;
        document.head.appendChild(style);
    }
    function renderThemeLists(panel) {
        if (!panel) return;
        const themeList = panel.querySelector('#theme-list');
        const preset = ThemeManager.getPresets();
        themeList.innerHTML = '';
        let current = ThemeManager.currentTheme();
        Object.keys(preset).forEach(name => {
            let t = preset[name];
            let sw = createThemeSwatch(t, current && current.name === name, false);
            themeList.appendChild(sw);
        });
        // Custom User Themes
        const customList = panel.querySelector('#custom-theme-list');
        customList.innerHTML = '';
        let custom = ThemeManager.getCustomThemes();
        let atLeastOne = false;
        Object.keys(custom).forEach(name => {
            atLeastOne = true;
            let sw = createThemeSwatch(custom[name], current && (current.name === name || (current._id && current._id===custom[name]._id)), true);
            customList.appendChild(sw);
        });
        if (!atLeastOne) {
            customList.innerHTML = '<span style="color:#bbb;">No custom themes</span>';
        }
    }
    function createThemeSwatch(theme, selected, allowDelete) {
        const sw = document.createElement('div');
        sw.className = 'theme-swatch' + (selected ? ' selected' : '');
        sw.title = theme.name;
        sw.tabIndex = 0;
        sw.role = 'button';
        sw.innerHTML = '<div class="swatch-title">'+escapeHtml(theme.name)+'</div>'+
            '<div class="swatch-row">' +
                PIECE_TYPES.map(type => '<span class="swatch-color" style="background:'+escapeHtml(theme.colors[type])+'"></span>').join('') +
            '</div>' +
            '<div class="swatch-row">' +
                '<span class="swatch-bg" style="background:'+escapeHtml(theme.boardBg)+'"></span>' +
                '<span class="swatch-bg" style="background:'+escapeHtml(theme.boardFg)+'"></span>' +
            '</div>';
        sw.addEventListener('click', function(e){
            if (e.target.classList.contains('delete')) return;
            ThemeManager.setTheme(theme, true);
            renderThemeLists(document.getElementById('theme-panel'));
            showMsg('Theme "'+theme.name+'" applied.', true);
        });
        if (allowDelete) {
            const del = document.createElement('button');
            del.className = 'delete';
            del.innerHTML = '&times;';
            del.title = 'Delete custom theme';
            del.addEventListener('click', function(ev){
                ev.stopPropagation();
                ThemeManager.removeCustomTheme(theme.name);
                renderThemeLists(document.getElementById('theme-panel'));
                showMsg('Theme deleted.', true);
            });
            sw.appendChild(del);
        }
        return sw;
    }
    function escapeHtml(str) {
        return String(str).replace(/[<>"']/g, c => ({'<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
    }
    function setupThemePanelHandlers(panel) {
        // Create/Edit Custom Theme
        panel.querySelector('#custom-theme-btn').onclick = function() {
            openThemeEditor();
        };
        // Export
        panel.querySelector('#export-theme-btn').onclick = function() {
            const json = ThemeManager.exportCurrentTheme();
            // Download JSON
            const blob = new Blob([json], {type:"application/json"});
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'tetris-theme.json';
            a.click();
            URL.revokeObjectURL(a.href);
            showMsg('Theme exported!','success');
        };
        // Import
        panel.querySelector('#import-theme-btn').onclick = function() {
            openThemeImportModal();
        };
        // Reset
        panel.querySelector('#reset-theme-btn').onclick = function() {
            ThemeManager.resetToDefault();
            renderThemeLists(document.getElementById('theme-panel'));
            showMsg('Theme reset to default.','success');
        };
    }
    function showMsg(msg, success) {
        const el = document.getElementById('theme-messages') || document.querySelector('.theme-msg');
        if (el) {
            el.textContent = msg;
            el.style.color = (success?'#b8ff8a':'#ffe88c');
            setTimeout(() => { el.textContent = ''; }, 3000);
        }
    }
    function openThemeEditor(existingTheme) {
        const themeToEdit = cloneTheme(existingTheme || ThemeManager.currentTheme());
        // Modal
        let dialog = document.getElementById('theme-editor-modal');
        if (dialog) dialog.remove();

        dialog = document.createElement('div');
        dialog.id = 'theme-editor-modal';
        dialog.style.position = 'fixed';
        dialog.style.zIndex = 300;
        dialog.style.left = '50%';
        dialog.style.top = '50%';
        dialog.style.transform = 'translate(-50%, -50%)';
        dialog.style.background = '#202337';
        dialog.style.color = '#fff';
        dialog.style.padding = '30px 32px 18px 32px';
        dialog.style.borderRadius = '13px';
        dialog.style.boxShadow = '0 2px 32px #1118';
        dialog.innerHTML = `
            <div class="theme-editor">
                <div class="theme-editor-head">
                  <span><strong>Edit Theme</strong></span>
                  <button class="close-editor" style="float:right; font-size:1.4em; background:none; color:#fff; border:none;">&times;</button>
                </div>
                <div class="theme-editor-row"><label>Name:</label> <input type="text" id="custom-theme-name" value="${escapeHtml(themeToEdit.name || '')}" maxlength="30" style="padding:3px 6px; font-size:1.1em; min-width:130px;"></div>
                <div class="theme-editor-row"><label>Board BG:</label> <input type="color" id="custom-board-bg" value="${themeToEdit.boardBg}">  
                <label>Border:</label> <input type="color" id="custom-board-fg" value="${themeToEdit.boardFg}"></div>
                <div class="theme-editor-row">
                    <label>Piece Colors:</label>
                    ${PIECE_TYPES.map(t => `<label style="min-width:19px;">${t}:</label><input type="color" id="custom-color-${t}" value="${themeToEdit.colors[t]}">`).join(' ')}
                    <button class="reset-piece-colors-btn" title="Reset piece colors">&#9851;</button>
                </div>
                <div id="theme-editor-preview"></div>
                <div style="margin-top:14px;text-align:right;">
                    <button class="cancel-editor" style="margin-right:14px;">Cancel</button>
                    <button class="save-editor">Save Theme</button>
                </div>
            </div>
        `;
        document.body.appendChild(dialog);
        dialog.querySelector('.close-editor').onclick = remove;
        dialog.querySelector('.cancel-editor').onclick = remove;
        // Reset color button
        dialog.querySelector('.reset-piece-colors-btn').onclick = function() {
            let classic = getDefaultTheme().colors;
            PIECE_TYPES.forEach(pt => {
                dialog.querySelector(`#custom-color-${pt}`).value = classic[pt];
            });
            renderPreview();
        };
        // Live preview on color field change
        PIECE_TYPES.forEach(pt => {
            dialog.querySelector(`#custom-color-${pt}`).onchange = renderPreview;
        });
        dialog.querySelector('#custom-board-bg').onchange = renderPreview;
        dialog.querySelector('#custom-board-fg').onchange = renderPreview;
        // On name typing update
        dialog.querySelector('#custom-theme-name').oninput = function() {
            themeToEdit.name = this.value;
        };
        // Save handler
        dialog.querySelector('.save-editor').onclick = function() {
            const name = dialog.querySelector('#custom-theme-name').value.trim() || 'Custom';
            themeToEdit.name = name;
            themeToEdit.colors = {};
            PIECE_TYPES.forEach(t => {
                themeToEdit.colors[t] = dialog.querySelector(`#custom-color-${t}`).value;
            });
            themeToEdit.boardBg = dialog.querySelector('#custom-board-bg').value;
            themeToEdit.boardFg = dialog.querySelector('#custom-board-fg').value;
            ThemeManager.saveCustomTheme(themeToEdit);
            ThemeManager.setTheme(themeToEdit, true);
            remove();
            renderThemeLists(document.getElementById('theme-panel'));
            showMsg('Theme "'+escapeHtml(name)+'" saved & applied.', true);
        };
        renderPreview();
        function remove() { dialog.remove(); }
        function renderPreview() {
            // Collect latest values
            let colors = {};
            PIECE_TYPES.forEach(pt => {
                colors[pt] = dialog.querySelector(`#custom-color-${pt}`).value;
            });
            let boardBg = dialog.querySelector('#custom-board-bg').value;
            let boardFg = dialog.querySelector('#custom-board-fg').value;
            let theme = {colors, boardBg, boardFg};
            dialog.querySelector('#theme-editor-preview').innerHTML = getBoardPreviewHtml(colors, boardBg, boardFg);
        }
    }
    function getBoardPreviewHtml(colors, boardBg, boardFg) {
        // Fake 4x4 grid with one block of each color
        // Use inline SVG
        let svg = `<svg width="104" height="104" style="background:${boardBg};border-radius:5px" viewBox="0 0 104 104">`;
        PIECE_TYPES.forEach((t, idx) => {
            let col = idx%3, row = Math.floor(idx/3);
            svg += `<rect x="${12+col*27}" y="${18+row*34}" width="20" height="20" rx="5" fill="${colors[t]}" stroke="${boardFg}" stroke-width="2"/>`;
        });
        svg += `<rect x="4" y="4" width="96" height="96" fill="none" stroke="${boardFg}" stroke-width="3" rx="11"/>`;
        svg += '</svg>';
        return `<div class="theme-preview-board">${svg}</div>`;
    }
    function openThemeImportModal() {
        let dialog = document.getElementById('theme-import-modal');
        if (dialog) dialog.remove();
        dialog = document.createElement('div');
        dialog.id = 'theme-import-modal';
        dialog.style.position = 'fixed';
        dialog.style.zIndex = 301;
        dialog.style.left = '50%';
        dialog.style.top = '50%';
        dialog.style.transform = 'translate(-50%, -50%)';
        dialog.style.background = '#212533';
        dialog.style.color = '#fff';
        dialog.style.padding = '27px 30px 20px 30px';
        dialog.style.borderRadius = '13px';
        dialog.style.boxShadow = '0 2px 32px #1118';
        dialog.innerHTML = `
            <div><h3>Import Theme</h3></div>
            <textarea id="theme-import-area" rows="7" cols="37" style="width:100%;max-width:315px;resize:vertical;"></textarea>
            <div style="margin-top:9px;text-align:right;">
                <button id="cancel-import">Cancel</button>
                <button id="apply-import">Import</button>
            </div>
            <div id="theme-import-msg" style="min-height:18px;margin-top:2px;color:#ffe88c;font-size:0.97em;"></div>
        `;
        document.body.appendChild(dialog);
        dialog.querySelector('#cancel-import').onclick = function() { dialog.remove(); };
        dialog.querySelector('#apply-import').onclick = function() {
            const json = dialog.querySelector('#theme-import-area').value.trim();
            const result = ThemeManager.importThemeFromJSON(json);
            if (result.ok) {
                renderThemeLists(document.getElementById('theme-panel'));
                showMsg('Theme imported!','success');
                dialog.remove();
            } else {
                dialog.querySelector('#theme-import-msg').textContent = result.error || 'Invalid theme!';
            }
        };
    }
    // Automatically inject theme UI after page load
    if (typeof window !== 'undefined' && document.readyState !== 'loading') {
        setTimeout(createThemePanel, 100);
    } else if (typeof window !== 'undefined') {
        window.addEventListener('DOMContentLoaded', function() {
            setTimeout(createThemePanel, 300);
        });
    }
    // Live theme preview hook for renderer/test
    ThemeManager.getPreviewTheme = function() {
        // Used by renderer
        return this._current;
    };
    return ThemeManager;
}));
