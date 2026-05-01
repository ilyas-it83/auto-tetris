// theme.js
// Theme system for custom colors and board styling

const THEME_PRESETS = [
  {
    name: "Classic",
    pieces: {
      I: "#00FFFF",
      O: "#FFFF00",
      T: "#FF00FF",
      S: "#00FF00",
      Z: "#FF0000",
      J: "#0000FF",
      L: "#FFA500"
    },
    boardBg: "#222",
    boardFg: "#333",
    previewBg: "#000"
  },
  {
    name: "Neon",
    pieces: {
      I: "#0FF",
      O: "#FF0",
      T: "#F0F",
      S: "#0F0",
      Z: "#F00",
      J: "#05F",
      L: "#FF7F00"
    },
    boardBg: "#0B0033",
    boardFg: "#2F00FF",
    previewBg: "#0B0033"
  },
  {
    name: "Pastel",
    pieces: {
      I: "#A4DDED",
      O: "#FFF7B2",
      T: "#D6A4FF",
      S: "#B2FFD7",
      Z: "#FEB2B2",
      J: "#B2B7FF",
      L: "#FFD6A4"
    },
    boardBg: "#F8F8FA",
    boardFg: "#E3E3ED",
    previewBg: "#F8F8FA"
  },
  {
    name: "Retro",
    pieces: {
      I: "#58D3DF",
      O: "#ECD078",
      T: "#BFD8B8",
      S: "#F87E7B",
      Z: "#B4AEE8",
      J: "#7F4E2E",
      L: "#E3A857"
    },
    boardBg: "#3B3C36",
    boardFg: "#8A786F",
    previewBg: "#3B3C36"
  },
  {
    name: "Monochrome",
    pieces: {
      I: "#D8D8D8",
      O: "#BEBEBE",
      T: "#A0A0A0",
      S: "#808080",
      Z: "#585858",
      J: "#404040",
      L: "#222"
    },
    boardBg: "#EDEDED",
    boardFg: "#AAA",
    previewBg: "#EDEDED"
  }
];

// Current theme (mutated)
let currentTheme = getDefaultTheme();

function getDefaultTheme() {
  return JSON.parse(JSON.stringify(THEME_PRESETS[0]));
}

function applyTheme(theme) {
  currentTheme = theme;
  localStorage.setItem("tetrisTheme", JSON.stringify(theme));
  document.dispatchEvent(new CustomEvent("theme-changed", { detail: theme }));
}

function resetTheme() {
  applyTheme(getDefaultTheme());
}

function loadSavedTheme() {
  const saved = localStorage.getItem("tetrisTheme");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      applyTheme(parsed);
      return parsed;
    } catch (e) { }
  }
  return getDefaultTheme();
}

function importThemeFromJSON(jsonStr) {
  let themeObj;
  try {
    themeObj = JSON.parse(jsonStr);
    if (!validateTheme(themeObj)) return false;
    applyTheme(themeObj);
    return true;
  } catch {
    return false;
  }
}

function exportThemeToJSON() {
  return JSON.stringify(currentTheme, null, 2);
}

function validateTheme(theme) {
  if (!theme.pieces) return false;
  const keys = ["I","O","T","S","Z","J","L"];
  for (let k of keys) {
    if (!(k in theme.pieces) && typeof theme.pieces[k] !== "string") return false;
  }
  return true;
}

function getAllPresets() {
  return THEME_PRESETS.map(theme => JSON.parse(JSON.stringify(theme)));
}

function getThemePreview(theme) {
  // Returns canvas element for gallery
  const canvas = document.createElement("canvas");
  canvas.width = 120;
  canvas.height = 80;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = theme.boardBg || "#222";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  const shapes = [
    [[1,1,1,1]],
    [[1,1],[1,1]],
    [[0,1,0],[1,1,1]],
    [[0,1,1],[1,1,0]],
    [[1,1,0],[0,1,1]],
    [[1,0,0],[1,1,1]],
    [[0,0,1],[1,1,1]]
  ];
  const keys = ["I","O","T","S","Z","J","L"];
  for (let i = 0; i < 7; i++) {
    ctx.save();
    ctx.translate(17*i + 10, 20);
    ctx.scale(0.8,0.8);
    for (let r = 0; r < shapes[i].length; r++) {
      for (let c = 0; c < shapes[i][r].length; c++) {
        if (shapes[i][r][c]) {
          ctx.fillStyle = theme.pieces[keys[i]] || "#444";
          ctx.fillRect(c*8, r*8, 8,8);
          ctx.strokeStyle = theme.boardFg || "#333";
          ctx.strokeRect(c*8,r*8,8,8);
        }
      }
    }
    ctx.restore();
  }
  return canvas;
}

// Export API
window.TetrisTheme = {
  getAllPresets,
  getDefaultTheme,
  applyTheme,
  resetTheme,
  loadSavedTheme,
  importThemeFromJSON,
  exportThemeToJSON,
  validateTheme,
  getThemePreview,
  currentTheme: () => currentTheme
};
