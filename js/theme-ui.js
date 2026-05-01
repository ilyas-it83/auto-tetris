// theme-ui.js
// UI logic for theme selection, customization, and preview

function createThemePanel() {
  const container = document.createElement('div');
  container.id = "theme-panel";
  container.className = "theme-panel";
  container.style.position = 'fixed';
  container.style.top = '12px';
  container.style.right = '12px';
  container.style.width = '320px';
  container.style.background = 'rgba(30,30,40,0.92)';
  container.style.color = '#fff';
  container.style.padding = '20px 16px';
  container.style.borderRadius = '9px';
  container.style.boxShadow = '0 6px 32px rgba(0,0,0,0.66)';
  container.style.zIndex = '200';
  container.style.display = '';
  container.innerHTML = `
    <div style="display:flex; align-items:center; justify-content: space-between;">
      <span style="font-size:1.2em;font-weight:bold;">Theme & Board Settings</span>
      <button id="theme-panel-close-btn" title="Close" style="background:#444;color:#fff;font-size:18px;width:30px;height:30px;padding:0;border-radius:50%;font-weight:bold;">&times;</button>
    </div>
    <hr style="border-color:#555; margin:10px 0;"/>
    <section>
      <div style="font-weight:bold;margin-bottom:8px;">Presets</div>
      <div id="theme-gallery" style="display:flex; gap:7px;flex-wrap:wrap;margin-bottom: 13px;"></div>
    </section>
    <section>
      <div style="font-weight:bold;margin-bottom:8px;">Custom Piece Colors</div>
      <div id="piece-color-pickers" style="display:flex;flex-wrap:wrap;gap:8px 12px;margin-bottom:12px;"></div>
      <div style="font-weight:bold;margin-bottom:8px;">Board & Background Colors</div>
      <div id="board-color-pickers" style="display:flex;flex-wrap:wrap;gap:8px 12px;margin-bottom:14px;"></div>
    </section>
    <section style="margin-bottom:12px;">
      <div style="font-weight:bold;margin-bottom:8px;">Live Preview</div>
      <canvas id="theme-preview-canvas" width="160" height="120" style="border-radius:8px;border:1px solid #555;background:#111;"></canvas>
    </section>
    <section style="margin-bottom:10px;">
      <button id="theme-reset-btn" style="margin-right:4px;background:#333;">Reset to Default</button>
      <button id="theme-save-btn" style="background:#2F54EB;">Apply & Save</button>
    </section>
    <section style="margin-bottom:8px;">
      <button id="theme-export-btn" style="background:#1DB954;">Export Theme JSON</button>
      <button id="theme-import-btn" style="background:#E3A857;margin-left:8px;">Import Theme JSON</button>
      <label style="display:none;" id="theme-import-file-label"><input type="file" id="theme-import-file" accept="application/json"></label>
      <input type="text" id="theme-import-text" placeholder="Paste theme JSON here" style="width:100%;margin-top:7px;padding:5px 7px;font-size:1em;display:none;" />
    </section>
    <section style="margin-bottom:8px;">
      <button id="theme-share-btn" style="background:#FFD600;color:#222;">Share Theme Code</button>
      <textarea id="theme-share-code" readonly style="width:100%;margin-top:8px;font-size:1em;display:none;"></textarea>
    </section>
  `;
  document.body.appendChild(container);
  return container;
}

function openThemePanel() {
  let panel = document.getElementById("theme-panel");
  if (!panel) panel = createThemePanel();
  panel.style.display = '';
  updateThemePanelUI(window.TetrisTheme.currentTheme());
}

function closeThemePanel() {
  const panel = document.getElementById("theme-panel");
  if (panel) panel.style.display = 'none';
}

