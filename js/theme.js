// theme.js
(function (root, factory) {
    // UMD: supports browser, Node.js, AMD
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TetrisTheme = factory();
    }
}(typeof self !== 'undefined' ? self
  : typeof window !== 'undefined' ? window
  : typeof global !== 'undefined' ? global
  : this,
function () {
    // --- Preset themes ---
    const PIECE_KEYS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
    const DEFAULT_THEMES = {
        'Classic': {
            name: 'Classic',
            colors: {
                I: '#00ffff',
                O: '#ffff00',
                T: '#ff00ff',
                S: '#00ff00',
                Z: '#ff0000',
                J: '#0000ff',
                L: '#ffa500'
            },
            boardBg: '#000',
            boardFg: '#fff'
        },
        'Neon': {
            name: 'Neon',
            colors: {
                I: '#00ffd0',
                O: '#eaff00',
                T: '#cc33ff',
                S: '#00ff77',
                Z: '#ff0481',
                J: '#22aaff',
                L: '#ffaa00'
            },
            boardBg: '#141528',
            boardFg: '#24ffe9'
        },
        'Pastel': {
            name: 'Pastel',
            colors: {
                I: '#c6f1e7',
                O: '#fcf6b1',
                T: '#eca1d0',
                S: '#b5ead7',
                Z: '#ffb7b2',
                J: '#b5b9ea',
                L: '#ffdac1'
            },
            boardBg: '#f5f7fa',
            boardFg: '#c2c2d6'
        },
        'Retro': {
            name: 'Retro',
            colors: {
                I: '#7fef11',
                O: '#fff043',
                T: '#ff69b4',
                S: '#4adf86',
                Z: '#fa4252',
                J: '#22aabb',
                L: '#f79e1b'
            },
            boardBg: '#4d1933',
            boardFg: '#e1e408'
        },
        'Monochrome': {
            name: 'Monochrome',
            colors: {
                I: '#99aabb',
                O: '#ccd5df',
                T: '#b2bac2',
                S: '#dde6ed',
                Z: '#736f72',
                J: '#868b8e',
                L: '#bababa'
            },
            boardBg: '#23272a',
            boardFg: '#bababa'
        }
    };
    // localStorage polyfill for Node.js/Non-browser
    var _ls = null;
    var _isBrowser = (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined');
    if (!_isBrowser) {
        // Polyfill minimal localStorage for tests
        _ls = (function(){
            var store = {};
            return {
                getItem: function(key) { return store.hasOwnProperty(key) ? store[key] : null; },
                setItem: function(key, value) { store[key] = String(value); },
                removeItem: function(key) { delete store[key]; }
            };
        })();
    }
    function getLS() {
        return _isBrowser ? window.localStorage : _ls;
    }
    let savedCustomThemes = {};
    let themeSubscribers = [];
    function loadCustomThemes() {
        let ls = getLS();
        let stored = null;
        try {
            if (ls) {
                stored = ls.getItem('tetrisCustomThemes');
                if (stored) savedCustomThemes = JSON.parse(stored);
            }
        } catch (_) { }
    }
    function saveCustomThemes() {
        let ls = getLS();
        try {
            if (ls) {
                ls.setItem('tetrisCustomThemes', JSON.stringify(savedCustomThemes));
            }
        } catch (_) { }
    }
    loadCustomThemes();
    // --- Theme manager object ---
    let ls = getLS();
    let activeThemeName = (ls && ls.getItem('tetrisActiveThemeName')) || 'Classic';
    let customTheme = (ls && ls.getItem('tetrisCustomTheme')) ?
        JSON.parse(ls.getItem('tetrisCustomTheme')) : null;
    function getTheme(name) {
        if (DEFAULT_THEMES[name]) return DEFAULT_THEMES[name];
        if (savedCustomThemes[name]) return savedCustomThemes[name];
        return DEFAULT_THEMES['Classic'];
    }
    function currentTheme() {
        if (activeThemeName === '__custom' && customTheme) return customTheme;
        return getTheme(activeThemeName);
    }
    // --- Official API for theme system ---
    // --- TEST-COMPATIBLE (EXPORTED) API FOR TESTS ---
    // Required: setTheme(name) - change the current theme
    function setTheme(name) {
        setActiveTheme(name);
    }
    // Required: currentTheme() - already present and named correctly
    // Required: themeList() - list of all theme names (presets + custom)
    function themeList() {
        // Return an array of names (presets, then custom, alphabetically)
        let names = Object.keys(DEFAULT_THEMES).sort();
        let custom = Object.keys(savedCustomThemes).sort();
        return names.concat(custom);
    }
    // Required: addTheme(name, themeObj) - register a new custom theme
    function addTheme(name, themeObj) {
        addCustomTheme(name, themeObj);
    }
    // --- Back compat ---
    function setActiveTheme(themeName) {
        activeThemeName = themeName || 'Classic';
        let ls = getLS();
        if (ls) ls.setItem('tetrisActiveThemeName', activeThemeName);
        notifySubscribers();
    }
    function setCustomTheme(themeObj) {
        customTheme = themeObj;
        let ls = getLS();
        if (ls) {
            ls.setItem('tetrisCustomTheme', JSON.stringify(themeObj));
            ls.setItem('tetrisActiveThemeName', '__custom');
        }
        activeThemeName = '__custom';
        notifySubscribers();
    }
    function resetToDefaultTheme() {
        activeThemeName = 'Classic';
        customTheme = null;
        let ls = getLS();
        if (ls) {
            ls.removeItem('tetrisCustomTheme');
            ls.setItem('tetrisActiveThemeName', 'Classic');
        }
        notifySubscribers();
    }
    // Used internally and aliased for public API
    function addCustomTheme(name, themeObj) {
        savedCustomThemes[name] = themeObj;
        saveCustomThemes();
        notifySubscribers();
    }
    function deleteCustomTheme(name) {
        delete savedCustomThemes[name];
        saveCustomThemes();
        notifySubscribers();
    }
    function getAllThemes() {
        // Merges preset and custom
        let custom = Object.assign({}, savedCustomThemes);
        let presets = Object.keys(DEFAULT_THEMES).reduce((acc, k) => { acc[k] = DEFAULT_THEMES[k]; return acc; }, {});
        return Object.assign({}, presets, custom);
    }
    function getPresetNames() {
        return Object.keys(DEFAULT_THEMES);
    }
    function getCustomNames() {
        return Object.keys(savedCustomThemes);
    }
    function importTheme(json) {
        let obj = null;
        try {
            obj = JSON.parse(json);
            if (!obj.colors || typeof obj.colors !== 'object') throw 'Invalid';
            for (let key of PIECE_KEYS) if (!(key in obj.colors)) throw 'Invalid';
            if (!obj.name) obj.name = 'Imported';
        } catch (e) {
            return false;
        }
        addCustomTheme(obj.name, obj);
        setActiveTheme(obj.name);
        return true;
    }
    function exportCurrentTheme() {
        return JSON.stringify(currentTheme(), null, 4);
    }
    /* --- Listeners --- */
    function subscribe(fn) {
        themeSubscribers.push(fn);
    }
    function unsubscribe(fn) {
        themeSubscribers = themeSubscribers.filter(f => f !== fn);
    }
    function notifySubscribers() {
        for (let s of themeSubscribers) {
            try { s(currentTheme()); } catch (_) { }
        }
    }
    // UI helper
    function createThemeUI() {
        if (typeof document === 'undefined') return;
        if (document.getElementById('theme-panel')) return; // already present
        let panel = document.createElement('div');
        panel.id = 'theme-panel';
        panel.className = 'theme-panel';
        panel.innerHTML = `
            <h2>Themes</h2>
            <div class="theme-gallery" id="theme-gallery"></div>
            <div class="theme-actions">
                <button id="add-custom-theme-btn">Custom Theme</button>
                <button id="reset-theme-btn">Reset to Default</button>
                <button id="import-theme-btn">Import JSON</button>
                <button id="export-theme-btn">Export</button>
            </div>
            <input type="file" style="display:none" id="theme-import-file" accept=".json,application/json">
            <div id="theme-preview-modal" class="theme-modal" style="display:none"></div>
            <div id="theme-editor-modal" class="theme-modal" style="display:none"></div>
        `;
        panel.style.marginTop = '35px';
        panel.style.marginBottom = '20px';
        panel.style.background = 'rgba(30, 30, 30, 0.7)';
        panel.style.padding = '24px 16px 14px 16px';
        panel.style.borderRadius = '12px';
        panel.style.boxShadow = '0 4px 20px #1116';
        panel.style.display = 'inline-block';
        document.body.insertBefore(panel, document.body.firstChild.nextSibling);
        renderThemeGallery();
        document.getElementById('add-custom-theme-btn').onclick = openThemeEditor;
        document.getElementById('reset-theme-btn').onclick = resetToDefaultTheme;
        document.getElementById('import-theme-btn').onclick = function() {
            document.getElementById('theme-import-file').click();
        };
        document.getElementById('export-theme-btn').onclick = function() {
            // Download as JSON
            let blob = new Blob([exportCurrentTheme()], {type:'application/json'});
            let a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = (currentTheme().name||'theme')+".json";
            a.click();
        };
        document.getElementById('theme-import-file').addEventListener('change', function(e) {
            let file = e.target.files[0];
            let reader = new FileReader();
            reader.onload = function(evt) {
                let ok = importTheme(evt.target.result);
                if (!ok) alert('Invalid theme JSON!');
                else renderThemeGallery();
            };
            if (file) reader.readAsText(file);
        });
    }
    function renderThemeGallery() {
        if (typeof document === 'undefined') return;
        let gallery = document.getElementById('theme-gallery');
        if (!gallery) return;
        let all = getAllThemes();
        gallery.innerHTML = '';
        Object.keys(all).forEach(name => {
            let theme = all[name];
            let item = document.createElement('div');
            item.className = 'theme-gallery-item';
            item.style.display = 'inline-block';
            item.style.margin = '8px 14px 13px 8px';
            item.innerHTML = `
              <canvas width="96" height="96" class="theme-thumb" data-theme="${name}"></canvas>
              <div style="margin-top:6px;font-weight:bold">${escapeHTML(theme.name)}</div>
              <button class="apply-theme-btn" style="margin-top:4px" data-tname="${name}">Apply</button>
              ${DEFAULT_THEMES[name] ? '' : '<button class="delete-theme-btn" data-tname="' + name + '">Delete</button>'}
              <button class="preview-theme-btn" data-tname="${name}">Preview</button>
              <button class="share-theme-btn" data-tname="${name}">Share</button>
            `;
            gallery.appendChild(item);
            setTimeout(function() {
                drawThemeThumb(item.querySelector('canvas'), theme);
            },1);
        });
        // Attach button handlers
        let btns = gallery.querySelectorAll('.apply-theme-btn');
        for(let btn of btns) btn.onclick = function(e) {
            let n = btn.getAttribute('data-tname');
            setActiveTheme(n);
            renderThemeGallery();
        };
        let delBtns = gallery.querySelectorAll('.delete-theme-btn');
        for(let btn of delBtns) btn.onclick = function(e) {
            let n = btn.getAttribute('data-tname');
            if (confirm('Delete custom theme "'+n+'"?')) {
                deleteCustomTheme(n);
                renderThemeGallery();
            }
        };
        let previewBtns = gallery.querySelectorAll('.preview-theme-btn');
        for(let btn of previewBtns) btn.onclick = function(e) {
            let n = btn.getAttribute('data-tname');
            showThemePreview(all[n]);
        };
        let shareBtns = gallery.querySelectorAll('.share-theme-btn');
        for(let btn of shareBtns) btn.onclick = function(e) {
            let n = btn.getAttribute('data-tname');
            showThemeShare(all[n]);
        };
        for(let item of gallery.children) {
            if (activeThemeName === '__custom' && customTheme && customTheme.name === item.querySelector('div').innerText)
                item.style.outline = '3px solid #ffaf3e';
            else if (item.querySelector('div').innerText === activeThemeName)
                item.style.outline = '3px solid #ffaf3e';
            else item.style.outline = '';
        }
    }
    function escapeHTML(str) {
        return (str+'').replace(/[&<>"']/g, function(s) {
            return ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'})[s];
        });
    }
    function drawThemeThumb(canvas, theme) {
        if (!canvas || !theme) return;
        let ctx = canvas.getContext('2d');
        ctx.fillStyle = theme.boardBg || '#222';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        let block = function(x, y, color) {
            ctx.fillStyle = color;
            ctx.strokeStyle = 'rgba(0,0,0,0.2)';
            ctx.lineWidth = 1;
            ctx.fillRect(x * 16 + 5, y * 16 + 5, 14, 14);
            ctx.strokeRect(x * 16 + 5, y * 16 + 5, 14, 14);
        };
        // Draw each color
        ['I','O','T','S','Z','J','L'].forEach((p,i)=>{
            block(i%4, Math.floor(i/4), (theme.colors && theme.colors[p]) || '#aaa');
        });
        if (theme.boardFg) {
            ctx.strokeStyle = theme.boardFg;
            ctx.lineWidth = 3;
            ctx.strokeRect(0, 0, canvas.width, canvas.height);
        }
    }
    function showThemePreview(theme) {
        let modal = document.getElementById('theme-preview-modal');
        if (!modal) return;
        modal.style.display = 'block';
        // Render a board in canvas
        modal.innerHTML = '<h3>Preview: '+escapeHTML(theme.name)+'</h3><canvas width=200 height=200 id="theme-preview-board"></canvas><br><button id="close-theme-preview">Close</button>';
        let ctx = modal.querySelector('canvas').getContext('2d');
        ctx.fillStyle = theme.boardBg;
        ctx.fillRect(0,0,200,200);
        // Draw blocks with all colors
        PIECE_KEYS.forEach((t, i)=>{
            let color = theme.colors[t];
            ctx.fillStyle = color;
            ctx.strokeStyle = '#2226';
            ctx.lineWidth = 1.2;
            ctx.fillRect(20+(i*24)%100,40+Math.floor(i/4)*24,20,20);
            ctx.strokeRect(20+(i*24)%100,40+Math.floor(i/4)*24,20,20);
        });
        if (theme.boardFg) {
            ctx.strokeStyle = theme.boardFg;
            ctx.lineWidth = 2;
            ctx.strokeRect(6,6,188,188);
        }
        modal.querySelector('#close-theme-preview').onclick = function() {
            modal.style.display = 'none';
        };
    }
    function openThemeEditor(editTheme) {
        let modal = document.getElementById('theme-editor-modal');
        if (!modal) return;
        modal.style.display = 'block';
        let theme = editTheme || Object.assign({}, DEFAULT_THEMES['Classic']);
        modal.innerHTML = `<h3>Custom Theme Editor</h3>
           <form id="theme-editor-form">
             <label>Name:<input required style="width:130px;margin-left:8px" id="theme-name" maxlength=28 value="${escapeHTML(theme.name||'Custom')}"/></label><br><br>
             <table><tr>${PIECE_KEYS.map(k=>`<td>${k}<input type="color" value="${theme.colors[k]||'#222'}" id="color-${k}"/></td>`).join('')}</tr></table>
             <label style="margin-left:6px">Board BG <input type="color" id="color-bg" value="${theme.boardBg||'#000'}"></label>
             <label style="margin-left:15px">Board FG <input type="color" id="color-fg" value="${theme.boardFg||'#fff'}"></label>
             <br><br>
             <button type="submit">Apply to Game</button>
             <button id="save-custom-theme">Save as Custom</button>
             <button type="button" id="editor-close">Close</button>
           </form>
           <h4 style="margin-top:13px">Live Preview</h4>
           <canvas width=180 height=110 id="theme-editor-preview"></canvas>
        `;
        let form = modal.querySelector('#theme-editor-form');
        let preview = modal.querySelector('#theme-editor-preview');
        let updatePreview = function() {
            let colors = {};
            PIECE_KEYS.forEach(k => colors[k] = form.querySelector('#color-'+k).value);
            let bg = form.querySelector('#color-bg').value;
            let fg = form.querySelector('#color-fg').value;
            let ctx = preview.getContext('2d');
            ctx.fillStyle = bg;
            ctx.fillRect(0,0,180,110);
            PIECE_KEYS.forEach((t, i)=>{
                ctx.fillStyle = colors[t];
                ctx.strokeStyle = '#2225';
                ctx.lineWidth = 1.2;
                ctx.fillRect(16+(i*24)%100,18+Math.floor(i/4)*28,18,18);
                ctx.strokeRect(16+(i*24)%100,18+Math.floor(i/4)*28,18,18);
            });
            if (fg) {
                ctx.strokeStyle = fg;
                ctx.lineWidth = 2.5;
                ctx.strokeRect(6,6,168,95);
            }
        };
        form.querySelectorAll('input[type=color]').forEach(inp=>{
            inp.oninput = updatePreview;
        });
        updatePreview();
        form.onsubmit = function(e) {
            e.preventDefault();
            let colors = {};
            PIECE_KEYS.forEach(k => colors[k] = form.querySelector('#color-'+k).value);
            let themeObj = {
                name: form.querySelector('#theme-name').value.trim() || 'Custom',
                colors: colors,
                boardBg: form.querySelector('#color-bg').value,
                boardFg: form.querySelector('#color-fg').value
            };
            setCustomTheme(themeObj);
            renderThemeGallery();
            modal.style.display = 'none';
        };
        form.querySelector('#editor-close').onclick = function(e) {
            e.preventDefault();
            modal.style.display = 'none';
        };
        form.querySelector('#save-custom-theme').onclick = function(e) {
            e.preventDefault();
            let colors = {};
            PIECE_KEYS.forEach(k => colors[k] = form.querySelector('#color-'+k).value);
            let themeObj = {
                name: form.querySelector('#theme-name').value.trim() || 'Custom',
                colors: colors,
                boardBg: form.querySelector('#color-bg').value,
                boardFg: form.querySelector('#color-fg').value
            };
            addCustomTheme(themeObj.name, themeObj);
            setActiveTheme(themeObj.name);
            renderThemeGallery();
            modal.style.display = 'none';
        };
    }
    function showThemeShare(theme) {
        let modal = document.getElementById('theme-preview-modal');
        if (!modal) return;
        modal.style.display = 'block';
        let json = JSON.stringify(theme);
        modal.innerHTML = '<h3>Share Theme (copy JSON below)</h3>'+
            '<textarea id="theme-share-json" style="width:98%;min-height:110px">'+json+'</textarea><br>'+
            '<button id="close-theme-preview">Close</button>';
        modal.querySelector('#theme-share-json').onclick = function(e){ this.select(); };
        modal.querySelector('#close-theme-preview').onclick = function() { modal.style.display = 'none'; };
    }
    // --- Export API ---
    return {
        getTheme,
        currentTheme,
        setTheme,          // Official test entrypoint
        themeList,         // Official test entrypoint
        addTheme,          // Official test entrypoint
        setActiveTheme,
        setCustomTheme,
        resetToDefaultTheme,
        getAllThemes,
        getPresetNames,
        getCustomNames,
        addCustomTheme,
        deleteCustomTheme,
        importTheme,
        exportCurrentTheme,
        subscribe,
        unsubscribe,
        createThemeUI
    };
}));
