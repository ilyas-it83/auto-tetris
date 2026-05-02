// renderer.js
// Tetris Renderer with Particle System
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.Renderer = factory().Renderer;
        root.ParticleSystem = factory().ParticleSystem;
        root.TetrisParticleToggle = function(on) {
            if (root.renderer && root.renderer.setParticlesEnabled) {
                root.renderer.setParticlesEnabled(!!on);
            }
        };
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function () {
// ---- PARTICLE SYSTEM ----
class Particle {
    constructor(x, y, color, vx, vy, size, fadeSpeed, gravity, lineType, isTspin = false, options = {}) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = vx;
        this.vy = vy;
        this.size = size;
        this.alpha = 1;
        this.fadeSpeed = fadeSpeed;
        this.gravity = gravity;
        this.age = 0;
        this.maxAge = options.maxAge || 80;
        this.type = lineType;
        this.isTspin = isTspin;
        this.twist = options.twist || 0;
        this.rotate = options.rotate || 0;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        if (this.gravity) this.vy += this.gravity;
        this.alpha -= this.fadeSpeed;
        this.alpha = Math.max(this.alpha, 0);
        this.age++;
    }
    isAlive() {
        return this.alpha > 0 && this.age < this.maxAge;
    }
}

class ParticleSystem {
    constructor(poolSize = 384) {
        this.particles = [];
        this.pool = [];
        for (let i = 0; i < poolSize; i++) {
            this.pool.push(new Particle(0, 0, '#fff', 0, 0, 1, 1, 0, 1));
        }
        this.poolSize = poolSize;
        this.active = true; // Toggleable
        this.lastScreenShake = 0;
        this.screenShakeTimer = 0;
        this.screenShakeStrength = 0;
        this.shakePhase = 0;
    }
    emitBurst(args) {
        // Args: {cols, row, colors, type, canvasSize, blockSize, xOffset, yOffset, nLines, isTspin}
        if (!this.active) return;
        let cols = args.cols || 10;
        let row = args.row || 0;
        let colors = args.colors || [];
        let type = args.type || 'single';
        let blockSize = args.blockSize || 30;
        let xOffset = args.xOffset || 0;
        let yOffset = args.yOffset || 0;
        let nLines = args.nLines || 1;
        let isTspin = !!args.isTspin;
        // Calculate burst amount/effects
        let burstStrength = [16, 28, 40, 64][Math.min(nLines-1,3)] || 16;
        if (type === 'tspin') burstStrength = 32 + nLines*8;
        if (type === 'tetris') burstStrength = 80; // Explosive
        for (let c = 0; c < cols; c++) {
            if (!colors[c]) continue;
            let color = colors[c];
            for (let i = 0; i < Math.floor(burstStrength / cols); i++) {
                let baseX = c * blockSize + blockSize/2 + xOffset;
                let baseY = row * blockSize + blockSize/2 + yOffset;
                let angle = Math.random() * 2 * Math.PI;
                let speed = 1.1 + Math.random() * 2.2 + (type==='tetris'?0.7:0) + (isTspin ? 0.6 : 0);
                if (type==='tspin') angle += Math.PI/2 + (Math.random()-0.5);
                else if (type==='tetris') speed *= 1.3 + Math.random()*0.9;
                let vx = Math.cos(angle) * speed;
                let vy = Math.sin(angle) * speed - 0.5;
                let size = Math.random() * 0.28 + 0.18;
                let fade = 0.01 + Math.random() * 0.014;
                let gravity = 0.07 + Math.random()*0.035 + (type==='tetris'?0.04:0.0);
                let twist = isTspin ? (Math.random()*Math.PI*2) : 0;
                let rotate = isTspin ? (Math.random()*0.25-0.125) : 0;
                // Get from pool or create
                let p = this.pool.length > 0 ? this.pool.pop() : new Particle(0,0,'#fff',0,0,0,1,1,0);
                // Use Object.assign rather than calling Particle constructor functionally (in browser/Node)
                p.x = baseX;
                p.y = baseY;
                p.color = color;
                p.vx = vx;
                p.vy = vy;
                p.size = size;
                p.alpha = 1;
                p.fadeSpeed = fade;
                p.gravity = gravity;
                p.age = 0;
                p.maxAge = 96;
                p.type = type;
                p.isTspin = isTspin;
                p.twist = twist;
                p.rotate = rotate;
                this.particles.push(p);
            }
        }
        if (type==='tetris') {
            this.screenShakeTimer = 16;
            this.screenShakeStrength = 10;
            this.shakePhase = 0;
        }
    }
    update() {
        // Update particle logic (for headless/test environments)
        for (let i=this.particles.length-1; i>=0; i--) {
            let p = this.particles[i];
            p.update();
            if (!p.isAlive()) {
                this.pool.push(p);
                this.particles.splice(i, 1);
            }
        }
        if (this.screenShakeTimer > 0) {
            this.screenShakeTimer--;
        }
    }
    updateAndDraw(ctx) {
        if (!this.active) return;
        // Apply screen shake if needed
        if (this.screenShakeTimer > 0 && ctx && ctx.save) {
            let s = this.screenShakeStrength * Math.sin(this.shakePhase);
            ctx.save();
            ctx.translate(s, Math.random()*s*0.3);
            this.shakePhase += Math.PI * 0.5 + Math.random()*0.8;
            this.screenShakeTimer--;
        } else if (ctx && ctx.save) {
            ctx.save();
        }
        for (let i=this.particles.length-1; i>=0; i--) {
            let p = this.particles[i];
            p.update();
            if (ctx && ctx.save) {
                ctx.globalAlpha = Math.max(p.alpha, 0);
                ctx.fillStyle = p.color;
                let px = p.x, py = p.y;
                ctx.save();
                if (p.isTspin) {
                    ctx.translate(px, py);
                    ctx.rotate(p.twist + p.rotate * p.age);
                    ctx.fillRect(-p.size*8/2, -p.size*8/2, p.size*8, p.size*8);
                    ctx.restore();
                } else {
                    ctx.beginPath();
                    ctx.arc(px, py, p.size*6, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.closePath();
                }
                ctx.globalAlpha = 1;
            }
            if (!p.isAlive()) {
                this.pool.push(p);
                this.particles.splice(i, 1);
            }
        }
        if (ctx && ctx.restore) ctx.restore();
    }
    clear() {
        // Clear active particles
        while (this.particles.length > 0) {
            this.pool.push(this.particles.pop());
        }
        this.screenShakeTimer = 0;
    }
    setActive(on) {
        this.active = !!on;
        // Clear all particles if disabling
        if (!this.active) {
            this.clear();
        }
    }
    currentScreenShake() {
        return this.screenShakeTimer > 0;
    }
}

// --- Main Renderer ---
class Renderer {
    constructor(gameCanvas, nextCanvas, game) {
        this.gameCanvas = gameCanvas;
        this.nextCanvas = nextCanvas;
        this.gameCtx = (gameCanvas && gameCanvas.getContext) ? gameCanvas.getContext('2d') : null;
        this.nextCtx = (nextCanvas && nextCanvas.getContext) ? nextCanvas.getContext('2d') : null;
        this.game = game;
        this.blockSize = game.blockSize;
        // Particle system
        this.particleSystem = new ParticleSystem(512);
        // Option: particle fx toggle
        this.particlesEnabled = true;
        if (typeof window !== 'undefined') {
            window.TetrisParticleToggle = (on)=>{this.particlesEnabled = on; this.particleSystem.setActive(on);};
        }
    }
    drawBlock(ctx, x, y, color, size) {
        size = size || this.blockSize;
        if (!ctx) return;
        ctx.fillStyle = color ? color : '#444';
        ctx.fillRect(x * size, y * size, size, size);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x * size, y * size, size, size);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(x * size + 2, y * size + 2, size / 3, size / 3);
    }
    drawGrid() {
        const theme = (typeof window !== 'undefined' && window.TetrisTheme && window.TetrisTheme.currentTheme) ? window.TetrisTheme.currentTheme() : null;
        const boardBg = theme && theme.boardBg ? theme.boardBg : '#000';
        if (this.gameCtx) {
            this.gameCtx.fillStyle = boardBg;
            this.gameCtx.fillRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        }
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
                            if (t && t.pieceColors && t.pieceColors.hasOwnProperty(key)) color = t.pieceColors[key];
                        }
                        this.drawBlock(this.gameCtx, col, row, color);
                    }
                }
            }
        }
        if (this.game.garbageRisingEvent && this.game.garbageRiseRows && this.game.garbageRiseRows.length > 0) {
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
        if (this.drawGarbageBars) this.drawGarbageBars();
        if (typeof this.drawComboEffect === 'function') {
            this.drawComboEffect();
        }
        if (theme && theme.boardFg && this.gameCtx) {
            this.gameCtx.strokeStyle = theme.boardFg;
            this.gameCtx.lineWidth = 2;
            this.gameCtx.strokeRect(0, 0, this.gameCanvas.width, this.gameCanvas.height);
        }
        // --- PARTICLES ---
        if (this.particlesEnabled && this.particleSystem && this.gameCtx) {
            this.particleSystem.updateAndDraw(this.gameCtx);
        }
    }
    // Called by game logic when lines are cleared
    showLineClearParticles(clearedLines, blockColors, effectType) {
        if (!this.particlesEnabled || !this.particleSystem) return;
        // clearedLines: [rowIdx, ...]
        // blockColors: Array of arrays where blockColors[col][i] is color at cleared row for col
        // effectType: 'single', 'double', 'triple', 'tetris', 'tspin' etc
        const nLines = clearedLines.length;
        for (let li = 0; li < clearedLines.length; li++) {
            let row = clearedLines[li];
            let colors = [];
            for (let col = 0; col < this.game.cols; col++) {
                let color = (blockColors && blockColors[col]) ? blockColors[col][li] : null;
                if (!color || color === 'garbage') color = '#fff';
                colors[col] = color;
            }
            this.particleSystem.emitBurst({
                cols: this.game.cols,
                row,
                colors,
                type: effectType,
                canvasSize: {w: this.gameCanvas ? this.gameCanvas.width : 300, h: this.gameCanvas ? this.gameCanvas.height : 600},
                blockSize: this.blockSize,
                xOffset: 0,
                yOffset: 0,
                nLines,
                isTspin: effectType==='tspin'
            });
        }
    }
    setParticlesEnabled(enabled) {
        this.particlesEnabled = !!enabled;
        if (this.particleSystem) this.particleSystem.setActive(this.particlesEnabled);
    }
    drawGarbageBars() {
        // Implement in game.js or here if needed...
    }
    // Add stub for drawComboEffect so that test environments don't break
    drawComboEffect(){}
}

function findPieceColorKey(color, theme) {
    if (!theme || !theme.pieceColors) return color;
    for (let key in theme.pieceColors) {
        if (theme.pieceColors[key] === color) return key;
    }
    return color;
}

return {
    Particle: Particle,
    ParticleSystem: ParticleSystem,
    Renderer: Renderer,
    findPieceColorKey: findPieceColorKey
};
}));
