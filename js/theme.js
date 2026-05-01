/* theme.js: Color Theme System for Vanilla JS Tetris */
(function() {
    // --- Preset Themes ---
    const PRESET_THEMES = [
        {
            id: "classic",
            name: "Classic",
            preview: "classic",
            pieces: {
                I: "#00ffff",
                O: "#ffff00",
                T: "#ff00ff",
                S: "#00ff00",
                Z: "#ff0000",
                J: "#0000ff",
                L: "#ffa500"
            },
            background: "#211f2b",
            board: "#18171f"
        },
        {
            id: "neon",
            name: "Neon",
            preview: "neon",
            pieces: {
                I: "#00eaff",
                O: "#faff07",
                T: "#fa13ff",
                S: "#00ff82",
                Z: "#ff165d",
                J: "#359eff",
                L: "#ff872f"
            },
            background: "#19212b",
            board: "#151c1e"
        },
        {
            id: "pastel",
            name: "Pastel",
            preview: "pastel",
            pieces: {
                I: "#8ceefd",
                O: "#fcf8a8",
                T: "#eeaefd",
                S: "#a5fdd0",
                Z: "#fda9ab",
                J: "#b3d8fa",
                L: "#fedba9"
            },
            background: "#f6e8f2",
            board: "#efe8f2"
        },
        {
            id: "retro",
            name: "Retro",
            preview: "retro",
            pieces: {
                I: "#28e7e2",
                O: "#f8e36b",
                T: "#de50e2",
                S: "#7bff6b",
                Z: "#ff5f4b",
                J: "#4287f5",
                L: "#f89e4b"
            },
            background: "#282321",
            board: "#1c1514"
        },
        {
            id: "mono",
            name: "Monochrome",
            preview: "mono",
            pieces: {
                I: "#d6e0fc",
                O: "#b6b2b6",
                T: "#a3adbc",
                S: "#b6b2b6",
                Z: "#a3adbc",
                J: "#9597be",
                L: "#d6e0fc"
            },
            background: "#292934",
            board: "#1d1d24"
        }
    ];

    // --- Default Theme ---
    const DEFAULT_THEME = Object.assign({}, PRESET_THEMES[0]); // clone classic

    // --- Util ---
    function deepCopyTheme(theme) {
        return JSON.parse(JSON.stringify(theme));
    }
    function validColor(str) {
        // Simple 3/6/8 char hex check
        return /^#[0-9a-fA-F]{6,8}$/.test(str);
    }
    function clampColorHex(hex) {
        if (!hex) return "#888";
        if (hex.length === 7 || hex.length === 9) {
            return hex.substr(0,9);
        } else if (hex.length === 4) { // #rgb
            return '#'+hex[1]+hex[1]+hex[2]+hex[2]+hex[3]+hex[3];
        }
        return "#888";
    }

    // --- LocalStorage ---
    function localThemeSave(theme) {
        try { localStorage.setItem('tetris_theme', JSON.stringify(theme)); } catch (e) {}
    }
    function localThemeLoad() {
        try {
            const t = localStorage.getItem('tetris_theme');
            if (!t) return null;
            return JSON.parse(t);
        } catch (e) { return null; }
    }
    function localThemeReset() {
        try { localStorage.removeItem('tetris_theme'); } catch (e) {};
    }

    // --- API: Theme Application ---
    function applyTheme(theme, propagate) {
        // Set theme on TetrisGame pieces and backgrounds
        if (window.game && theme && theme.pieces) {
            const tg = window.game;
            Object.keys(tg.pieces).forEach(k => {
                if (theme.pieces[k] && validColor(theme.pieces[k])) {
                    tg.pieces[k].color = theme.pieces[k];
                }
            });
        }
        // Set background
        if (theme.background) {
            document.body.style.background = theme.background;
        }
        // Set board background via CSS variable
        document.documentElement.style.setProperty('--tetris-board-bg', theme.board||'#18171f');
        // Save
        if (propagate) localThemeSave(theme);
        // Force redraw
        if (window.renderer && window.renderer.drawGrid) window.renderer.drawGrid();
        if (window.renderer && window.renderer.drawPiece) window.renderer.drawPiece();
        if (window.renderer && window.renderer.drawGhost) window.renderer.drawGhost();
    }

    function setDefaultTheme() { applyTheme(DEFAULT_THEME, true); }

    // --- Modal UI Controls ---
    let currentTheme = null; // working edit copy
    let modal = null;
    let gallerySel = null;
    let importIOVal = '';

    function openThemeModal() {
        if (!modal) modal = document.getElementById('theme-modal');

        // Deep copy loaded or fallback
        const loaded = localThemeLoad();
        currentTheme = deepCopyTheme(loaded ? loaded : DEFAULT_THEME);
        gallerySel = PRESET_THEMES.findIndex(t => themeEquals(t, currentTheme));
        importIOVal = '';

        renderThemeModal();
        modal.style.display = 'flex';
    }

    function closeThemeModal() {
        modal.style.display = 'none';
    }

    function themeEquals(a, b) {
        return a && b && JSON.stringify(a.pieces) === JSON.stringify(b.pieces)
            && a.background === b.background && a.board === b.board;
    }

    function renderThemeModal() {
        modal.innerHTML = '';
        const c = document.createElement('div');
        c.className = 'theme-modal-content';
        // Close
        const closeBtn = document.createElement('button');
        closeBtn.className = 'theme-close';
        closeBtn.textContent = '\u2715';
        closeBtn.onclick = closeThemeModal;
        c.appendChild(closeBtn);
        // Title
        const h2 = document.createElement('h2');
        h2.textContent = 'Theme Gallery';
        c.appendChild(h2);

        // Preset Gallery
        const galleryDiv = document.createElement('div');
        galleryDiv.className = 'theme-gallery';
        PRESET_THEMES.forEach((t, i) => {
            const tile = document.createElement('div');
            tile.className = 'theme-preview-tile'+(themeEquals(t, currentTheme)?' selected':'');
            tile.title = t.name;
            tile.onclick = () => {
                Object.assign(currentTheme, deepCopyTheme(t));
                gallerySel = i;
                renderThemeModal();
                previewTheme(currentTheme);
            };
            // Name
            const name = document.createElement('div');
            name.textContent = t.name;
            name.style.fontWeight = 'bold';
            name.style.marginBottom = '3px';
            tile.appendChild(name);
            // Mini-canvas:
            const canvas = document.createElement('canvas');
            canvas.width = 42; canvas.height = 30;
            canvas.className = 'theme-mini-canvas';
            drawThemeMini(canvas, t);
            tile.appendChild(canvas);
            galleryDiv.appendChild(tile);
        });
        c.appendChild(galleryDiv);

        // Custom
        // Section label
        const customSect = document.createElement('div');
        customSect.className = 'theme-section';
        customSect.textContent = 'Customize:';
        c.appendChild(customSect);
        // Color pickers for each piece
        [
            ['I','I','O','T','S','Z','J','L'],
            ['background','Background','board','Board']
        ].forEach(arr => {
            const row = document.createElement('div');
            row.className = 'theme-custom-row';
            for (let ti=0;ti<arr.length;ti+=2) {
                const key = arr[ti], label = arr[ti+1];
                const lab = document.createElement('span');
                lab.textContent = label.length==1 ? key : label;
                lab.className = 'theme-cp-label';
                const input = document.createElement('input');
                input.type = 'color';
                input.className = 'theme-cp';
                input.value = clampColorHex((key === 'background'||key==='board') ? currentTheme[key] : currentTheme.pieces[key]);
                input.title = 'Pick color for '+label;
                input.oninput = e => {
                    if (key==='background'||key==='board') {
                        currentTheme[key] = input.value;
                    } else {
                        currentTheme.pieces[key] = input.value;
                    }
                    previewTheme(currentTheme);
                };
                row.appendChild(lab);
                row.appendChild(input);
            }
            c.appendChild(row);
        });

        // Actions row
        const actions = document.createElement('div');
        actions.className = 'theme-actions';
        // Save & Apply
        const saveBtn = document.createElement('button');
        saveBtn.textContent = 'Apply & Save';
        saveBtn.onclick = () => {
            applyTheme(currentTheme, true);
            closeThemeModal();
        };
        actions.appendChild(saveBtn);
        // Preview only
        const previewBtn = document.createElement('button');
        previewBtn.textContent = 'Preview';
        previewBtn.onclick = () => previewTheme(currentTheme);
        actions.appendChild(previewBtn);
        // Reset
        const resetBtn = document.createElement('button');
        resetBtn.textContent = 'Reset Default';
        resetBtn.className = 'theme-reset-btn';
        resetBtn.onclick = () => {
            Object.assign(currentTheme, deepCopyTheme(DEFAULT_THEME));
            previewTheme(currentTheme);
            renderThemeModal();
        };
        actions.appendChild(resetBtn);
        c.appendChild(actions);

        // Import/export/share:
        // Export
        const exportLabel = document.createElement('div');
        exportLabel.className = 'theme-section';
        exportLabel.textContent = 'Share or Backup:';
        c.appendChild(exportLabel);
        const io = document.createElement('textarea');
        io.className = 'theme-io';
        io.readOnly = false;
        io.rows = 2;
        io.value = JSON.stringify(currentTheme);
        io.title = 'Theme JSON';
        c.appendChild(io);
        // Import row
        const importRow = document.createElement('div');
        importRow.className = 'theme-actions';
        const importInp = document.createElement('textarea');
        importInp.className = 'theme-io';
        importInp.style.minWidth = '138px';
        importInp.rows = 2;
        importInp.placeholder = 'Paste theme JSON here';
        importInp.value = importIOVal;
        importInp.oninput = () => {importIOVal = importInp.value;};
        importRow.appendChild(importInp);
        const importBtn = document.createElement('button');
        importBtn.textContent = 'Import';
        importBtn.className = 'theme-import-btn';
        importBtn.onclick = () => {
            try {
                const th = JSON.parse(importInp.value);
                // Validate shape
                if (!th.pieces||!th.pieces.I||!th.background||!th.board) throw new Error();
                Object.assign(currentTheme, th);
                io.value = JSON.stringify(th); renderThemeModal(); previewTheme(currentTheme);
            } catch (e) {
                importInp.value = '';
                importInp.placeholder = 'Invalid theme JSON!';
            }
        };
        importRow.appendChild(importBtn);
        c.appendChild(importRow);

        // Live demo preview:
        const demoLabel = document.createElement('div');
        demoLabel.textContent = 'Live Preview:';
        demoLabel.className = 'theme-preview-label';
        c.appendChild(demoLabel);
        const previewDemo = document.createElement('canvas');
        previewDemo.className = 'theme-live-demo';
        previewDemo.width = 150; previewDemo.height = 120;
        drawThemeGamePreview(previewDemo, currentTheme);
        c.appendChild(previewDemo);

        modal.appendChild(c);
    }
    function previewTheme(theme) {
        // Live preview current theme but don't save permanently
        applyTheme(theme, false);
    }
    function drawThemeMini(canvas, theme) {
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = theme.board || '#18171f';
        ctx.fillRect(0,0, canvas.width, canvas.height);
        const keys = ['I','O','T','S','Z','J','L'];
        for (let i=0;i<keys.length;i++) {
            ctx.fillStyle = theme.pieces[keys[i]] || '#888';
            ctx.fillRect(i*5+6, 14, 4, 8);
        }
    }
    function drawThemeGamePreview(canvas, theme) {
        const ctx = canvas.getContext('2d');
        // Board
        ctx.fillStyle = theme.board;
        ctx.fillRect(0,0,canvas.width,canvas.height);
        // Example 6x10 board
        const board = [
            ['O',0,0,0,'S',0,0,0,0,'Z'],
            [0,0,'T',0,0,0,'J',0,0,0],
            ['I','I','I','I',0,'L','L','L',0,'O'],
            [0,0,0,'T',0,'S',0,'O','O',0],
            [0,0,'Z',0,'Z',0,0,0,'L',0],
            [0,0,0,0,0,0,0,0,0,0],
        ];
        for (let r=0;r<board.length;r++) {
            for (let c=0;c<board[0].length;c++) {
                if (board[r][c]) {
                    ctx.fillStyle = theme.pieces[board[r][c]];
                    ctx.fillRect(8+c*13, 11+r*17, 12, 15);
                    ctx.strokeStyle = "rgba(0,0,0,0.18)";
                    ctx.strokeRect(8+c*13, 11+r*17, 12, 15);
                }
            }
        }
    }

    // --- Expose ---
    window.TetrisThemes = {
        applyTheme,
        setDefaultTheme,
        PRESET_THEMES,
        DEFAULT_THEME
    };

    // --- Hook up entry point ---
    window.addEventListener('DOMContentLoaded',function(){
        // Modal attach
        modal = document.getElementById('theme-modal');
        // Button
        const openBtn = document.getElementById('open-theme-btn');
        if (openBtn) openBtn.onclick = openThemeModal;
        // If no theme, set default
        if (!localThemeLoad()) setDefaultTheme();
        else applyTheme(localThemeLoad(), false);
    });
})();
