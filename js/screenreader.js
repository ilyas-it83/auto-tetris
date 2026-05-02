// screenreader.js
// Comprehensive screen reader + audio cue support for tetris events
(function() {
    // Util for ARIA/Audio announcements
    function announce(msg, priority='polite') {
        var live = document.getElementById('sr-live');
        if (live) {
            live.setAttribute('aria-live', priority);
            live.textContent = msg;
        }
    }

    // Utility: describe game state (text-based)
    function describeGameState(game) {
        if (!game) return '';
        var pieceDesc = game.currentPiece ? (game.currentPiece.type || 'Unknown') : 'None';
        var gridDesc = '';
        var occupied = 0, holes = 0;
        if (game.grid && Array.isArray(game.grid)) {
            for (var r=0;r<game.rows;r++)
                for (var c=0;c<game.cols;c++) {
                    if (game.grid[r][c]) occupied++; else holes++;
                }
        }
        return 'Board: ' + occupied + ' blocks placed, ' + holes + ' empty.\n' +
            'Current piece: ' + pieceDesc + '\n' +
            'Score: ' + game.score + '\n' +
            'Lines: ' + game.lines + '\n' +
            'Level: ' + game.level + '\n' +
            'Combo: ' + (typeof game.comboCounter !== 'undefined' ? game.comboCounter : 0);
    }

    // Export describeGameState at global scope for test compatibility
    if (typeof window !== 'undefined') {
        window.describeGameState = describeGameState;
    } else if (typeof global !== 'undefined') {
        global.describeGameState = describeGameState;
    }

    // ARIA region for full game state description, updates every 2 seconds
    setInterval(function() {
        try {
            var descElem = document.getElementById('sr-desc');
            if(descElem && typeof window !== 'undefined' && window.game) {
                descElem.textContent = describeGameState(window.game);
            }
        } catch(e) {}
    }, 2000);

    // Map of piece types to readable names
    var pieceNames = {
        'I': 'I piece', 'O': 'O piece', 'T': 'T piece', 'S': 'S piece', 'Z': 'Z piece', 'J': 'J piece', 'L': 'L piece'
    };

    // Audio Cues: preload sound files
    var cues = {
      'lineClear': null,
      'pieceLock': null,
      'levelUp': null,
      'combo': null
    };
    // Safely assign cues after DOMContentLoaded or immediately if possible
    function assignAudioCues() {
      cues.lineClear = document.getElementById('audio-line-clear');
      cues.pieceLock = document.getElementById('audio-piece-lock');
      cues.levelUp = document.getElementById('audio-level-up');
      cues.combo = document.getElementById('combo-sound');
    }
    function playAudioCue(type) {
      let audio = cues[type];
      if(audio) { try { audio.currentTime = 0; audio.play(); } catch(e){} }
    }

    // Listen for game events announced via custom event dispatch
    function bindGameEvents() {
        document.addEventListener('tetris-piece-spawn', function(e) {
            announce('Piece spawned: ' + (pieceNames[e.detail.type] || e.detail.type), 'assertive');
        });
        document.addEventListener('tetris-lines-cleared', function(e) {
            announce('Lines cleared: ' + e.detail.count, 'assertive');
            playAudioCue('lineClear');
        });
        document.addEventListener('tetris-piece-lock', function(e) {
            announce('Piece locked', 'polite');
            playAudioCue('pieceLock');
        });
        document.addEventListener('tetris-score-update', function(e) {
            announce('Score: ' + e.detail.score, 'polite');
        });
        document.addEventListener('tetris-level-up', function(e) {
            announce('Level up! Now at level ' + e.detail.level, 'assertive');
            playAudioCue('levelUp');
        });
        document.addEventListener('tetris-game-over', function(e) {
            announce('Game over. Final score: ' + e.detail.score, 'assertive');
        });
        document.addEventListener('tetris-menu-nav', function(e) {
            announce('Menu: ' + e.detail.menuItem, 'polite');
        });
        document.addEventListener('tetris-settings-change', function(e) {
            announce('Settings changed: ' + e.detail.setting + ' to ' + e.detail.value, 'polite');
        });
        document.addEventListener('tetris-combo', function(e) {
            announce('Combo! ' + e.detail.count + ' in a row.', 'assertive');
            playAudioCue('combo');
        });
    }

    // Enhance controls with ARIA/key accessibility
    function enhanceControls() {
        var controls = ['start-btn','pause-btn','reset-btn'];
        controls.forEach(function(id) {
            var btn = document.getElementById(id);
            if(btn) {
                btn.setAttribute('role','button');
                btn.setAttribute('tabindex','0');
                btn.addEventListener('keyup',function(ev) {
                    if(ev.key==='Enter' || ev.key===' ') btn.click();
                });
            }
        });
    }

    // Add alt text for all images/icons
    function addAltText() {
        var canvases = document.querySelectorAll('canvas');
        [].forEach.call(canvases,function(c) {
            if(!c.hasAttribute('aria-label')) {
                c.setAttribute('aria-label','Game graphic');
            }
        });
        var imgs = document.querySelectorAll('img');
        [].forEach.call(imgs,function(img){
            if(!img.hasAttribute('alt')) img.setAttribute('alt','Icon');
        });
    }

    // Run after DOM loaded
    function initSR() {
        assignAudioCues();
        bindGameEvents();
        enhanceControls();
        addAltText();
    }
    if(document.readyState==='loading') {
        document.addEventListener('DOMContentLoaded', initSR);
    } else {
        initSR();
    }

    // Export announce and describeGameState for game internals/tests
    if(typeof window !== 'undefined') {
        window.TetrisSR = {
            announce: announce,
            playAudioCue: playAudioCue,
            describeGameState: describeGameState
        };
    } else if(typeof global !== 'undefined') {
        global.TetrisSR = {
            announce: announce,
            playAudioCue: playAudioCue,
            describeGameState: describeGameState
        };
    }
})();
