/* theme-ui.js - Visual UI for the ThemeSystem */
(function() {
    const themeEl = document.createElement('div');
    themeEl.className = 'theme-panel';
    themeEl.innerHTML = `
      <button id="theme-open-btn" title="Theme Settings"><span>🎨</span> Themes</button>
      <div id="theme-modal" class="theme-modal">
        <div class="theme-modal-content">
          <div class="theme-modal-header">
            <h2>Themes &amp; Colors</h2>
            <button id="theme-close-btn" title="Close">×</button>
          </div>
          <div class="theme-galleries">
            <h3>Presets &amp; Saved Themes</h3>
            <div id="theme-gallery"></div>
            <button id="theme-export-btn">Export</button>
            <button id="theme-import-btn">Import</button>
            <input type="file" id="theme-import-input" accept="application/json,.json" style="display:none">
          </div>
          <div class="theme-customizer">
            <h3>Customize Colors</h3>
            <form id="theme-custom-form">
              <label>Board Background <input type="color" id="theme-board-bg"></label><br>
              <label>Board Border <input type="color" id="theme-board-fg"></label><br>
              <div id="theme-pieces-colors" class="theme-pieces-colors"></div>
              <button id="theme-save-btn">Save as New Theme</button>
              <button id="theme-update-btn">Apply Changes</button>
              <button id="theme-reset-btn" type="button">Reset Default</button>
            </form>
          </div>
          <div><h3>Live Preview</h3><canvas id="theme-preview-canvas" width="150" height="300"></canvas></div>
          <div class="theme-share-block">
            <h3>Share/Import Theme JSON</h3>
            <textarea id="theme-json-export" readonly rows="6"></textarea><br>
            <button id="theme-copy-json-btn">Copy</button>
            <input type="file" id="theme-paste-json-input" accept="application/json,.json" style="display:none">
            <button id="theme-paste-json-btn">Import from Text</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(themeEl);

    // Utility
    function $(id) { return document.getElementById(id); }

    // Render theme gallery
    function renderThemeGallery() {
      const g = $('theme-gallery');
      g.innerHTML = '';
      window.TetrisTheme.themes.forEach((theme, idx) => {
        const sel = idx === window.TetrisTheme.selectedThemeIdx;
        const el = document.createElement('div');
        el.className = 'theme-thumb' + (sel?' selected':'');
        // Small preview
        el.innerHTML = `<div class="theme-thumb-preview">${window.TetrisTheme.pieceTypes.map(pt => `<span style="display:inline-block;width:16px;height:16px;background:${theme.pieces[pt]};margin:1px;border-radius:2px;"></span>`).join('')}</div>`+
          `<div class="theme-thumb-name">${theme.name}</div>`;
        el.onclick = () => {
          window.TetrisTheme.selectTheme(idx);
          renderThemeGallery();
          fillFormFromTheme(window.TetrisTheme.currentTheme());
          renderPreviewBoard();
        };
        g.appendChild(el);
      });
    }
    // Fill color pickers from current theme
    function fillFormFromTheme(theme) {
      $('theme-board-bg').value = toColor(theme.boardBg);
      $('theme-board-fg').value = toColor(theme.boardFg);
      const pcs = $('theme-pieces-colors');
      pcs.innerHTML = '';
      window.TetrisTheme.pieceTypes.forEach((pt) => {
        const lab = document.createElement('label');
        lab.textContent = pt + ' ';
        const inp = document.createElement('input');
        inp.type = 'color';
        inp.value = toColor(theme.pieces[pt]);
        inp.id = 'theme-piece-'+pt;
        inp.dataset.pt = pt;
        inp.oninput = renderPreviewBoard;
        lab.appendChild(inp);
        pcs.appendChild(lab);
        pcs.appendChild(document.createElement('br'));
      });
    }
    function toColor(str) {
      // Accept named and hex only, else fallback
      const c = document.createElement('input');
      c.type = 'color';
      try {
        c.value = str && str[0]!=="#" ? '#000000' : str;
        return c.value;
      } catch(e) { return '#000000'; }
    }
    // Read current form and return a theme object
    function getThemeFromForm() {
      const th = JSON.parse(JSON.stringify(window.TetrisTheme.currentTheme()));
      th.boardBg = $('theme-board-bg').value;
      th.boardFg = $('theme-board-fg').value;
      window.TetrisTheme.pieceTypes.forEach(pt => {
        th.pieces[pt] = $('theme-piece-'+pt).value;
      });
      th.name = th.name || 'Custom-'+Date.now();
      return th;
    }
    // Live preview rendering
    function renderPreviewBoard() {
      const can = $('theme-preview-canvas');
      const ctx = can.getContext('2d');
      const th = getThemeFromForm();
      ctx.fillStyle = th.boardBg;
      ctx.fillRect(0,0,can.width,can.height);
      ctx.strokeStyle = th.boardFg; ctx.lineWidth = 3;
      ctx.strokeRect(0,0,can.width,can.height);
      // Draw tiny blocks for each type in some pattern
      const grid = [
        ['I','O','T','S','Z','J','L',null,null,null],
        [null,'O','T',null,null,'J',null,null,null,null],
        [null,null,'T','S',null,'J',null,'L',null,null],
        [null,null,null,null,null,null,null,null,null,null],
        [null,null,null,null,null,null,null,null,null,null]
      ];
      const w = can.width/10, h = can.height/20;
      for (let r=0;r<grid.length;r++) for (let c=0;c<10;c++) {
        if (grid[r][c]) {
          ctx.fillStyle = th.pieces[grid[r][c]] || '#fff';
          ctx.fillRect(c*w+2,r*h+2,w-5,h-5);
        }
      }
    }
    // Setup
    function openModal() { $('theme-modal').style.display = 'block'; }
    function closeModal() { $('theme-modal').style.display = 'none'; }

    // Event hooks
    $('theme-open-btn').onclick = openModal;
    $('theme-close-btn').onclick = closeModal;
    $('theme-save-btn').onclick = function(e) {
      e.preventDefault();
      const theme = getThemeFromForm();
      theme.name = prompt('Theme Name:', theme.name) || theme.name;
      if (theme.name) {
        const idx = window.TetrisTheme.addCustomTheme(theme);
        window.TetrisTheme.selectTheme(idx);
        renderThemeGallery();
        fillFormFromTheme(theme);
        renderPreviewBoard();
        alert('Theme saved!');
      }
    };
    $('theme-update-btn').onclick = function(e) {
      e.preventDefault();
      window.TetrisTheme.updateCurrentTheme(getThemeFromForm());
      renderThemeGallery();
      fillFormFromTheme(window.TetrisTheme.currentTheme());
      renderPreviewBoard();
      alert('Applied and saved!');
    };
    $('theme-reset-btn').onclick = function() {
      if (confirm('Reset to original preset? Customizations lost!')) {
        if (window.TetrisTheme.selectedThemeIdx<window.TetrisTheme.defaultThemes.length) {
          window.TetrisTheme.resetToDefault(window.TetrisTheme.selectedThemeIdx);
        }
        fillFormFromTheme(window.TetrisTheme.currentTheme());
        renderPreviewBoard();
      }
    };
    // Export as JSON
    $('theme-export-btn').onclick = function() {
      const json = window.TetrisTheme.exportTheme(window.TetrisTheme.selectedThemeIdx);
      $('theme-json-export').value = json;
    };
    // Import from file
    $('theme-import-btn').onclick = function() {
      $('theme-import-input').click();
    };
    $('theme-import-input').onchange = function(e) {
      if (e.target.files.length) {
        const reader = new FileReader();
        reader.onload = function(evt) {
          const json = evt.target.result;
          const idx = window.TetrisTheme.importTheme(json);
          if (idx>=0) {
            window.TetrisTheme.selectTheme(idx);
            renderThemeGallery();
            fillFormFromTheme(window.TetrisTheme.currentTheme());
            renderPreviewBoard();
            alert('Theme imported!');
          } else {
            alert('Invalid theme data!');
          }
        };
        reader.readAsText(e.target.files[0]);
      }
    };
    // Share from text block
    $('theme-copy-json-btn').onclick = function() {
      $('theme-json-export').select();
      try { document.execCommand('copy'); alert('Copied!'); } catch(e){ alert('Copy failed'); }
    };
    $('theme-paste-json-btn').onclick = function() {
      const raw = prompt('Paste a theme JSON here');
      if (raw && raw.length>10) {
        const idx = window.TetrisTheme.importTheme(raw);
        if (idx>=0) {
          window.TetrisTheme.selectTheme(idx);
          renderThemeGallery();
          fillFormFromTheme(window.TetrisTheme.currentTheme());
          renderPreviewBoard();
          alert('Theme imported!');
        } else {
          alert('Invalid theme data!');
        }
      }
    };
    // Live update
    $('theme-board-bg').oninput = renderPreviewBoard;
    $('theme-board-fg').oninput = renderPreviewBoard;
    // Piece color pickers set up on fillFormFromTheme

    // Initial
    window.TetrisTheme.init();
    renderThemeGallery();
    fillFormFromTheme(window.TetrisTheme.currentTheme());
    renderPreviewBoard();

    // Support hot reload
    window.addEventListener('storage', () => {
      window.TetrisTheme.init();
      renderThemeGallery();
      fillFormFromTheme(window.TetrisTheme.currentTheme());
      renderPreviewBoard();
    });
})();
