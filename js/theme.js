// theme.js
(function(global){
// Preset themes
const PRESET_THEMES = {
    Classic: {
        name: 'Classic',
        boardBg: '#000',
        boardFg: '#fff',
        pieces: {
            I: '#00ffff',
            O: '#ffff00',
            T: '#ff00ff',
            S: '#00ff00',
            Z: '#ff0000',
            J: '#0000ff',
            L: '#ffa500'
        }
    },
    Neon: {
        name: 'Neon',
        boardBg: '#141d27',
        boardFg: '#32ffaf',
        pieces: {
            I: '#38f3ff',
            O: '#ffe93a',
            T: '#ff67e6',
            S: '#5cff64',
            Z: '#ff5c5c',
            J: '#4355ff',
            L: '#ff8a36'
        }
    },
    Pastel: {
        name: 'Pastel',
        boardBg: '#f3f2f7',
        boardFg: '#ea9cda',
        pieces: {
            I: '#a5cfd7',
            O: '#fffda1',
            T: '#dfbffb',
            S: '#b3ffc6',
            Z: '#ffabab',
            J: '#bbd0ff',
            L: '#ffd6a5'
        }
    },
    Retro: {
        name: 'Retro',
        boardBg: '#232323',
        boardFg: '#ffff00',
        pieces: {
            I: '#31b1bc',
            O: '#ffe900',
            T: '#a867bc',
            S: '#85e900',
            Z: '#e90029',
            J: '#3149bc',
            L: '#e99700'
        }
    },
    Monochrome: {
        name: 'Monochrome',
        boardBg: '#111',
        boardFg: '#ccc',
        pieces: {
            I: '#fff',
            O: '#bbb',
            T: '#888',
            S: '#555',
            Z: '#333',
            J: '#222',
            L: '#999'
        }
    }
};
function getDefaultTheme() {
    return JSON.parse(JSON.stringify(PRESET_THEMES.Classic));
}
// Utility
function getThemeFromLocalStorage() {
    try {
        let saved = localStorage.getItem('tetrisTheme');
        if (!saved) return null;
        let theme = JSON.parse(saved);
        return theme;
    } catch(e) { return null; }
}
function saveThemeToLocalStorage(theme) {
    localStorage.setItem('tetrisTheme', JSON.stringify(theme));
}
function importThemeJSON(json) {
    try {
        let theme = JSON.parse(json);
        if (!theme || !theme.pieces) throw 'Invalid';
        return theme;
    } catch(e) { return null; }
}
function exportThemeJSON(theme) {
    return JSON.stringify(theme, null, 2);
}
const CURRENT_THEME = {
    theme: getThemeFromLocalStorage() || getDefaultTheme(),
    currentTheme: function() { return this.theme; },
    setTheme: function(themeObj) {
        this.theme = themeObj;
        saveThemeToLocalStorage(themeObj);
        if (typeof document !== 'undefined') {
            document.body.style.background = themeObj.boardBg || '#000';
        }
    },
    resetTheme: function() {
        this.theme = getDefaultTheme();
        saveThemeToLocalStorage(this.theme);
        if (typeof document !== 'undefined') {
            document.body.style.background = this.theme.boardBg || '#000';
        }
    }
};
// UI rendering
function renderThemeGallery(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '<h3>Themes</h3>';
    let html = '<div class="theme-gallery">';
    Object.keys(PRESET_THEMES).forEach(name=>{
        const t = PRESET_THEMES[name];
        html += `<div class="theme-thumb" data-theme="${name}" style="background:${t.boardBg};border:2px solid ${t.boardFg}">
            <div class="piece-preview">`;
        Object.keys(t.pieces).forEach(pt=>{
            html += `<span class="piece-block" style="background:${t.pieces[pt]}" title="${pt}"></span>`;
        });
        html += `</div><span class="theme-name">${name}</span></div>`;
    });
    html += '</div>';
    container.innerHTML += html;
    // Event listeners
    Array.from(container.querySelectorAll('.theme-thumb')).forEach(thumb=>{
        thumb.addEventListener('click',function(){
            const name = this.getAttribute('data-theme');
            CURRENT_THEME.setTheme(JSON.parse(JSON.stringify(PRESET_THEMES[name])));
            if (typeof window !== 'undefined' && window.Renderer && window.renderer) {
                window.renderer.drawGrid();
                window.renderer.drawPiece();
            }
            renderLivePreview('theme-preview-board');
        });
    });
}
function renderColorPicker(containerId) {
    const pieces = ['I','O','T','S','Z','J','L'];
    let theme = CURRENT_THEME.currentTheme();
    const container = document.getElementById(containerId);
    if (!container) return;
    let html = '<h3>Custom Colors</h3>';
    html += '<div class="color-settings">';
    pieces.forEach(pt=>{
        html += `<label>${pt}: <input type="color" value="${theme.pieces[pt]}" data-piece="${pt}" /></label>`;
    });
    html += `<label>Board BG: <input type="color" value="${theme.boardBg}" data-field="boardBg" /></label>`;
    html += `<label>Board FG: <input type="color" value="${theme.boardFg}" data-field="boardFg" /></label>`;
    html += '</div>';
    container.innerHTML = html;
    // Listeners
    Array.from(container.querySelectorAll('input[type=color]')).forEach(input=>{
        input.addEventListener('input',function(){
            let piece = this.getAttribute('data-piece');
            let field = this.getAttribute('data-field');
            let val = this.value;
            let theme = CURRENT_THEME.currentTheme();
            if (piece) theme.pieces[piece] = val;
            if (field) theme[field] = val;
            CURRENT_THEME.setTheme(theme);
            renderLivePreview('theme-preview-board');
            if (typeof window !== 'undefined' && window.Renderer && window.renderer) {
                window.renderer.drawGrid();
                window.renderer.drawPiece();
            }
        });
    });
}
function renderLivePreview(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    let ctx = canvas.getContext('2d');
    let theme = CURRENT_THEME.currentTheme();
    // Draw preview board bg
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = theme.boardBg || '#000';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    // Draw preview pieces
    const pieces = ['I','O','T','S','Z','J','L'];
    pieces.forEach((pt,i)=>{
        ctx.fillStyle = theme.pieces[pt];
        // Draw 2x2 blocks per piece, staggered
        ctx.fillRect(10+i*38,28,26,26);
        ctx.strokeStyle = theme.boardFg;
        ctx.strokeRect(10+i*38,28,26,26);
    });
    ctx.strokeStyle = theme.boardFg;
    ctx.lineWidth = 3;
    ctx.strokeRect(4,4,canvas.width-8,canvas.height-8);
}
function setupThemePanel() {
    // Create theme panel if doesn't exist
    let panel = document.getElementById('theme-panel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'theme-panel';
        panel.className = 'theme-panel';
        document.body.appendChild(panel);
    }
    panel.innerHTML = `
        <div style="margin-bottom:10px">
            <button id="reset-theme-btn">Reset to Default</button>
            <button id="export-theme-btn">Export JSON</button>
            <button id="import-theme-btn">Import JSON</button>
            <button id="share-theme-btn">Share Theme Code</button>
        </div>
        <div id="theme-gallery"></div>
        <div id="color-picker"></div>
        <div style="margin:9px 0">Live Preview:</div>
        <canvas id="theme-preview-board" width="310" height="60" style="border-radius:6px;border:1px solid #ccc;background:#111"></canvas>
        <div id="import-modal" style="display:none;"></div>
        <div id="share-modal" style="display:none;"></div>
    `;
    renderThemeGallery('theme-gallery');
    renderColorPicker('color-picker');
    renderLivePreview('theme-preview-board');
    // Event listeners
    document.getElementById('reset-theme-btn').onclick = function() {
        CURRENT_THEME.resetTheme();
        renderColorPicker('color-picker');
        renderLivePreview('theme-preview-board');
        if (typeof window !== 'undefined' && window.Renderer && window.renderer) {
            window.renderer.drawGrid();
            window.renderer.drawPiece();
        }
    };
    document.getElementById('export-theme-btn').onclick = function() {
        let json = exportThemeJSON(CURRENT_THEME.currentTheme());
        let modal = document.getElementById('share-modal');
        modal.style.display = '';
        modal.innerHTML = `<div><b>Export Theme JSON:</b><br/><textarea style="width:99%;height:80px;">${json}</textarea><br/><button onclick="document.getElementById('share-modal').style.display='none'">Close</button></div>`;
    };
    document.getElementById('import-theme-btn').onclick = function() {
        let modal = document.getElementById('import-modal');
        modal.style.display = '';
        modal.innerHTML = `<div><b>Import Theme JSON:</b><br/><textarea id="import-json" style="width:99%;height:80px;"></textarea><br/><button id="import-confirm-btn">Import</button> <button onclick="document.getElementById('import-modal').style.display='none'">Cancel</button></div>`;
        document.getElementById('import-confirm-btn').onclick = function() {
            let val = document.getElementById('import-json').value;
            let theme = importThemeJSON(val);
            if (theme) {
                CURRENT_THEME.setTheme(theme);
                renderColorPicker('color-picker');
                renderLivePreview('theme-preview-board');
                document.getElementById('import-modal').style.display = 'none';
                if (typeof window !== 'undefined' && window.Renderer && window.renderer) {
                    window.renderer.drawGrid();
                    window.renderer.drawPiece();
                }
            } else {
                alert('Invalid theme JSON');
            }
        };
    };
    document.getElementById('share-theme-btn').onclick = function() {
        let json = exportThemeJSON(CURRENT_THEME.currentTheme());
        let code = btoa(json);
        let modal = document.getElementById('share-modal');
        modal.style.display = '';
        modal.innerHTML = `<div><b>Theme Share Code:</b><br/><input style="width:99%;" value="${code}"><br/><button onclick="document.getElementById('share-modal').style.display='none'">Close</button></div>`;
    };
}
if (typeof window !== 'undefined') {
    global.TetrisTheme = CURRENT_THEME;
    global.setupThemePanel = setupThemePanel;
}
if (typeof module !== 'undefined' && module.exports) module.exports = {
    PRESET_THEMES,
    CURRENT_THEME,
    setupThemePanel
};
})(typeof window !== 'undefined' ? window : global);
