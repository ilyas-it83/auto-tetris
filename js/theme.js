// theme.js
// Theme management for Tetris (custom colors, presets, import/export, preview, localStorage)
(function() {
const THEME_STORAGE_KEY = "tetris_custom_theme_v2";
const DEFAULT_THEME_KEY = "Classic";
const PIECE_TYPES = ["I","O","T","S","Z","J","L"];
const PIECE_LABELS = {
    I: "I", O: "O", T: "T", S: "S", Z: "Z", J: "J", L: "L"
};
const PRESET_THEMES = [
    {
        name: "Classic",
        colors: {I: "#00ffff", O: "#ffff00", T: "#ff00ff", S: "#00ff00", Z: "#ff0000", J: "#0000ff", L: "#ffa500"},
        board: "#000000",
        background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
    },
    {
        name: "Neon",
        colors: {I: "#32fff6", O: "#fff622", T: "#ee37fa", S: "#8aff70", Z: "#fe4299", J: "#44aaff", L: "#ffd56f"},
        board: "#1e0230",
        background: "linear-gradient(135deg, #3a006f 0%, #00ffee 100%)"
    },
    {
        name: "Pastel",
        colors: {I: "#76c7fc", O: "#fffcc7", T: "#e9a3ff", S: "#a7fca5", Z: "#ffaaa5", J: "#a5cfff", L: "#ffdba5"},
        board: "#f5f6fa",
        background: "linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)"
    },
    {
        name: "Retro",
        colors: {I: "#0effa6", O: "#fff200", T: "#f3035b", S: "#42e052", Z: "#ef391b", J: "#2562ff", L: "#ffaa21"},
        board: "#132629",
        background: "linear-gradient(135deg, #1b233a 0%, #403731 100%)"
    },
    {
        name: "Monochrome",
        colors: {I: "#ededed", O: "#aaaaaa", T: "#bababa", S: "#e6e6e6", Z: "#828282", J: "#cccccc", L: "#414141"},
        board: "#222",
        background: "#111"
    }
];
let themeState = {
    themes: PRESET_THEMES.map(x => Object.assign({}, x)),
    current: null, // {name, colors, board, background}
    mode: "preset", // or "custom"
    selectedPreset: 0,
    custom: null, // {colors:{...},board,background}
};
function getStoredTheme() {
    try {
        let json = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (!json) return null;
        let obj = JSON.parse(json);
        if (!obj.colors || !obj.board) return null;
        return obj;
    } catch(e) { return null; }
}
function saveCustomTheme(theme) {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme));
}
function applyTheme(theme, opts={background:true}) {
    // 1. Set game piece colors (global hook for game/renderer); 2. Set bg/board
    window.CURRENT_TETRIS_THEME = theme;
    let gameBg = theme.background || '#222';
    document.body.style.background = gameBg;
    // Custom event for renderer/game to update colors immediately
    document.dispatchEvent(new CustomEvent('tetris-theme-change', {detail: theme}));
}
function updateGamePiecesFromTheme(theme) {
    // Called by renderer.js or game.js when theme changes
    if (!window.game) return;
    for (let k of PIECE_TYPES) {
        if (window.game.pieces[k]) window.game.pieces[k].color = theme.colors[k];
    }
}
function updateRendererBoardColor(theme) {
    if (window.renderer) renderer.setBoardColor(theme.board);
}
function renderThemeGallery(div) {
    div.innerHTML = '';
    PRESET_THEMES.forEach((theme, i) => {
        let el = document.createElement('div');
        el.className = 'theme-gallery-item' + (themeState.mode==='preset'&&themeState.selectedPreset===i?' selected':'');
        el.tabIndex = 0;
        el.setAttribute('data-idx',i);
        // Mini preview row
        let preview = document.createElement('div');
        preview.className = 'theme-block-preview';
        PIECE_TYPES.forEach(p => {
            let blk = document.createElement('div');
            blk.className = 'theme-block';
            blk.style.background = theme.colors[p];
            blk.title = p;
            preview.appendChild(blk);
        });
        el.appendChild(preview);
        let lbl = document.createElement('span');
        lbl.className = 'gallery-label';
        lbl.innerText = theme.name;
        el.appendChild(lbl);
        el.onclick = () => selectPresetTheme(i);
        div.appendChild(el);
    });
}
function renderCustomThemeControls(div) {
    // Show color pickers for each piece and board, bg color, etc.
    div.innerHTML = '';
    let cTheme = themeState.custom;
    PIECE_TYPES.forEach(piece => {
        let row = document.createElement('div');
        row.className = 'theme-piece-picker-row';
        let label = document.createElement('span');
        label.className = 'theme-piece-label';
        label.innerText = piece;
        let color = document.createElement('input');
        color.type = 'color';
        color.value = cTheme.colors[piece];
        color.title = `Color for ${piece}`;
        color.oninput = e => {
            cTheme.colors[piece] = color.value;
            updateThemePreview();
        };
        row.appendChild(label);
        row.appendChild(color);
        div.appendChild(row);
    });
    // Board color
    let boardRow = document.createElement('div');
    boardRow.className = 'theme-piece-picker-row';
    let boardLabel = document.createElement('span');
    boardLabel.innerText = 'Board';
    let boardInput = document.createElement('input');
    boardInput.type = 'color';
    boardInput.value = cTheme.board;
    boardInput.title = 'Board Background';
    boardInput.oninput = e => {
        cTheme.board = boardInput.value;
        updateThemePreview();
    };
    boardRow.appendChild(boardLabel);
    boardRow.appendChild(boardInput);
    div.appendChild(boardRow);
    // Main background picker
    let bgRow = document.createElement('div');
    bgRow.className = 'theme-piece-picker-row';
    let bgLabel = document.createElement('span');
    bgLabel.innerText = 'Background';
    let bgInput = document.createElement('input');
    bgInput.type = 'color';
    // If background is not color, fall back to #000; else use color value
    let lastBgCol = /^#([a-fA-F0-9]{3,8})$/.test(cTheme.background) ? cTheme.background : '#000000';
    bgInput.value = lastBgCol;
    bgInput.title = 'Main Page Background';
    bgInput.oninput = e => {
        cTheme.background = bgInput.value;
        updateThemePreview();
    };
    bgRow.appendChild(bgLabel);
    bgRow.appendChild(bgInput);
    div.appendChild(bgRow);
}
function renderThemePreviewBoard(div, theme) {
    // Simple 4x2 demo with each piece
    div.innerHTML = '';
    let canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 48;
    div.appendChild(canvas);
    let ctx = canvas.getContext('2d');
    let box = 14; let margin = 4;
    ctx.fillStyle = theme.board || '#222';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    PIECE_TYPES.forEach((piece, i) => {
        ctx.fillStyle = theme.colors[piece];
        let x = (i%4)*box + margin;
        let y = Math.floor(i/4)*box + margin;
        ctx.fillRect(x, y, box-1, box-1);
        ctx.strokeStyle = '#fff2';
        ctx.strokeRect(x, y, box-1, box-1);
    });
}
function updateThemePreview() {
    let theme = (themeState.mode==='preset') ? PRESET_THEMES[themeState.selectedPreset] : themeState.custom;
    renderThemePreviewBoard(document.getElementById('theme-preview-board'), theme);
}
function selectPresetTheme(idx) {
    themeState.mode = 'preset';
    themeState.selectedPreset = idx;
    document.querySelectorAll('.theme-gallery-item').forEach((item,i)=>(item.classList.toggle('selected',i===idx)));
    updateThemePreview();
}
function switchToCustomTheme() {
    themeState.mode = 'custom';
    // If no custom theme loaded, clone last preset
    if (!themeState.custom) {
        let preset = PRESET_THEMES[themeState.selectedPreset];
        themeState.custom = {
            colors: Object.assign({}, preset.colors),
            board: preset.board,
            background: preset.background
        };
    }
    updateThemePreview();
}
function applyAndSaveCurrentTheme() {
    let theme;
    if (themeState.mode==='preset') {
        theme = PRESET_THEMES[themeState.selectedPreset];
        window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
        theme = JSON.parse(JSON.stringify(themeState.custom));
        saveCustomTheme(theme);
    }
    applyTheme(theme);
}
function resetCustomTheme() {
    themeState.custom = null;
    themeState.mode = 'preset';
    themeState.selectedPreset = 0;
    document.querySelectorAll('.theme-gallery-item').forEach((item,i)=>(item.classList.toggle('selected',i===0)));
    updateThemePreview();
}
function openThemeModal() {
    let modal = document.getElementById('theme-modal');
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    renderThemeGallery(document.getElementById('theme-gallery'));
    renderCustomThemeControls(document.getElementById('custom-theme-controls'));
    updateThemePreview();
    // Show/hide custom controls
    document.getElementById('custom-theme-controls').style.display = (themeState.mode==='custom')?'block':'none';
}
function closeThemeModal() {
    let modal = document.getElementById('theme-modal');
    modal.classList.add('hidden');
    modal.style.display = 'none';
    document.getElementById('theme-json-textarea').classList.add('hidden');
}
function exportCurrentTheme() {
    let theme = (themeState.mode==='preset' ? PRESET_THEMES[themeState.selectedPreset] : themeState.custom);
    let text = JSON.stringify(theme,null,2);
    let ta = document.getElementById('theme-json-textarea');
    ta.classList.remove('hidden');
    ta.value = text;
    ta.select();
    setTimeout(()=>{ta.setSelectionRange(0, ta.value.length);},10);
}
function importThemeFromFile(evt) {
    let fileInput = document.getElementById('theme-file-input');
    let file = fileInput.files[0];
    if (!file) return;
    let reader = new FileReader();
    reader.onload = function(e){
        try {
            let obj = JSON.parse(reader.result);
            if (!obj.colors||!obj.board) throw new Error("Invalid theme file");
            themeState.custom = {
                colors: Object.assign({}, obj.colors),
                board: obj.board,
                background: obj.background||'#111'
            };
            themeState.mode='custom';
            renderCustomThemeControls(document.getElementById('custom-theme-controls'));
            updateThemePreview();
        } catch(e) {
            alert("Invalid theme JSON file.");
        }
    };
    reader.readAsText(file);
}
function shareCurrentThemeCode() {
    let theme = (themeState.mode==='preset' ? PRESET_THEMES[themeState.selectedPreset] : themeState.custom);
    let text = btoa(unescape(encodeURIComponent(JSON.stringify(theme))));
    let ta = document.getElementById('theme-json-textarea');
    ta.classList.remove('hidden');
    ta.value = text;
    ta.select();
    setTimeout(()=>{ta.setSelectionRange(0, ta.value.length);},10);
}
function importThemeFromCode(str) {
    try {
        let json = decodeURIComponent(escape(atob(str.trim())));
        let obj = JSON.parse(json);
        if (!obj.colors || !obj.board) throw new Error('Invalid');
        themeState.custom = {
            colors: Object.assign({}, obj.colors),
            board: obj.board,
            background: obj.background||'#222'
        };
        themeState.mode='custom';
        renderCustomThemeControls(document.getElementById('custom-theme-controls'));
        updateThemePreview();
    } catch(e) {
        alert('Invalid theme code.');
    }
}
function initThemeUI() {
    // Modal open/close
    document.getElementById('open-theme-btn').onclick = () => openThemeModal();
    document.querySelector('.close-theme-modal').onclick = closeThemeModal;
    // Click outside modal to close
    document.getElementById('theme-modal').onclick = (e) => {
        if (e.target === document.getElementById('theme-modal')) closeThemeModal();
    };
    // Preset select triggers custom controls hidden
    document.getElementById('theme-gallery').onclick = (e) => {
        if (e.target.className&&e.target.className.indexOf('theme-gallery-item')!==-1) {
            themeState.mode = 'preset';
            renderCustomThemeControls(document.getElementById('custom-theme-controls'));
            document.getElementById('custom-theme-controls').style.display = 'none';
        }
    };
    // Show custom controls if user clicks them
    document.getElementById('custom-theme-controls').onfocusin = () => themeState.mode = 'custom';
    // Save apply
    document.getElementById('theme-save-btn').onclick = () => {
        applyAndSaveCurrentTheme();
        closeThemeModal();
    };
    document.getElementById('theme-reset-btn').onclick = () => {
        if (confirm('Reset to default theme?')) {
            resetCustomTheme();
            applyTheme(PRESET_THEMES[0]);
        }
    };
    document.getElementById('theme-import-btn').onclick = () => {
        let ta = document.getElementById('theme-json-textarea');
        ta.classList.remove('hidden');
        ta.value = '';
        ta.placeholder = 'Paste theme code or JSON here and press Enter...';
        ta.focus();
    };
    // Allow direct import on textarea if not hidden
    document.getElementById('theme-json-textarea').onkeydown = e => {
        if (e.key==='Enter') {
            let ta = document.getElementById('theme-json-textarea');
            let str = ta.value.trim();
            if (!str) return;
            if (str[0]==='{') {
                try {
                    let obj = JSON.parse(str);
                    if (!obj.colors) throw 0;
                    themeState.custom = {
                        colors:Object.assign({},obj.colors),
                        board:obj.board,
                        background:obj.background||'#222',
                    };
                    themeState.mode='custom';
                    renderCustomThemeControls(document.getElementById('custom-theme-controls'));
                    updateThemePreview();
                    ta.classList.add('hidden');
                } catch(e){ alert('Invalid JSON.'); }
            } else {
                importThemeFromCode(str);
                ta.classList.add('hidden');
            }
        }
    };
    document.getElementById('theme-export-btn').onclick = exportCurrentTheme;
    document.getElementById('theme-file-input').onchange = importThemeFromFile;
    document.getElementById('theme-share-btn').onclick = shareCurrentThemeCode;
    document.getElementById('theme-preview-board').style.cursor = 'pointer';
    document.getElementById('theme-preview-board').onclick = ()=>{
        if (themeState.mode==='preset') switchToCustomTheme();
        renderCustomThemeControls(document.getElementById('custom-theme-controls'));
        document.getElementById('custom-theme-controls').style.display = 'block';
    };
}
window.addEventListener('DOMContentLoaded',()=>{
    // Load theme from storage or default
    let stored = getStoredTheme();
    if (stored) {
        themeState.custom = {
            colors: Object.assign({}, stored.colors),
            board: stored.board,
            background: stored.background || '#222'
        };
        themeState.mode='custom';
        applyTheme(themeState.custom);
    } else {
        applyTheme(PRESET_THEMES[0]);
    }
    initThemeUI();
});
document.addEventListener('tetris-theme-change', function(e){
    updateGamePiecesFromTheme(e.detail);
    updateRendererBoardColor(e.detail);
    if(window.renderer) { renderer.render(); }
});
// For direct use by renderer/game
window.TetrisTheme = {
    getCurrent: ()=>window.CURRENT_TETRIS_THEME||PRESET_THEMES[0],
    PIECE_TYPES: PIECE_TYPES,
    DEFAULTS: PRESET_THEMES
};
})();
