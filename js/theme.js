// theme.js
(function(root,factory){
    if(typeof define==='function'&&define.amd){define([],factory)}
    else if(typeof module==='object'&&module.exports){module.exports=factory()}
    else{root.TetrisTheme=factory()}
}(typeof self!=='undefined'?self:(typeof global!=='undefined'?global:this),function(){
// Piece types in standard Tetris:
// I, O, T, S, Z, J, L
var PIECE_TYPES=['I','O','T','S','Z','J','L'];

var DEFAULT_THEMES = [
    {
        name: 'Classic',
        boardBg: '#000',
        boardFg: '#fff',
        pieces: {
            I: '#00cfff',
            O: '#ffe600',
            T: '#bb00ff',
            S: '#00ea8b',
            Z: '#fa003a',
            J: '#0051ff',
            L: '#fc9500',
        },
        preview: ['I','O','T','S','Z','J','L']
    },
    {
        name: 'Neon',
        boardBg: '#141040',
        boardFg: '#00ffe2',
        pieces: {
            I: '#33ffe9',
            O: '#fff933',
            T: '#d033ff',
            S: '#33ff77',
            Z: '#ff3387',
            J: '#33b5ff',
            L: '#ff9933',
        },
        preview: ['I','O','T','S','Z','J','L']
    },
    {
        name: 'Pastel',
        boardBg: '#FFF7FB',
        boardFg: '#B2BABB',
        pieces: {
            I: '#B3ECEC',
            O: '#F6EAC2',
            T: '#D8B6D6',
            S: '#AEE9B1',
            Z: '#FFA8A8',
            J: '#ADC4F6',
            L: '#FFD6A5',
        },
        preview: ['I','O','T','S','Z','J','L']
    },
    {
        name: 'Retro',
        boardBg: '#2B1717',
        boardFg: '#D4A373',
        pieces: {
            I: '#73D4C8',
            O: '#F1D6B8',
            T: '#B573D4',
            S: '#73D48B',
            Z: '#D47373',
            J: '#7B91B1',
            L: '#E7B873',
        },
        preview: ['I','O','T','S','Z','J','L']
    },
    {
        name: 'Monochrome',
        boardBg: '#232323',
        boardFg: '#aaa',
        pieces: {
            I: '#aaa',
            O: '#ccc',
            T: '#888',
            S: '#eee',
            Z: '#444',
            J: '#666',
            L: '#bbb',
        },
        preview: ['I','O','T','S','Z','J','L']
    }
];

var LS_KEY = 'tetris_custom_theme_v1';

var _theme = null;
var _userTheme = null;
var _themes = DEFAULT_THEMES.slice();

function saveCustomTheme(theme) {
    try {
        window.localStorage.setItem(LS_KEY, JSON.stringify(theme));
    } catch(e) {}
}
function loadCustomTheme() {
    try {
        var json = window.localStorage.getItem(LS_KEY);
        if(json){
            var t = JSON.parse(json);
            if(validateTheme(t)) return t;
        }
    }catch(e){}
    return null;
}
function validateTheme(theme) {
    if(!theme) return false;
    var valid = theme.boardBg&&theme.boardFg&&theme.pieces;
    for(var i=0;i<PIECE_TYPES.length;i++){
        if(!theme.pieces[PIECE_TYPES[i]]) return false;
    }
    return valid;
}
function currentTheme() {
    if(_theme) return _theme;
    var u = loadCustomTheme();
    if(u) return u;
    return DEFAULT_THEMES[0];
}
// Public API
var API = {
    get presets() { return _themes; },
    currentTheme,
    setTheme: function(idxorobject){
        var theme = null;
        if(typeof idxorobject==='number'){
            if(idxorobject>=0&&idxorobject<_themes.length) theme = _themes[idxorobject];
        }else if(typeof idxorobject==='object'){
            if(validateTheme(idxorobject)) theme = idxorobject;
        }
        if(theme){
            _theme = theme;
            saveCustomTheme(theme);
        }
    },
    setCustomTheme: function(obj, saveToStorage){
        if(validateTheme(obj)){
            _theme = obj;
            if(saveToStorage) saveCustomTheme(obj);
        }
    },
    resetTheme: function(){
        _theme = DEFAULT_THEMES[0];
        window.localStorage.removeItem(LS_KEY);
    },
    exportTheme: function(){
        var t = currentTheme();
        return JSON.stringify(t, null, 2);
    },
    importTheme: function(json){
        try{
            var t = JSON.parse(json);
            if(validateTheme(t)){
                _theme = t;
                saveCustomTheme(t);
                return true;
            }
        }catch(e){}
        return false;
    },
    getPieceTypes: function(){ return PIECE_TYPES.slice(); }
}

if(typeof window !== 'undefined'){
    window.TetrisTheme = API;
}
return API;
}));

