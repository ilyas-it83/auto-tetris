// renderer.js
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Renderer = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function () {
    // Helper to find color key from value
    function findPieceColorKey(color, t) {
        if (!t || !t.pieceColors) return null;
        for (let k in t.pieceColors) if (t.pieceColors[k] === color) return k;
        return null;
    }

    class Renderer {
        constructor(gameCanvas, nextCanvas, game) {
            this.gameCanvas = gameCanvas;
            this.nextCanvas = nextCanvas;
            this.gameCtx = gameCanvas.getContext('2d');
            this.nextCtx = nextCanvas.getContext('2d');
            this.game = game;
            this.blockSize = game.blockSize;
            // Animation state
            this.animState = {
                gameOverActive: false,
                victoryActive: false,
                overlayAlpha: 0,
                shake: 0,
                t: 0,
                effects: [],
                scoreToDisplay: 0,
                confetti: [],
                fireworks: [],
                trophyShow: false
            };
        }

        // Game Over Animation Entry Point
        startGameOverAnimation(finalScore, isHighScore, onComplete) {
            this.animState.gameOverActive = true;
            this.animState.victoryActive = false;
            this.animState.overlayAlpha = 0;
            this.animState.shake = 0;
            this.animState.t = 0;
            this.animState.effects = [];
            this.animState.scoreToDisplay = 0;
            this.animState.finalScore = finalScore;
            this.animState.isHighScore = !!isHighScore;
            this.animState.onComplete = onComplete;
            this.animState.confetti = [];
            this.animState.fireworks = [];
            this.animState.trophyShow = false;
            // For scoring animation
            this.animState.scoreStep = Math.max(Math.floor(finalScore/40), 1);
            // For overlay fade timing
            this.animState.overlayAlpha = 0;

            // Focus overlay element
            this.mountGameOverScreen();
        }

        // Victory Animation Entry Point
        startVictoryAnimation(finalScore, statsObj, onComplete) {
            this.animState.victoryActive = true;
            this.animState.gameOverActive = false;
            this.animState.overlayAlpha = 0;
            this.animState.t = 0;
            this.animState.shake = 0;
            this.animState.effects = [];
            this.animState.scoreToDisplay = 0;
            this.animState.finalScore = finalScore;
            this.animState.statsObj = statsObj;
            this.animState.onComplete = onComplete;
            this.animState.confetti = [];
            this.animState.fireworks = [];
            this.animState.trophyShow = true;
            this.animState.scoreStep = Math.max(Math.floor(finalScore / 40), 1);

            this.mountVictoryScreen();
        }

        //---
        mountGameOverScreen() {
            if (typeof document === 'undefined') return;
            let root = document.getElementById('tetris-overlay');
            if (!root) {
                root = document.createElement('div');
                root.id = 'tetris-overlay';
                document.body.appendChild(root);
            }
            root.innerHTML = `
        <div id="gameover-popup" class="gameover-popup">
            <div class="gameover-title" id="game-over-title">GAME OVER</div>
            <div class="final-score-label">Score</div>
            <div class="final-score" id="final-score">0</div>
            <div id="confetti-container"></div>
            <div class="go-buttons">
                <button id="play-again-btn">Play Again</button>
                <button id="menu-btn">Menu</button>
                <button id="share-score-btn">Share Score</button>
            </div>
            <div id="highscore-badge" class="highscore-badge" style="display:none">🎉 High Score! 🎉</div>
        </div>`;
            root.style.display = 'flex';
            setTimeout(()=> {
                document.getElementById('game-over-title').classList.add('pop-in');
            }, 30);
            // Buttons
            document.getElementById('play-again-btn').onclick = ()=>window.location.reload();
            document.getElementById('menu-btn').onclick = ()=>window.location.href = window.location.pathname;
            document.getElementById('share-score-btn').onclick = ()=> {
                let text = 'I scored ' + this.animState.finalScore + ' in Auto-Playing Tetris!';
                if (navigator.share) {
                    navigator.share({ title: 'Auto-Playing Tetris!', text, url: window.location.href });
                } else {
                    this.animateShareButton();
                    try {
                        navigator.clipboard.writeText(window.location.href + '\n' + text);
                    } catch{}
                }
            };
            if(this.animState.isHighScore) {
                document.getElementById('highscore-badge').style.display = 'block';
            }
        }
        mountVictoryScreen() {
            if (typeof document === 'undefined') return;
            let root = document.getElementById('tetris-overlay');
            if (!root) {
                root = document.createElement('div');
                root.id = 'tetris-overlay';
                document.body.appendChild(root);
            }
            root.innerHTML = `
        <div id="victory-popup" class="victory-popup">
            <div class="victory-title" id="victory-title">VICTORY!</div>
            <div id="trophy-icon">🏆</div>
            <div class="final-score-label">Score</div>
            <div class="final-score" id="final-score">0</div>
            <div class="victory-stats" id="victory-stats"></div>
            <div id="confetti-container"></div>
            <div class="go-buttons">
                <button id="play-again-btn">Play Again</button>
                <button id="menu-btn">Menu</button>
                <button id="share-score-btn">Share Score</button>
            </div>
        </div>`;
            root.style.display = 'flex';
            setTimeout(()=> {
                document.getElementById('victory-title').classList.add('pop-in');
                document.getElementById('trophy-icon').classList.add('pop-shake');
            }, 60);
            // Stats summary
            let stats = this.animState.statsObj;
            let summaryHTML = '';
            if(stats) {
                for(let k in stats) {
                    summaryHTML += `<div><span>${k}:</span> <b>${stats[k]}</b></div>`;
                }
            }
            document.getElementById('victory-stats').innerHTML = summaryHTML;
            // Buttons
            document.getElementById('play-again-btn').onclick = ()=>window.location.reload();
            document.getElementById('menu-btn').onclick = ()=>window.location.href = window.location.pathname;
            document.getElementById('share-score-btn').onclick = ()=>{
                let text = 'I beat the Tetris challenge mode with ' + this.animState.finalScore + ' points!';
                if (navigator.share) {
                    navigator.share({ title: 'Auto-Playing Tetris!', text, url: window.location.href });
                } else {
                    this.animateShareButton();
                    try {
                        navigator.clipboard.writeText(window.location.href + '\n' + text);
                    } catch{}
                }
            }
        }

        // Button fun bounce
        animateShareButton() {
            if (typeof document === 'undefined') return;
            let btn = document.getElementById('share-score-btn');
            if (!btn) return;
            btn.classList.remove('bounce');
            // force reflow
            btn.offsetWidth;
            btn.classList.add('bounce');
        }

        // --- Animations ---
        updateAnimationFrame() {
            if (!(this.animState.gameOverActive || this.animState.victoryActive)) return;
            this.animState.t++;
            // Overlay darken
            if(this.animState.overlayAlpha < 1.0) {
                this.animState.overlayAlpha += 0.03;
            }
            // Score counting up
            if(this.animState.scoreToDisplay < this.animState.finalScore) {
                this.animState.scoreToDisplay += this.animState.scoreStep;
                if(this.animState.scoreToDisplay > this.animState.finalScore)
                    this.animState.scoreToDisplay = this.animState.finalScore;
            }
            // For game over: block fill & crumbling
            if(this.animState.gameOverActive && this.animState.t < 50) {
                let grid = this.game.grid;
                let rowToGray = Math.floor(this.game.rows * this.animState.t / 50);
                for(let r=0;r<rowToGray;r++) {
                    for(let c=0;c<this.game.cols;c++) {
                        if(grid[r][c]) grid[r][c] = '#777';
                    }
                }
                // Increasingly shake
                if(this.animState.t > 25) this.animState.shake = Math.floor(6 * Math.sin(this.animState.t * 0.4));
            }
            // Victory confetti particles
            if(this.animState.victoryActive && this.animState.t<=80) {
                if(this.animState.t%4===0 && this.animState.confetti.length<180) {
                    for(let i=0;i<6;i++) this.spawnConfetti();
                }
            }
            // Animate Confetti/Fireworks
            this.animState.confetti.forEach(confetti => this.moveConfetti(confetti));
            this.animState.fireworks.forEach(firework => this.moveFirework(firework));
            // Remove stopped/confetti
            this.animState.confetti = this.animState.confetti.filter(c=>!c.done);
            this.animState.fireworks = this.animState.fireworks.filter(f=>!f.done);
            // Start fireworks at end
            if(this.animState.victoryActive && this.animState.t===50) {
                for(let i=0; i<4; i++) this.spawnFirework();
            }

            // Call draw overlay
            this.drawOverlay();

            // Animate Final Score
            if (typeof document !== 'undefined') {
                let scoreElem = document.getElementById('final-score');
                if(scoreElem) scoreElem.textContent = this.animState.scoreToDisplay;
                // Stats (animated countup...)
                if(this.animState.victoryActive && this.animState.t < 45) {
                    let stats = this.animState.statsObj, el=document.getElementById('victory-stats');
                    if (el && stats) {
                        let html = '';
                        for (let k in stats) {
                            let v = stats[k];
                            if(typeof v==='number') {
                                let shown = Math.min(Math.round((this.animState.t / 45)*v), v);
                                html += `<div><span>${k}:</span> <b>${shown}</b></div>`;
                            } else {
                                html += `<div><span>${k}:</span> <b>${v}</b></div>`;
                            }
                        }
                        el.innerHTML = html;
                    }
                }
            }
        }
        // --- Confetti / Firework Functions ---
        spawnConfetti() {
            // Spawn at random x, 0
            let width = this.gameCanvas.offsetWidth || this.gameCanvas.width || 300;
            let colors = ['#ffd700', '#4fc3f7', '#42e695', '#ff5252', '#fff176', '#fff', '#03dac5'];
            this.animState.confetti.push({
                x: Math.random()*width,
                y: 0,
                dx: Math.random()*1.5-0.75,
                dy: 2+Math.random()*2,
                color: colors[Math.floor(Math.random()*colors.length)],
                r: 8+Math.random()*6,
                angle: Math.random()*360,
                dr: Math.random()*7-3.5,
                alpha: 1,
                done: false
            });
        }
        moveConfetti(c) {
            c.x += c.dx;
            c.y += c.dy;
            c.dy += 0.13;
            c.angle += c.dr;
            c.alpha -= 0.006;
            let height = this.gameCanvas.offsetHeight || this.gameCanvas.height || 600;
            if (c.y > height || c.alpha<=0) c.done = true;
        }
        drawConfetti(ctx) {
            this.animState.confetti.forEach(cf=>{
                ctx.save();
                ctx.globalAlpha = Math.max(0,cf.alpha);
                ctx.translate(cf.x, cf.y);
                ctx.rotate(cf.angle * Math.PI/180);
                ctx.fillStyle = cf.color;
                ctx.fillRect(-cf.r/2, -cf.r/4, cf.r, cf.r/2);
                ctx.restore();
            });
        }
        spawnFirework() {
            let width = this.gameCanvas.offsetWidth || this.gameCanvas.width || 300;
            let height = this.gameCanvas.offsetHeight || this.gameCanvas.height || 600;
            for(let j=0;j<1+Math.floor(Math.random()*2);j++) {
                let n = 24;
                let x = width/3 + Math.random()*width/3;
                let y = 100+Math.random()*40;
                let color = [
                    '#ffd700','#4fc3f7','#e57373','#81c784','#fff176','#fff','#4dd0e1','#ce93d8','#ff8a65'][Math.floor(Math.random()*9)];
                for(let i=0;i<n;i++) {
                    let ang = 2*Math.PI*i/n + Math.random()*0.12,
                        v = 3+Math.random()*2;
                    this.animState.fireworks.push({
                        x,y,
                        dx: Math.cos(ang)*v,
                        dy: Math.sin(ang)*v,
                        r: 2+Math.random()*2,
                        color,
                        alpha: 1,
                        step: 0,
                        done: false
                    });
                }
            }
        }
        moveFirework(f) {
            f.x += f.dx;
            f.y += f.dy;
            f.dy += 0.07;
            f.alpha *= 0.97;
            f.step++;
            if(f.alpha<0.04||f.step>28) f.done = true;
        }
        drawFireworks(ctx) {
            this.animState.fireworks.forEach(fw=>{
                ctx.save();
                ctx.globalAlpha = Math.max(0,fw.alpha);
                ctx.beginPath();
                ctx.arc(fw.x, fw.y, fw.r, 0, 2*Math.PI);
                ctx.fillStyle = fw.color;
                ctx.shadowColor = fw.color;
                ctx.shadowBlur = 10;
                ctx.fill();
                ctx.restore();
            });
        }

        // ---- Draw overlay (Fade, text, effects) ----
        drawOverlay() {
            let canvas = this.gameCanvas;
            let ctx = canvas.getContext('2d');

            if(this.animState.shake && this.animState.shake!==0) {
                let dx = Math.random()*this.animState.shake-this.animState.shake/2;
                let dy = Math.random()*this.animState.shake-this.animState.shake/2;
                ctx.save();
                ctx.translate(dx,dy);
            }
            // Draw overlay
            ctx.save();
            ctx.globalAlpha = Math.min(this.animState.overlayAlpha, 0.95);
            ctx.fillStyle = 'rgba(10,10,30,0.97)';
            ctx.fillRect(0,0,canvas.width,canvas.height);
            ctx.restore();
            // Confetti & Fireworks
            if(this.animState.confetti.length>0) this.drawConfetti(ctx);
            if(this.animState.fireworks.length>0) this.drawFireworks(ctx);
            // Pop-in title/effects are handled by DOM overlay
            if(this.animState.shake && this.animState.shake!==0) {
                ctx.restore();
            }
        }

        // --- Existing Functions ---
        drawBlock(ctx, x, y, color, size = this.blockSize) {
            ctx.fillStyle = color ? color : '#444';
            ctx.fillRect(x * size, y * size, size, size);
            ctx.strokeStyle = 'rgba(0,0,0,0.25)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x * size, y * size, size, size);
            ctx.fillStyle = 'rgba(255,255,255,0.16)';
            ctx.fillRect(x * size + 2, y * size + 2, size / 3, size / 3);
        }

        drawGrid() {
            const theme = (typeof window !== 'undefined' && window.TetrisTheme) ? window.TetrisTheme.currentTheme() : null;
            const boardBg = theme && theme.boardBg ? theme.boardBg : '#000';
            this.gameCtx.fillStyle = boardBg;
            this.gameCtx.fillRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
            for (let row = 0; row < this.game.rows; row++) {
                for (let col = 0; col < this.game.cols; col++) {
                    if (this.game.grid[row][col]) {
                        if (this.game.grid[row][col] === 'garbage') {
                            this.drawBlock(this.gameCtx, col, row, '#990000');
                        } else {
                            // Get color from theme if possible
                            let color = this.game.grid[row][col];
                            if (typeof window !== 'undefined' && window.TetrisTheme) {
                                let t = window.TetrisTheme.currentTheme();
                                let key = findPieceColorKey(color, t);
                                if (t && t.pieceColors && key in t.pieceColors) color = t.pieceColors[key];
                            }
                            this.drawBlock(this.gameCtx, col, row, color);
                        }
                    }
                }
            }
            if (this.game.garbageRisingEvent && this.game.garbageRiseRows.length > 0) {
                let riseRows = this.game.garbageRiseRows.length;
                let progress = Math.max(this.game.garbageRiseTimer / 24, 0);
                for (let i = 0; i < riseRows; i++) {
                    let y = this.game.rows - riseRows + i + progress * riseRows;
                    for (let col = 0; col < this.game.cols; col++) {
                        if (this.game.garbageRiseRows[i][col] === 'garbage') {
                            this.drawBlock(this.gameCtx, col, y, '#990000');
                        } else {
                            this.drawBlock(this.gameCtx, col, y, '#222');
                        }
                    }
                }
            }
            if (typeof this.drawGarbageBars === 'function') this.drawGarbageBars();
            if (typeof this.drawComboEffect === 'function') this.drawComboEffect();
            if (theme && theme.boardFg) {
                this.gameCtx.strokeStyle = theme.boardFg;
                // ... rest of existing renderer code ...
            }
        }

        // Placeholder if not present in vanilla JS env
        drawGarbageBars() {
            // No-op for now, can be extended
        }
    }

    return Renderer;
}));
