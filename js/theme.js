// theme.js
(function(global) {
  // Theme definition example:
  // {
  //   name: 'Dark',
  //   boardBg: '#000000',
  //   boardFg: '#fff',
  //   pieces: { I: '#0ff', O: '#ff0', ... }
  // }
  const THEMES = [
    {
      name: 'Classic',
      boardBg: '#000000',
      boardFg: '#ffd700',
      pieces: {
        I: '#00ffff', O: '#ffff00', T: '#ff00ff', S: '#00ff00', Z: '#ff0000', J: '#0000ff', L: '#ffa500'
      }
    },
    {
      name: 'Neon',
      boardBg: '#1a1a2e',
      boardFg: '#00ffa0',
      pieces: {
        I: '#6FFFFF', O: '#FFD93D', T: '#F97FFF', S: '#4DD599', Z: '#FF5677', J: '#1E90FF', L: '#FFA366'
      }
    },
    {
      name: 'Mono',
      boardBg: '#222',
      boardFg: '#bbb',
      pieces: {
        I: '#ddd', O: '#aaa', T: '#bbb', S: '#ccc', Z: '#999', J: '#888', L: '#eee'
      }
    }
  ];
  let currentThemeIdx = 0;

  const TetrisTheme = {
    allThemes: function() { return THEMES; },
    set: function(idx) {
      currentThemeIdx = idx;
      if (typeof localStorage !== 'undefined')
        localStorage.setItem('tetrisThemeIdx', idx);
    },
    currentTheme: function() { return THEMES[currentThemeIdx]; },
    currentThemeIdx: function() { return currentThemeIdx; },
    next: function() {
      currentThemeIdx = (currentThemeIdx + 1) % THEMES.length;
      TetrisTheme.set(currentThemeIdx);
    },
    prev: function() {
      currentThemeIdx = (currentThemeIdx + THEMES.length - 1) % THEMES.length;
      TetrisTheme.set(currentThemeIdx);
    },
    load: function() {
      if (typeof localStorage !== 'undefined') {
        const idx = parseInt(localStorage.getItem('tetrisThemeIdx'), 10);
        if (!isNaN(idx) && idx >= 0 && idx < THEMES.length) {
          currentThemeIdx = idx;
        }
      }
    }
  };
  TetrisTheme.load();
  if (typeof global !== 'undefined') {
    global.TetrisTheme = TetrisTheme;
  }
})(typeof window !== 'undefined' ? window : this);
