// accessibility.js
// Enhance keyboard navigation & accessibility for Tetris UI and modals
(function() {
    // Constants
    var skipLink = document.querySelector('.skip-link');
    var mainContent = document.getElementById('main-content');
    var controls = document.querySelector('.controls');
    var shortcutBtn = document.getElementById('show-shortcuts-btn');
    var shortcutHelp = document.getElementById('shortcut-help');
    var shortcutBtnWasExpanded = false;
    var firstFocusable, lastFocusable;
    var modalOverlay = document.getElementById('modal-overlay');
    var closeModalBtn = document.getElementById('close-modal-btn');
    var modal = modalOverlay ? modalOverlay.querySelector('.modal') : null;

    // Focus visible polyfill: Always show visible outline on keyboard focus
    document.body.addEventListener('keydown', function(e) {
        if (e.key === 'Tab') {
            document.body.classList.add('user-is-tabbing');
        }
    });
    document.body.addEventListener('mousedown', function() {
        document.body.classList.remove('user-is-tabbing');
    });

    // Skip to main content link
    if (skipLink && mainContent) {
        skipLink.addEventListener('click', function(e) {
            e.preventDefault();
            mainContent.setAttribute('tabindex', '-1');
            mainContent.focus();
        });
        skipLink.addEventListener('keydown', function(e) {
            if(e.key === 'Enter' || e.key === ' ') {
                mainContent.setAttribute('tabindex', '-1');
                mainContent.focus();
                e.preventDefault();
            }
        });
    }

    // Logical tab order for all controls - nothing extra needed if DOM is in logical order.
    // Set tabindex for canvas and dynamic panels
    var panels = ['game-canvas', 'next-canvas', 'leaderboard-panel', 'tournament-admin', 'tournament-bracket-panel'];
    panels.forEach(function(id) {
        var el = document.getElementById(id);
        if (el) {
            el.setAttribute('tabindex', '0');
        }
    });

    // Focus indicators already styled via CSS :focus-visible / :focus
    // Ensure all UI buttons get proper keyboard activation:
    function handleButtonKeys(e) {
        if ((e.key === 'Enter' || e.key === ' ') && !e.target.disabled) {
            e.preventDefault();
            e.target.click();
        }
    }
    var allBtns = document.querySelectorAll('button');
    allBtns.forEach(function(btn) {
        btn.addEventListener('keydown', handleButtonKeys);
    });

    // Focus indicator for game/canvas on focus
    var gameCanvas = document.getElementById('game-canvas');
    if (gameCanvas) {
        gameCanvas.addEventListener('focus', function() {
            gameCanvas.style.outline = '3px solid #ffd700';
        });
        gameCanvas.addEventListener('blur', function() {
            gameCanvas.style.outline = '';
        });
    }

    // Keyboard shortcuts: Show help popup/region
    if (shortcutBtn && shortcutHelp) {
        shortcutHelp.classList.add('visually-hidden');
        shortcutBtn.setAttribute('aria-expanded', 'false');
        shortcutBtn.setAttribute('tabindex', '0');
        shortcutBtn.addEventListener('click', function() {
            var expanded = shortcutBtn.getAttribute('aria-expanded') === 'true';
            shortcutBtn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
            shortcutHelp.style.display = expanded ? 'none' : 'block';
            if (!expanded) {
                shortcutHelp.classList.remove('visually-hidden');
                shortcutHelp.setAttribute('tabindex', '-1');
                shortcutHelp.focus();
            } else {
                shortcutHelp.classList.add('visually-hidden');
                shortcutHelp.setAttribute('tabindex', '');
            }
        });
        shortcutBtn.addEventListener('keydown', handleButtonKeys);
        // Hide help region on Escape
        shortcutHelp.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                shortcutBtn.setAttribute('aria-expanded', 'false');
                shortcutHelp.style.display = 'none';
                shortcutHelp.classList.add('visually-hidden');
                shortcutBtn.focus();
            }
        });
    }

    // Focus trap in modal dialog (pause)
    if (modalOverlay && closeModalBtn && modal) {
        // Utility: trap focus inside modal
        function trapFocus(e) {
            if (!modalOverlay.style.display || modalOverlay.style.display === 'none') return;
            var FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
            var focusableEls = modalOverlay.querySelectorAll(FOCUSABLE);
            focusableEls = Array.prototype.slice.call(focusableEls).filter(function(el) { return !el.disabled && el.offsetParent!==null; });
            if (!focusableEls.length) return;
            firstFocusable = focusableEls[0];
            lastFocusable = focusableEls[focusableEls.length - 1];
            if (e.key === 'Tab') {
                if (e.shiftKey) {
                    if (document.activeElement === firstFocusable) {
                        e.preventDefault();
                        lastFocusable.focus();
                    }
                } else {
                    if (document.activeElement === lastFocusable) {
                        e.preventDefault();
                        firstFocusable.focus();
                    }
                }
            }
            if (e.key === 'Escape') {
                closeModal();
            }
        }
        // Show/hide logic handled in main.js Pause
        closeModalBtn.addEventListener('keydown', handleButtonKeys);
        closeModalBtn.addEventListener('click', function() { closeModal(); });
        modalOverlay.addEventListener('keydown', trapFocus);
        // Open modal (can be triggered by main.js when paused)
        window.showPauseModal = function() {
            modalOverlay.style.display = 'flex';
            modalOverlay.setAttribute('aria-hidden','false');
            closeModalBtn.focus();
        };
        window.closeModal = function() {
            modalOverlay.style.display = 'none';
            modalOverlay.setAttribute('aria-hidden','true');
            // Focus back to game,
            if (gameCanvas) gameCanvas.focus();
        };
    }
    // Listen for Escape key globally to pause if not in modal
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            // Only act if modal isn't open
            if (!modalOverlay || modalOverlay.style.display === 'none') {
                if (window.pauseGame) {
                    window.pauseGame();
                }
            }
        }
    });
    // Avoid potential keyboard traps: no custom event handlers prevent tab to anywhere else
    // Tab index is logical in DOM, with only panels/tabs added for navigation.
    // Make sure display:none (from modals) disables focus, reveal returns it.
})();