// Theme UI integration
(function(){
if(typeof window==='undefined') return;

function buildThemeGallery(){
    var panel = document.getElementById('theme-gallery-panel');
    if(!panel){
        panel = document.createElement('div');
        panel.id = 'theme-gallery-panel';
        panel.className = 'theme-gallery-panel';
        document.body.appendChild(panel);
    }
    var html = '<h3>Themes</h3>';
    var themes = window.TetrisTheme.presets;
    html += '<div class="theme-list">';
    for(var i = 0; i<themes.length; i++){
        html += '<div class="theme-item" data-theme-idx="'+i+'">'
            +'<div class="theme-preview">'+themePreviewHTML(themes[i])+'</div>'
            +'<div class="theme-name">'+themes[i].name+'</div>'
            +'</div>';
    }
    html += '</div>';
    html += '<button id="theme-customize-btn">Customize</button>';
    html += '<button id="theme-import-btn">Import</button>';
    html += '<button id="theme-export-btn">Export</button>';
    html += '<button id="theme-reset-btn">Reset to Default</button>';
    html += '<div id="theme-msg" class="theme-msg"></div>';
    panel.innerHTML = html;
    // Listeners
    var items = panel.querySelectorAll('.theme-item');
    items.forEach(function(item){
        item.onclick = function(){
            var idx = parseInt(item.getAttribute('data-theme-idx'),10);
            window.TetrisTheme.setTheme(idx);
            showThemeMsg('Theme applied: '+themes[idx].name, true);
            livePreview();
        };
    });
    document.getElementById('theme-customize-btn').onclick = function(){
        showCustomizerModal();
    };
    document.getElementById('theme-import-btn').onclick = function(){
        showImportModal();
    };
    document.getElementById('theme-export-btn').onclick = function(){
        var t = window.TetrisTheme.exportTheme();
        showExportModal(t);
    };
    document.getElementById('theme-reset-btn').onclick = function(){
        window.TetrisTheme.resetTheme();
        showThemeMsg('Theme reset to default.',true);
        livePreview();
    };
}
function themePreviewHTML(theme){
    var html = '<div style="display:flex;gap:4px;justify-content:center;">';
    var s = "width:12px;height:12px;border-radius:2px;display:inline-block;margin:1px;border:1px solid #333;box-shadow:0 0 1.5px #0008;";
    for(var k of window.TetrisTheme.getPieceTypes()){
        html += '<span style="'+s+'background:'+theme.pieces[k]+';box-shadow:0 0 5px '+theme.pieces[k]+'88"></span>';
    }
    html+='</div>';
    return html;
}
function showThemeMsg(msg, ok) {
    var m = document.getElementById('theme-msg');
    if (!m) return;
    m.innerHTML = msg;
    m.style.color = ok ? '#6dd400':'#f33';
    m.style.opacity = 1;
    setTimeout(function(){ m.style.opacity=0; }, 2400);
}
function showCustomizerModal(){
    if(document.getElementById('theme-customizer-modal')) return;
    var curr = window.TetrisTheme.currentTheme();
    var currCopy = JSON.parse(JSON.stringify(curr));
    var m = document.createElement('div');
    m.id = 'theme-customizer-modal';
    m.className = 'theme-modal';
    m.innerHTML = `<div class="theme-modal-content">
        <h3>Customize Theme <span style="font-size:0.8em;color:#aaa">(Live Preview)</span></h3>
        <table class="theme-customize-table">
            <tr><td>Board Background:</td>
                <td><input id="tc-boardBg" type="color" value="${toHex(currCopy.boardBg)}"></td></tr>
            <tr><td>Board Border/Foreground:</td>
                <td><input id="tc-boardFg" type="color" value="${toHex(currCopy.boardFg)}"></td></tr>
            ${window.TetrisTheme.getPieceTypes().map(k=>
                `<tr><td>${k} Piece:</td><td><input type="color" data-piece="${k}" value="${toHex(currCopy.pieces[k])}"></td></tr>`).join('')}
        </table>
        <div class="theme-preview-live">
            <canvas id="theme-preview-canvas" width="150" height="150"></canvas>
        </div>
        <button id="tc-save-btn">Save &amp; Apply</button>
        <button id="tc-cancel-btn">Cancel</button>
    </div>`;
    document.body.appendChild(m);
    // Color inputs
    function updatePreview(){
        var t = {
            name: currCopy.name || 'Custom',
            boardBg: m.querySelector('#tc-boardBg').value,
            boardFg: m.querySelector('#tc-boardFg').value,
            pieces: {}
        };
        m.querySelectorAll('input[data-piece]').forEach(function(inp){
            var k = inp.getAttribute('data-piece');
            t.pieces[k] = inp.value;
        });
        drawLivePreview(t);
        currCopy = t;
    }
    m.querySelectorAll('input[type=color]').forEach(function(inp){
        inp.oninput = updatePreview;
    });
    updatePreview();
    // Save
    m.querySelector('#tc-save-btn').onclick = function(){
        if(currCopy){
            window.TetrisTheme.setCustomTheme(currCopy, true);
            showThemeMsg('Custom theme saved.',true);
            removeModal();
            livePreview();
        }
    };
    m.querySelector('#tc-cancel-btn').onclick = removeModal;
    function removeModal(){
        m.parentNode.removeChild(m);
    }
}
function drawLivePreview(theme){
    var cv = document.getElementById('theme-preview-canvas');
    if(!cv)return;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = theme.boardBg;
    ctx.fillRect(0,0,cv.width,cv.height);
    // Draw border
    ctx.strokeStyle = theme.boardFg;
    ctx.lineWidth = 3;
    ctx.strokeRect(0,0,cv.width,cv.height);
    // Draw 4 "pieces"
    var bs = 24, gap = 7;
    var p = Object.keys(theme.pieces);
    for(var i=0;i<4;i++){
        ctx.fillStyle = theme.pieces[p[i]];
        ctx.save();
        ctx.translate(22+i*(bs+gap),66);
        ctx.fillRect(0,0,bs,bs);
        ctx.strokeStyle = 'rgba(0,0,0,.32)';
        ctx.strokeRect(0,0,bs,bs);
        ctx.restore();
    }
}
function showImportModal(){
    if(document.getElementById('theme-import-modal'))return;
    var m = document.createElement('div');
    m.id = 'theme-import-modal';
    m.className = 'theme-modal';
    m.innerHTML = `<div class="theme-modal-content">
        <h3>Import Theme JSON</h3>
        <textarea id="theme-import-json" style="width:98%;height:100px;"></textarea><br>
        <button id="theme-import-ok">Import</button>
        <button id="theme-import-cancel">Cancel</button>
        <div id="theme-import-msg" style="color:#f33;margin-top:5px;"></div>
    </div>`;
    document.body.appendChild(m);
    m.querySelector('#theme-import-ok').onclick = function(){
        var txt = m.querySelector('#theme-import-json').value;
        if(window.TetrisTheme.importTheme(txt)){
            showThemeMsg('Theme imported!',true); removeModal();
            livePreview();
        }else{
            m.querySelector('#theme-import-msg').textContent='Invalid theme JSON.';
        }
    };
    m.querySelector('#theme-import-cancel').onclick = removeModal;
    function removeModal(){ m.parentNode.removeChild(m); }
}
function showExportModal(txt){
    if(document.getElementById('theme-export-modal'))return;
    var m = document.createElement('div');
    m.id = 'theme-export-modal';
    m.className = 'theme-modal';
    m.innerHTML = `<div class="theme-modal-content">
        <h3>Export Theme JSON</h3>
        <textarea readonly style="width:98%;height:100px;">${txt.replace(/[<>]/g,'')}</textarea><br>
        <button id="theme-export-copy">Copy</button>
        <button id="theme-export-cancel">Close</button>
        <div id="theme-export-msg" style="color:#6dd400;margin-top:5px;"></div>
    </div>`;
    document.body.appendChild(m);
    m.querySelector('#theme-export-copy').onclick = function(){
        m.querySelector('textarea').select();
        try{document.execCommand('copy');}catch(e){}
        m.querySelector('#theme-export-msg').textContent='Copied!';
    };
    m.querySelector('#theme-export-cancel').onclick = removeModal;
    function removeModal(){ m.parentNode.removeChild(m); }
}
// Convert color to #RRGGBB
function toHex(col){
    var d = document.createElement('div');
    d.style.color = col;
    document.body.appendChild(d);
    var rgb = window.getComputedStyle(d).color;
    document.body.removeChild(d);
    if(rgb.indexOf('rgb')===0){
        var res = rgb.match(/\d+/g);
        if(!res||res.length<3) return '#000000';
        return "#"+res.slice(0,3).map(x=>('0'+parseInt(x).toString(16)).slice(-2)).join('');
    }else{
        return col;
    }
}
function livePreview(){
    // force re-render of board
    if(window.renderer&&typeof window.renderer.drawGrid==='function'){
        window.renderer.drawGrid();
        window.renderer.drawPiece();
        if(window.renderer.drawNextPiece) window.renderer.drawNextPiece();
    }
}
window.showThemeCustomizer = showCustomizerModal;
// Render theme gallery
window.addEventListener('DOMContentLoaded',function(){
    buildThemeGallery();
    livePreview();
});
// Add floating button to show panel
function showGalleryButton(){
    if(document.getElementById('themetoggle-btn')) return;
    var btn = document.createElement('button');
    btn.id = 'themetoggle-btn';
    btn.className = 'themetoggle-btn';
    btn.title = 'Color Theme Options';
    btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#fff58a" stroke="#b3a" stroke-width="1.5"/><circle cx="10" cy="10" r="5" fill="none" stroke="#a8a8a8" stroke-width="1.5"/><circle cx="12.2" cy="8" r="1.3" fill="#bb00ff"/><circle cx="7.2" cy="10.7" r="1.1" fill="#00cfff"/><circle cx="14" cy="12.5" r="0.75" fill="#ffc300"/></svg>';
    btn.onclick = function(){
        var p = document.getElementById('theme-gallery-panel');
        if(p){p.style.display=p.style.display==='none'?'block':'none';}
    };
    document.body.appendChild(btn);
}
showGalleryButton();
});

