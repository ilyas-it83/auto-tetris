// theme-ui.js
(function(){
  if (typeof window === 'undefined' || !window.TetrisTheme || !document) return;
  function buildThemePanel() {
    var ctn = document.createElement('div');
    ctn.id = 'theme-panel';
    ctn.style.position = 'fixed';
    ctn.style.top = '15px';
    ctn.style.right = '15px';
    ctn.style.zIndex = 100;
    ctn.style.background = 'rgba(0,0,0,0.42)';
    ctn.style.padding = '8px 16px 10px 16px';
    ctn.style.borderRadius = '10px';
    ctn.style.boxShadow = '0 2px 16px rgba(0,0,0,0.19)';
    ctn.style.display = 'flex';
    ctn.style.flexDirection = 'row';
    ctn.style.alignItems = 'center';
    ctn.style.gap = '8px';
    ctn.innerHTML = '<span style="color:#fff;font-weight:bold;font-size:1em;margin-right:10px;">Theme:</span>';
    const sel = document.createElement('select');
    sel.id = 'theme-select';
    sel.style.fontSize = '1em';
    window.TetrisTheme.allThemes().forEach(function(theme, i) {
      const opt = document.createElement('option');
      opt.value = i;
      opt.textContent = theme.name;
      sel.appendChild(opt);
    });
    sel.value = window.TetrisTheme.currentThemeIdx();
    sel.onchange = function() {
      window.TetrisTheme.set(parseInt(sel.value));
      window.location.reload();
    };
    ctn.appendChild(sel);
    document.body.appendChild(ctn);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildThemePanel);
  } else {
    buildThemePanel();
  }
})();
