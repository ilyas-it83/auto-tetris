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
    const PRESET_THEMES = {
        "Classic": {
            name: "Classic",
            boardBg: "#0c0c0c",
            boardFg: "#fff",
            pieces: {
                I: "#00f0f0",
                O: "#f8dd32",
                T: "#bb44ce",
                S: "#3ee55b",
                Z: "#e4383e",
                J: "#3b55e4",
                L: "#f7b54b"
            }
        },
        "Neon": {
            name: "Neon",
            boardBg: "#181229",
            boardFg: "#0ff",
            pieces: {
                I: "#00ffff",
                O: "#ffff00",
                T: "#e072ff",
                S: "#39ff14",
                Z: "#ff3131",
                J: "#409fff",
                L: "#ffe156"
            }
        },
        "Pastel": {
            name: "Pastel",
            boardBg: "#f3f3fa",
            boardFg: "#b1a7c7",
            pieces: {
                I: "#a7e8f7",
                O: "#fff3a3",
                T: "#d3acf7",
                S: "#ade7b5",
                Z: "#f7b7a3",
                J: "#a3b8f7",
                L: "#f7d2a3"
            }
        },
        "Retro": {
            name: "Retro",
            boardBg: "#252525",
            boardFg: "#0ffd9e",
            pieces: {
                I: "#fadb0f",
                O: "#ffae00",
                T: "#cc34ab",
                S: "#2fc46d",
                Z: "#ed2032",
                J: "#3487cc",
                L: "#ff7700"
            }
        },
        "Monochrome": {
            name: "Monochrome",
            boardBg: "#222",
            boardFg: "#e3e3e3",
            pieces: {
                I: "#bbb",
                O: "#e3e3e3",
                T: "#999",
                S: "#ccc",
                Z: "#888",
                J: "#eee",
                L: "#555"
            }
        }
    };
    const PIECE_TYPES = ["I", "O", "T", "S", "Z", "J", "L"];
    const LOCAL_KEY = 'tetris_theme_v1';
    function getDefaultThemeName() {
        return (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
            ? 'Classic' : 'Pastel';
    }
    function clone(obj) { return JSON.parse(JSON.stringify(obj)); }
    function themeIsValid(theme) {
        if (!theme || typeof theme !== 'object') return false;
        if (!theme.pieces) return false;
        for (let t of PIECE_TYPES) {
            if (!theme.pieces[t]) return false;
        }
        if (!theme.boardBg || !theme.boardFg) return false;
        return true;
    }
    let _theme = null;
    let _currentName = null;
    function loadThemeFromStorage() {
        try {
            const json = (typeof window !== 'undefined') ? window.localStorage.getItem(LOCAL_KEY) : null;
            if (!json) return null;
            const theme = JSON.parse(json);
            if (themeIsValid(theme)) return theme;
        } catch(e) {}
        return null;
    }
    function saveThemeToStorage(theme) {
        try {
            if (typeof window !== 'undefined') {
                window.localStorage.setItem(LOCAL_KEY, JSON.stringify(theme));
            }
        } catch(e) {}
    }
    function clearThemeStorage() {
        try {
            if (typeof window !== 'undefined') window.localStorage.removeItem(LOCAL_KEY);
        } catch(e) {}
    }
    function setTheme(themeObj, name) {
        if (!themeIsValid(themeObj)) return false;
        _theme = clone(themeObj);
        _currentName = name || (PRESET_THEMES[name] ? name : 'Custom');
        if (_currentName === 'Custom') saveThemeToStorage(_theme);
        if (_currentName !== 'Custom') clearThemeStorage();
        if (typeof document !== 'undefined') {
            document.body.style.background = _theme.boardBg.match(/^#([a-fA-F0-9]{3}|[a-fA-F0-9]{6})$/i) ? _theme.boardBg : document.body.style.background;
        }
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new Event('tetris-theme-changed'));
        }
        return true;
    }
    function currentTheme() {
        if (_theme) return _theme;
        const stored = loadThemeFromStorage();
        if (stored) {
            _theme = stored;
            _currentName = 'Custom';
            return _theme;
        }
        let fallback = PRESET_THEMES[getDefaultThemeName()] || PRESET_THEMES["Classic"];
        _theme = clone(fallback);
        _currentName = fallback.name;
        return _theme;
    }
    function currentThemeName() {
        return _currentName || getDefaultThemeName();
    }
    function openThemeModal() {
        if (typeof document === 'undefined') return;
        if (document.getElementById('theme-modal')) {
            document.getElementById('theme-modal').style.display = 'block';
            renderThemePreview('preview-theme', currentTheme());
            return;
        }
        const overlay = document.createElement('div');
        overlay.id = 'theme-modal';
        overlay.style.position = 'fixed';
        overlay.style.left = 0;
        overlay.style.top = 0;
        overlay.style.width = '100vw';
        overlay.style.height = '100vh';
        overlay.style.background = 'rgba(0,0,0,0.80)';
        overlay.style.zIndex = 1200;
        overlay.style.display = 'flex';
        overlay.style.alignItems = 'center';
        overlay.style.justifyContent = 'center';
        overlay.onclick = function(e) {
            if(e.target === overlay) overlay.style.display='none';
        };
        const box = document.createElement('div');
        box.style.background = '#181923';
        box.style.borderRadius = '10px';
        box.style.color = '#fff';
        box.style.width = '560px';
        box.style.maxWidth = '96vw';
        box.style.padding = '36px 24px 24px 24px';
        box.style.boxShadow = '0 10px 44px 4px #0006';
        box.style.position = 'relative';
        let closeBtn = document.createElement('button');
        closeBtn.innerHTML = '&times;';
        closeBtn.title = 'Close';
        closeBtn.style.position = 'absolute';
        closeBtn.style.top = '14px';
        closeBtn.style.right = '21px';
        closeBtn.style.fontSize = '2em';
        closeBtn.style.background = 'none';
        closeBtn.style.border = 'none';
        closeBtn.style.color = '#fff';
        closeBtn.style.cursor = 'pointer';
        closeBtn.onclick = (e) => {
            overlay.style.display = 'none';
            e.stopPropagation();
        };
        box.appendChild(closeBtn);
        let title = document.createElement('h2');
        title.innerText = 'Customize Theme';
        title.style.margin = 0;
        title.style.marginBottom = '12px';
        box.appendChild(title);
        let gallery = document.createElement('div');
        gallery.style.display = 'flex';
        gallery.style.flexWrap = 'wrap';
        gallery.style.gap = '12px';
        gallery.style.marginBottom = '20px';
        gallery.style.justifyContent = 'center';
        for (let themeName in PRESET_THEMES) {
            let preset = PRESET_THEMES[themeName];
            let thumb = document.createElement('div');
            thumb.className = 'theme-thumb';
            thumb.style.width = '60px';
            thumb.style.height = '60px';
            thumb.style.borderRadius = '10px';
            thumb.style.border = '3px solid #fff2';
            thumb.style.cursor = 'pointer';
            thumb.title = themeName;
            thumb.style.position = 'relative';
            thumb.style.overflow = 'hidden';
            renderThemePreviewCanvas(thumb, preset, 48, true);
            let n = document.createElement('div');
            n.innerText = themeName;
            n.style.fontSize = '0.85em';
            n.style.textAlign = 'center';
            n.style.color = '#fff9';
            n.style.marginTop = '2px';
            thumb.appendChild(n);
            gallery.appendChild(thumb);
            thumb.onclick = () => {
                renderThemePreview('preview-theme', preset);
                tempTheme = clone(preset);
                box.querySelectorAll('.theme-thumb').forEach(el=>el.style.borderColor = '#fff2');
                thumb.style.borderColor = '#0ff';
            };
        }
        box.appendChild(gallery);
        let previewLabel = document.createElement('div');
        previewLabel.innerText = "Preview:";
        previewLabel.style.margin = '16px 0 2px 0';
        box.appendChild(previewLabel);
        let preview = document.createElement('div');
        preview.id = 'preview-theme';
        preview.style.width = '152px';
        preview.style.height = '252px';
        preview.style.background = '#222';
        preview.style.margin = '0 auto 10px auto';
        preview.style.borderRadius = '6px';
        preview.style.border = '2px solid #fff3';
        preview.style.display = 'block';
        preview.style.position = 'relative';
        box.appendChild(preview);
        let customLabel = document.createElement('div');
        customLabel.innerText = "Custom Piece Colors:";
        customLabel.style.fontWeight = 'bold';
        customLabel.style.marginTop = '15px';
        box.appendChild(customLabel);
        let colorRow = document.createElement('div');
        colorRow.style.display = 'flex';
        colorRow.style.gap = '14px';
        colorRow.style.marginBottom = '12px';
        colorRow.style.flexWrap = 'wrap';
        let tempTheme = clone(currentTheme());
        PIECE_TYPES.forEach(type => {
            let label = document.createElement('label');
            label.innerText = type;
            label.style.display = 'flex';
            label.style.alignItems = 'center';
            label.style.gap = '4px';
            let input = document.createElement('input');
            input.type = 'color';
            input.value = toHex(tempTheme.pieces[type] || '#fff');
            input.style.width = '30px';
            input.style.height = '30px';
            input.style.borderRadius = '4px';
            input.style.border = 'none';
            input.style.background = '#222';
            input.oninput = function() {
                tempTheme.pieces[type] = input.value;
                renderThemePreview('preview-theme', tempTheme);
            };
            label.appendChild(input);
            colorRow.appendChild(label);
        });
        box.appendChild(colorRow);
        let boardColorLabel = document.createElement('div');
        boardColorLabel.innerText = 'Board Background:';
        boardColorLabel.style.marginTop = '6px';
        let inputBoardBg = document.createElement('input');
        inputBoardBg.type = 'color';
        inputBoardBg.value = toHex(tempTheme.boardBg);
        inputBoardBg.oninput = function() {
            tempTheme.boardBg = inputBoardBg.value;
            renderThemePreview('preview-theme', tempTheme);
        };
        boardColorLabel.appendChild(inputBoardBg);
        box.appendChild(boardColorLabel);
        let boardFgLabel = document.createElement('div');
        boardFgLabel.innerText = 'Board Border:';
        boardFgLabel.style.marginTop = '6px';
        let inputBoardFg = document.createElement('input');
        inputBoardFg.type = 'color';
        inputBoardFg.value = toHex(tempTheme.boardFg);
        inputBoardFg.oninput = function() {
            tempTheme.boardFg = inputBoardFg.value;
            renderThemePreview('preview-theme', tempTheme);
        };
        boardFgLabel.appendChild(inputBoardFg);
        box.appendChild(boardFgLabel);
        let btnRow = document.createElement('div');
        btnRow.style.display = 'flex';
        btnRow.style.justifyContent = 'space-between';
        btnRow.style.gap = '6px';
        btnRow.style.margin = '23px 0 0 0';
        let btnSave = document.createElement('button');
        btnSave.innerText = 'Apply';
        btnSave.style.background = 'linear-gradient(90deg,#43e97b 0%,#38f9d7 100%)';
        btnSave.style.border = 'none';
        btnSave.style.color = '#222';
        btnSave.style.padding = '8px 24px';
        btnSave.style.fontWeight = 'bold';
        btnSave.style.fontSize = '1.13em';
        btnSave.style.borderRadius = '6px';
        btnSave.onclick = function() {
            setTheme(tempTheme, 'Custom');
            overlay.style.display = 'none';
        };
        btnRow.appendChild(btnSave);
        let btnReset = document.createElement('button');
        btnReset.innerText = 'Reset to Default';
        btnReset.style.background = 'linear-gradient(90deg,#9747ff 0%,#4446fb 100%)';
        btnReset.style.color = '#fff';
        btnReset.style.border = 'none';
        btnReset.style.padding = '8px 18px';
        btnReset.style.borderRadius = '6px';
        btnReset.onclick = function() {
            let fallback = clone(PRESET_THEMES[getDefaultThemeName()] || PRESET_THEMES["Classic"]);
            tempTheme = fallback;
            renderThemePreview('preview-theme', fallback);
            colorRow.querySelectorAll('input[type=color]').forEach((inp,i) => inp.value = toHex(fallback.pieces[PIECE_TYPES[i]]) );
            inputBoardBg.value = toHex(fallback.boardBg);
            inputBoardFg.value = toHex(fallback.boardFg);
        };
        btnRow.appendChild(btnReset);
        let btnExport = document.createElement('button');
        btnExport.innerText = 'Export JSON';
        btnExport.style.background = 'linear-gradient(90deg,#ff90f7 0%,#fff6b7 100%)';
        btnExport.style.color = '#800d79';
        btnExport.style.border = 'none';
        btnExport.style.padding = '8px 18px';
        btnExport.style.borderRadius = '6px';
        btnExport.onclick = function() {
            let s = JSON.stringify(tempTheme, null, 2);
            let blob = new Blob([s], {type:'application/json'});
            let url = URL.createObjectURL(blob);
            let a = document.createElement('a');
            a.href = url;
            a.download = 'tetris-theme.json';
            document.body.appendChild(a);
            a.click();
            setTimeout(()=>{document.body.removeChild(a);},300);
        };
        btnRow.appendChild(btnExport);
        let btnImport = document.createElement('button');
        btnImport.innerText = 'Import JSON';
        btnImport.style.background = 'linear-gradient(90deg,#38c5ff 0%,#316fff 100%)';
        btnImport.style.color = '#fff';
        btnImport.style.border = 'none';
        btnImport.style.padding = '8px 18px';
        btnImport.style.borderRadius = '6px';
        btnImport.onclick = function() {
            let inp = document.createElement('input');
            inp.type = 'file';
            inp.accept = 'application/json,.json';
            inp.onchange = function(ev) {
                let file = ev.target.files[0];
                if (!file) return;
                let reader = new FileReader();
                reader.onload = function(e) {
                    try {
                        let imported = JSON.parse(e.target.result);
                        if (themeIsValid(imported)) {
                            tempTheme = clone(imported);
                            renderThemePreview('preview-theme', tempTheme);
                            colorRow.querySelectorAll('input[type=color]').forEach((inp,i) => inp.value = toHex(tempTheme.pieces[PIECE_TYPES[i]]) );
                            inputBoardBg.value = toHex(tempTheme.boardBg);
                            inputBoardFg.value = toHex(tempTheme.boardFg);
                        } else {
                            alert('Invalid theme JSON file.');
                        }
                    }catch(err){alert('Failed to import theme: ' + err);}
                };
                reader.readAsText(file);
            };
            inp.click();
        };
        btnRow.appendChild(btnImport);
        let btnShare = document.createElement('button');
        btnShare.innerText = 'Share Code';
        btnShare.style.background = 'linear-gradient(90deg,#20e2d7 0%,#f9fea5 100%)';
        btnShare.style.color = '#1b0057';
        btnShare.style.border = 'none';
        btnShare.style.padding = '8px 18px';
        btnShare.style.borderRadius = '6px';
        btnShare.onclick = function() {
            let encoded = btoa(unescape(encodeURIComponent(JSON.stringify(tempTheme))));
            window.prompt('Share this code (copy and send):', encoded);
        };
        btnRow.appendChild(btnShare);
        let btnImportCode = document.createElement('button');
        btnImportCode.innerText = 'Import Code';
        btnImportCode.style.background = 'linear-gradient(90deg,#8be4d8 0%,#ffecd2 100%)';
        btnImportCode.style.color = '#6614a0';
        btnImportCode.style.border = 'none';
        btnImportCode.style.padding = '8px 18px';
        btnImportCode.style.borderRadius = '6px';
        btnImportCode.onclick = function() {
            let code = window.prompt('Paste shared theme code here:');
            if (!code) return;
            try {
                let json = decodeURIComponent(escape(atob(code)));
                let imported = JSON.parse(json);
                if (themeIsValid(imported)) {
                    tempTheme = clone(imported);
                    renderThemePreview('preview-theme', tempTheme);
                    colorRow.querySelectorAll('input[type=color]').forEach((inp,i) => inp.value = toHex(tempTheme.pieces[PIECE_TYPES[i]]) );
                    inputBoardBg.value = toHex(tempTheme.boardBg);
                    inputBoardFg.value = toHex(tempTheme.boardFg);
                } else {
                    alert('Invalid code!');
                }
            }catch(e){ alert('Failed to import code: ' + e); }
        };
        btnRow.appendChild(btnImportCode);
        box.appendChild(btnRow);
        overlay.appendChild(box);
        document.body.appendChild(overlay);
        renderThemePreview('preview-theme', tempTheme);
    }
    function renderThemePreviewCanvas(container, theme, size, quick) {
        while(container.firstChild) container.removeChild(container.firstChild);
        let cv = document.createElement('canvas');
        cv.width = size;
        cv.height = size;
        let ctx = cv.getContext('2d');
        ctx.fillStyle = theme.boardBg;
        ctx.fillRect(0,0,size,size);
        const block = size/6;
        let colors = PIECE_TYPES.map(k=>theme.pieces[k]);
        for(let i=0;i<5;i++) {
            ctx.fillStyle = colors[i];
            ctx.fillRect(1 + (i%3)*block*1.5, 1 + Math.floor(i/3)*block*1.5, block, block);
            ctx.strokeStyle = theme.boardFg;
            ctx.strokeRect(1 + (i%3)*block*1.5, 1 + Math.floor(i/3)*block*1.5, block, block);
        }
        ctx.strokeStyle = theme.boardFg;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(0,0,size,size);
        cv.style.width = size+'px';
        cv.style.height = size+'px';
        cv.style.pointerEvents = 'none';
        container.appendChild(cv);
    }
    function renderThemePreview(previewId, theme) {
        let container = (typeof document !== 'undefined') ? document.getElementById(previewId) : null;
        if (!container) return;
        while(container.firstChild) container.removeChild(container.firstChild);
        let cv = document.createElement('canvas');
        const w = 120, h = 200;
        cv.width = w;
        cv.height = h;
        let ctx = cv.getContext('2d');
        ctx.fillStyle = theme.boardBg;
        ctx.fillRect(0,0,w,h);
        ctx.strokeStyle = theme.boardFg;
        ctx.lineWidth = 4;
        ctx.strokeRect(0,0,w,h);
        for(let i=0; i<5; i++) {
            ctx.fillStyle = theme.pieces[PIECE_TYPES[i]];
            ctx.strokeStyle = theme.boardFg;
            let bx = 2 + (i%3)*32;
            let by = 20 + Math.floor(i/3)*38;
            ctx.fillRect(bx, by, 26, 26);
            ctx.strokeRect(bx, by, 26, 26);
            ctx.fillStyle = 'rgba(255,255,255,0.07)';
            ctx.fillRect(bx+2, by+2, 8, 8);
        }
        container.appendChild(cv);
    }
    function toHex(str) {
        if (!str) return '#ffffff';
        if (str[0] === '#') return str;
        // Provide fallback for Node when no DOM
        if (typeof document === 'undefined') return '#ffffff';
        let ctx = document.createElement('canvas').getContext('2d');
        ctx.fillStyle = str;
        return ctx.fillStyle;
    }
    if (typeof document !== 'undefined') {
        window.addEventListener('DOMContentLoaded', function() {
            if (!document.getElementById('theme-btn')) {
                let panel = document.querySelector('.score-box') || document.querySelector('.controls');
                let themeBtn = document.createElement('button');
                themeBtn.id = 'theme-btn';
                themeBtn.innerText = 'Themes';
                themeBtn.style.marginTop = '10px';
                themeBtn.style.background = 'linear-gradient(90deg,#43e97b 0%,#38f9d7 100%)';
                themeBtn.style.color = '#1e2262';
                themeBtn.style.fontWeight = 'bold';
                themeBtn.onclick = openThemeModal;
                if (panel) panel.appendChild(themeBtn);
            }
        });
    }
    return {
        openThemeModal,
        setTheme,
        currentTheme,
        currentThemeName,
        PRESET_THEMES,
        PIECE_TYPES
    };
}));