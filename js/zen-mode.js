// zen-mode.js
(function(global){
const ZenTutorialMessage = `
<b>ZEN MODE</b> — Practice without stress!<br>
<ul style="text-align:left">
 <li>No gravity: pieces do NOT fall until you drop them (DOWN or SPACE)</li>
 <li>No game over: try wild stacks and recovery, learn T-spins, find creative plays</li>
 <li>Use <b>Restart Board</b> to clear mistakes or try setups</li>
 <li>Use <b>Grid Overlay</b>, <b>T-spin Guides</b>, <b>Ghost Piece</b> for visualization</li>
 <li>Press <b>Down</b>/<b>Space</b> to instantly drop the piece</li>
</ul>`;

var ZenModeManager = {
    game: null,
    renderer: null,
    zenOptionsDiv: null,
    tutorialDiv: null,
    init: function(game, renderer){
        this.game = game;
        this.renderer = renderer;
        this.zenOptionsDiv = document.getElementById('zen-options');
        this.tutorialDiv = document.getElementById('zen-tutorial');
        document.getElementById('zen-btn').onclick = this.onZenStart.bind(this);
        document.getElementById('zen-exit-btn').onclick = this.onZenExit.bind(this);
        document.getElementById('zen-reset-board-btn').onclick = this.onZenReset.bind(this);
        document.getElementById('zen-grid-toggle').onchange = this.onGridToggle.bind(this);
        document.getElementById('zen-ghost-toggle').onchange = this.onGhostToggle.bind(this);
        document.getElementById('zen-tspin-toggle').onchange = this.onTspinToggle.bind(this);
        // Keyboard: allow manual drop
        window.addEventListener('keydown', this.handleZenKeydown.bind(this));
    },
    onZenStart: function(e){
        this.game.enableZenMode({
            showGrid: document.getElementById('zen-grid-toggle').checked,
            showGhost: document.getElementById('zen-ghost-toggle').checked,
            showTspin: document.getElementById('zen-tspin-toggle').checked,
            educational: true
        });
        this.tutorialDiv.innerHTML = ZenTutorialMessage;
        this.tutorialDiv.style.display = '';
        this.zenOptionsDiv.style.display = '';
        if(window.ai) ai.disable();
        if(window.renderer) window.renderer.drawGrid();
    },
    onZenExit: function(e){
        this.game.disableZenMode();
        this.tutorialDiv.style.display = 'none';
        this.zenOptionsDiv.style.display = 'none';
        if(window.renderer) window.renderer.drawGrid();
    },
    onZenReset: function(){
        this.game.reset();
        this.game.enableZenMode({
            showGrid: document.getElementById('zen-grid-toggle').checked,
            showGhost: document.getElementById('zen-ghost-toggle').checked,
            showTspin: document.getElementById('zen-tspin-toggle').checked,
            educational: true
        });
        if(window.renderer) window.renderer.drawGrid();
    },
    onGridToggle: function(){
        this.game.zenShowGrid = document.getElementById('zen-grid-toggle').checked;
    },
    onGhostToggle: function(){
        this.game.zenShowGhost = document.getElementById('zen-ghost-toggle').checked;
    },
    onTspinToggle: function(){
        this.game.zenShowTspinGuides = document.getElementById('zen-tspin-toggle').checked;
    },
    handleZenKeydown: function(e){
        if(!this.game.zenMode) return;
        // Allow manual placement: arrows and drop
        if (!this.game.currentPiece) return;
        if (e.code === 'ArrowLeft') {
            this.game.currentPiece.x--;
            if (this.game.collision()) this.game.currentPiece.x++;
        } else if (e.code === 'ArrowRight') {
            this.game.currentPiece.x++;
            if (this.game.collision()) this.game.currentPiece.x--;
        } else if (e.code === 'ArrowUp') {
            this.game.rotate();
        } else if (e.code === 'ArrowDown') {
            this.game.manualDrop();
        } else if (e.code === 'Space') {
            e.preventDefault();
            this.game.manualDrop();
        } else if (e.key === 'r') {
            this.onZenReset();
        }
        if(window.renderer) window.renderer.drawGrid();
    }
};
if (typeof global !== 'undefined') global.ZenModeManager = ZenModeManager;
if (typeof window !== 'undefined') window.ZenModeManager = ZenModeManager;
})(typeof window !== 'undefined' ? window : global);