function updateThemePanelUI(theme) {
  // Build gallery
  const gallery = document.getElementById("theme-gallery");
  gallery.innerHTML = '';
  window.TetrisTheme.getAllPresets().forEach(preset => {
    const div = document.createElement('div');
    div.style.display = 'inline-block';
    div.style.position = 'relative';
    div.style.cursor = 'pointer';
    div.style.padding = '2px';
    div.style.borderRadius = '8px';
    div.style.border = '2px solid ' + (preset.name === theme.name ? '#FFD600' : '#555');
    const canvas = window.TetrisTheme.getThemePreview(preset);
    canvas.width=60; canvas.height=40;
    div.appendChild(canvas);
    const label = document.createElement('div');
    label.style.fontSize = '0.9em';
    label.style.textAlign = 'center';
    label.style.color = '#FFD600';
    label.innerText = preset.name;
    div.appendChild(label);
    div.onclick = () => {
      window.TetrisTheme.applyTheme(preset);
      updateThemePanelUI(preset);
    };
    gallery.appendChild(div);
  });
  // Piece color pickers
  const keys = ["I","O","T","S","Z","J","L"];
  const colorNames = {
    I: "I (cyan)", O: "O (yellow)", T: "T (purple)", S: "S (green)", Z: "Z (red)", J: "J (blue)", L: "L (orange)"
  };
  const piecePickers = document.getElementById("piece-color-pickers");
  piecePickers.innerHTML = '';
  keys.forEach(k => {
    const wrap = document.createElement('div');
    wrap.style.display = 'flex'; wrap.style.flexDirection = 'column';
    wrap.style.alignItems = 'center';
    wrap.style.width = '65px';
    const label = document.createElement('span');
    label.style.fontSize = '0.9em';
    label.innerText = colorNames[k];
    const input = document.createElement('input');
    input.type = 'color';
    input.value = theme.pieces[k];
    input.oninput = (e) => {
      theme.pieces[k] = e.target.value;
      updateThemePreviewCanvas(theme);
    };
    wrap.appendChild(label);
    wrap.appendChild(input);
    piecePickers.appendChild(wrap);
  });
  // Board color pickers
  const boardPickers = document.getElementById("board-color-pickers");
  boardPickers.innerHTML = '';
  [
    { key: 'boardBg', label: 'Board Bg' },
    { key: 'boardFg', label: 'Board Border' },
    { key: 'previewBg', label: 'Preview Bg' }
  ].forEach(obj => {
    const wrap = document.createElement('div');
    wrap.style.display = 'flex'; wrap.style.flexDirection = 'column';
    wrap.style.alignItems = 'center';
    wrap.style.width = '82px';
    const label = document.createElement('span');
    label.style.fontSize = '0.9em';
    label.innerText = obj.label;
    const input = document.createElement('input');
    input.type = 'color';
    input.value = theme[obj.key];
    input.oninput = (e) => {
      theme[obj.key] = e.target.value;
      updateThemePreviewCanvas(theme);
    };
    wrap.appendChild(label);
    wrap.appendChild(input);
    boardPickers.appendChild(wrap);
  });
  updateThemePreviewCanvas(theme);
}

function updateThemePreviewCanvas(theme) {
  const canvas = document.getElementById("theme-preview-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = theme.boardBg || "#222";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  let shapes = [
    [[1,1,1,1]],
    [[1,1],[1,1]],
    [[0,1,0],[1,1,1]],
    [[0,1,1],[1,1,0]],
    [[1,1,0],[0,1,1]],
    [[1,0,0],[1,1,1]],
    [[0,0,1],[1,1,1]]
  ];
  let keys = ["I","O","T","S","Z","J","L"];
  for (let i=0;i<7;i++) {
    ctx.save();
    ctx.translate(16*i+16, 40);
    ctx.scale(1,1);
    for(let r=0;r<shapes[i].length;r++){
      for(let c=0;c<shapes[i][r].length;c++){
        if(shapes[i][r][c]){
          ctx.fillStyle = theme.pieces[keys[i]]||"#444";
          ctx.fillRect(c*10,r*10,10,10);
          ctx.strokeStyle = theme.boardFg||"#333";
          ctx.strokeRect(c*10,r*10,10,10);
        }
      }
    }
    ctx.restore();
  }
}

function setupThemePanelEventHandlers() {
  document.addEventListener("theme-changed", evt=>{
    updateThemePanelUI(window.TetrisTheme.currentTheme());
  });
  const panel = document.getElementById("theme-panel");
  if (!panel) return;
  panel.querySelector('#theme-panel-close-btn').onclick = closeThemePanel;
  panel.querySelector('#theme-reset-btn').onclick = ()=>{
    window.TetrisTheme.resetTheme();
    updateThemePanelUI(window.TetrisTheme.currentTheme());
  };
  panel.querySelector('#theme-save-btn').onclick = ()=>{
    window.TetrisTheme.applyTheme(window.TetrisTheme.currentTheme());
    alert("Theme applied & saved!");
    closeThemePanel();
  };
  panel.querySelector('#theme-export-btn').onclick = ()=>{
    const code = window.TetrisTheme.exportThemeToJSON();
    navigator.clipboard.writeText(code);
    alert("Theme JSON copied to clipboard. Paste or share as desired.");
  };
  panel.querySelector('#theme-import-btn').onclick = ()=>{
    const input = panel.querySelector('#theme-import-text');
    input.style.display = '';
    input.value = '';
    input.focus();
    input.onblur = ()=>{input.style.display='none';};
    input.onkeydown = (e)=>{
      if (e.key==='Enter') {
        const ok = window.TetrisTheme.importThemeFromJSON(input.value);
        if (ok) {
          alert("Theme imported!");
          input.style.display='none';
        } else {
          alert("Invalid Theme JSON.");
        }
      }
    };
  };
  panel.querySelector('#theme-share-btn').onclick = ()=>{
    const code = window.TetrisTheme.exportThemeToJSON();
    const textarea = panel.querySelector('#theme-share-code');
    textarea.style.display = '';
    textarea.value = btoa(unescape(encodeURIComponent(code))); // base64
    textarea.select();
    textarea.onclick = ()=>{ textarea.select(); };
  };
}

window.openThemePanel = openThemePanel;
window.setupThemePanelEventHandlers = setupThemePanelEventHandlers;
