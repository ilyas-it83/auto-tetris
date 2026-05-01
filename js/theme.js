// theme.js
(function(global) {
  const THEMES = {
    "Classic": {
      name: "Classic",
      pieceColors: {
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
      pieceColors: {
        I: "#20e6ed",
        O: "#fdfd32",
        T: "#f71df1",
        S: "#43ff85",
        Z: "#f75959",
        J: "#3b43ff",
        L: "#ff7d13"
      },
      boardBg: "#14112f",
      boardFg: "#00ffe7"
    },
    "Pastel": {
      name: "Pastel",
      pieceColors: {
        I: "#a4f5f5",
        O: "#fff19e",
        T: "#ead0ee",
        S: "#c7fad1",
        Z: "#ffb2b2",
        J: "#bdd9eb",
        L: "#ffe2ad"
      },
      boardBg: "#faf6ff",
      boardFg: "#c1bde6"
    },
    "Retro": {
      name: "Retro",
      pieceColors: {
        I: "#9cf",
        O: "#fc0",
        T: "#c2f",
        S: "#0c2",
        Z: "#f22",
        J: "#348",
        L: "#fa0"
      },
      boardBg: "#232323",
      boardFg: "#ffc600"
    },
    "Monochrome": {
      name: "Monochrome",
      pieceColors: {
        I: "#bbb",
        O: "#ddd",
        T: "#999",
        S: "#ccc",
        Z: "#888",
        J: "#aaa",
        L: "#555"
      },
      boardBg: "#222",
      boardFg: "#eee"
    }
  };
  function getDefaultTheme() {
    return JSON.parse(JSON.stringify(THEMES["Classic"]));
  }
  function getCurrentTheme() {
    if (window.TetrisTheme && window.TetrisTheme._theme)
      return window.TetrisTheme._theme;
    return getDefaultTheme();
  }

  function saveThemeToStorage(theme) {
    try {
      localStorage.setItem("tetrisTheme", JSON.stringify(theme));
    } catch (e) {}
  }
  function loadThemeFromStorage() {
    try {
      let data = localStorage.getItem("tetrisTheme");
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {}
    return null;
  }

  function importThemeJSON(json) {
    try {
      let theme = JSON.parse(json);
      if (validateTheme(theme)) {
        setTheme(theme);
        return true;
      }
    } catch (e) {}
    return false;
  }
  
  function exportThemeJSON() {
    return JSON.stringify(getCurrentTheme(), null, 2);
  }

  function validateTheme(theme) {
    if (!theme) return false;
    let pieces = ["I","O","T","S","Z","J","L"];
    if (!theme.pieceColors) return false;
    for (let p of pieces) {
      if (typeof theme.pieceColors[p] !== "string") return false;
    }
    return typeof theme.boardBg === "string" && typeof theme.boardFg === "string";
  }

  function setTheme(theme) {
    window.TetrisTheme._theme = JSON.parse(JSON.stringify(theme));
    saveThemeToStorage(theme);
    if (typeof window !== "undefined") {
      document.body.style.background = theme.boardBg;
    }
    // rerender board (if renderer exists)
    if (window.renderer && window.renderer.drawGrid) {
      window.renderer.drawGrid();
      window.renderer.drawPiece();
    }
    // update preview UI
    if (window.TetrisTheme && window.TetrisTheme.updatePreview)
      window.TetrisTheme.updatePreview();
  }

  function resetTheme() {
    setTheme(getDefaultTheme());
  }

  function themeGalleryHTML() {
    let html = '<div class="theme-gallery">';
    for (const name in THEMES) {
      html += `<div class="theme-preview" data-theme="${name}">
        <div class="theme-title">${name}</div>
        <div class="theme-blocks">`;
      let t = THEMES[name];
      for (const pType in t.pieceColors) {
        html += `<span class="preview-block" style="background:${t.pieceColors[pType]}"></span>`;
      }
      html += `</div>
      <button class="apply-theme-btn" data-theme="${name}">Apply</button>
    </div>`;
    }
    html += '</div>';
    return html;
  }

  function customThemeEditorHTML(theme) {
    let pieces = ["I","O","T","S","Z","J","L"];
    let html = '<div class="theme-editor"><form id="theme-editor-form">';
    html += '<h3>Custom Theme Editor</h3>';
    html += '<div class="editor-block-colors">';
    for (let p of pieces) {
      html += `<div class="block-editor-row"><label>${p}: <input type="color" name="piece_${p}" value="${theme.pieceColors[p]}"></label></div>`;
    }
    html += '</div>';
    html += `<div class="editor-board-colors"><label>Board BG: <input type="color" name="boardBg" value="${theme.boardBg}"></label> <label>Board FG: <input type="color" name="boardFg" value="${theme.boardFg}"></label></div>`;
    html += '<div class="editor-actions">';
    html += '<button type="submit">Save Custom Theme</button> ';
    html += '<button type="button" id="reset-theme-btn">Reset</button> ';
    html += '<button type="button" id="import-theme-btn">Import</button> ';
    html += '<button type="button" id="export-theme-btn">Export</button>';
    html += '</div>';
    html += '</form>';
    html += '<div id="theme-import-area" style="display:none; margin-top:10px;">';
    html += '<textarea id="theme-import-json" placeholder="Paste theme JSON here..." rows="6" style="width:100%"></textarea><br>'; 
    html += '<button id="import-theme-confirm-btn">Confirm Import</button> ';
    html += '<button id="cancel-import-btn">Cancel</button>';
    html += '</div>';
    html += '</div>';
    return html;
  }

  function previewBoardHTML() {
    return `<div class="preview-board-panel">
      <h4>Theme Preview</h4>
      <canvas id="theme-preview-canvas" width="200" height="400"></canvas>
    </div>`;
  }

  // UI Mounting/Management
  function mountThemePanel() {
    if (typeof document === "undefined") return;
    let panel = document.getElementById("theme-panel");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "theme-panel";
      panel.className = "theme-panel";
      document.body.appendChild(panel);
    }
    // Gallery
    panel.innerHTML = `<h2>Theme Customization</h2>`;
    panel.innerHTML += themeGalleryHTML();
    panel.innerHTML += customThemeEditorHTML(getCurrentTheme());
    panel.innerHTML += previewBoardHTML();
    panel.style.display = 'block';

    // piece gallery apply button listeners
    for (let btn of panel.querySelectorAll('.apply-theme-btn')) {
      btn.onclick = function(e) {
        let tName = e.target.getAttribute('data-theme');
        if (THEMES[tName]) setTheme(THEMES[tName]);
      };
    }
    // form listeners
    const form = panel.querySelector('#theme-editor-form');
    if (form) {
      form.onsubmit = function(e) {
        e.preventDefault();
        let pieces = ["I","O","T","S","Z","J","L"];
        let newTheme = {
          name: "Custom",
          pieceColors: {},
          boardBg: form.boardBg.value,
          boardFg: form.boardFg.value
        };
        for (let p of pieces) {
          newTheme.pieceColors[p] = form[`piece_${p}`].value;
        }
        setTheme(newTheme);
      };
      form.boardBg.oninput = function() {
        previewBoardCanvas();
      };
      form.boardFg.oninput = function() {
        previewBoardCanvas();
      };
      for (let p of ["I","O","T","S","Z","J","L"]) {
        form[`piece_${p}`].oninput = function() {
          previewBoardCanvas();
        };
      }
    }
    // reset button
    const resetBtn = panel.querySelector('#reset-theme-btn');
    resetBtn.onclick = function() { resetTheme(); };
    // import/export buttons
    const importBtn = panel.querySelector('#import-theme-btn');
    importBtn.onclick = function() {
      const area = panel.querySelector('#theme-import-area');
      area.style.display = 'block';
    };
    const exportBtn = panel.querySelector('#export-theme-btn');
    exportBtn.onclick = function() {
      const exp = exportThemeJSON();
      prompt('Copy theme JSON below:', exp);
    };
    // import area buttons
    const importArea = panel.querySelector('#theme-import-area');
    const importConfBtn = panel.querySelector('#import-theme-confirm-btn');
    const cancelImportBtn = panel.querySelector('#cancel-import-btn');
    importConfBtn.onclick = function() {
      let txt = panel.querySelector('#theme-import-json').value;
      if (importThemeJSON(txt)) {
        alert('Theme imported!');
        importArea.style.display = 'none';
      } else {
        alert('Invalid theme JSON.');
      }
    };
    cancelImportBtn.onclick = function() {
      importArea.style.display = 'none';
    };
    previewBoardCanvas();
  }
  function previewBoardCanvas() {
    if (typeof document === "undefined") return;
    let canvas = document.getElementById("theme-preview-canvas");
    if (!canvas) return;
    let ctx = canvas.getContext('2d');
    let theme = getCurrentTheme();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    // Draw board BG
    ctx.fillStyle = theme.boardBg;
    ctx.fillRect(0,0,canvas.width,canvas.height);
    // Draw pieces row
    let bs = 32;
    let pieces = ["I","O","T","S","Z","J","L"];
    for(let i=0;i<pieces.length;i++){
      ctx.fillStyle = theme.pieceColors[pieces[i]] || '#444';
      ctx.fillRect(i*bs+15,40,bs,bs);
      ctx.strokeStyle = theme.boardFg;
      ctx.lineWidth = 2;
      ctx.strokeRect(i*bs+15,40,bs,bs);
    }
    // Draw board FG border
    ctx.strokeStyle = theme.boardFg;
    ctx.lineWidth = 4;
    ctx.strokeRect(0,0,canvas.width,canvas.height);
  }

  // Expose
  global.TetrisTheme = {
    _theme: loadThemeFromStorage() || getDefaultTheme(),
    presets: THEMES,
    setTheme: setTheme,
    reset: resetTheme,
    currentTheme: getCurrentTheme,
    mount: mountThemePanel,
    previewBoardCanvas: previewBoardCanvas,
    exportJSON: exportThemeJSON,
    importJSON: importThemeJSON,
    updatePreview: previewBoardCanvas
  };
  // Auto-mount UI
  if (typeof document !== 'undefined') {
    window.addEventListener('DOMContentLoaded', function() {
      TetrisTheme.mount();
    });
  }
})(typeof window !== 'undefined' ? window : this);