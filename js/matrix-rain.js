// matrix-rain.js
// Matrix Rain animation: Canvas-based, layered behind game board, with adjustable settings
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.MatrixRain = factory();
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function () {
    // Character pool: Katakana + Latin + Numbers
    const katakana = [
        '\u30a2', '\u30ab', '\u30b5', '\u30bf', '\u30ca', '\u30cf', '\u30de', '\u30e4', '\u30e9', '\u30ef',
        '\u30a4', '\u30ad', '\u30b7', '\u30c1', '\u30cb', '\u30d2', '\u30df', '\u30ea',
        '\u30a6', '\u30af', '\u30b9', '\u30c4', '\u30cc', '\u30d5', '\u30e0', '\u30e6', '\u30eb',
        '\u30a8', '\u30b1', '\u30bb', '\u30c6', '\u30cd', '\u30d8', '\u30e1', '\u30ec',
        '\u30aa', '\u30b3', '\u30bd', '\u30c8', '\u30ce', '\u30db', '\u30e2', '\u30e8', '\u30ed',
        '\u30f4', '\u30f3', '\u30f2', '\u30d1', '\u30d4', '\u30d7', '\u30da', '\u30dd'
    ].map(function(ch) { return ch.charAt(0) === '\\' ? eval("'" + ch + "'") : ch; });
    const latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.split('');
    const charPool = katakana.concat(latin);

    function randomChar() {
        return charPool[Math.floor(Math.random() * charPool.length)];
    }

    // Polyfill minimal canvas for Node/browser
    function createCanvasShim(width, height) {
        // In Node.js, return a stub canvas
        if (typeof window === 'undefined') {
            // Node.js: Provide a stub object for tests
            return {
                id: 'matrix-rain-canvas',
                style: {},
                width: width,
                height: height,
                getContext: function(type) {
                    // Return dummy API for context
                    return {
                        save: function(){},
                        restore: function(){},
                        fillRect: function(){},
                        clearRect: function(){},
                        fillStyle: '',
                        globalAlpha: 1,
                        font: '',
                        textAlign: '',
                        shadowColor: '',
                        shadowBlur: 0,
                        strokeStyle: '',
                        lineWidth: 1,
                        fillText: function(){},
                        beginPath: function(){},
                        closePath: function(){},
                        moveTo: function(){},
                        lineTo: function(){},
                        stroke: function(){},
                        globalCompositeOperation: '',
                        width: width,
                        height: height
                    };
                }
            };
        }
        // In browser, use standard canvas
        if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
            var canvas = document.createElement('canvas');
            canvas.id = 'matrix-rain-canvas';
            canvas.width = width;
            canvas.height = height;
            return canvas;
        }
        // Fallback generic blank
        return {
            id: 'matrix-rain-canvas',
            style: {},
            width: width,
            height: height,
            getContext: function() { return {}; }
        };
    }

    class MatrixRain {
        constructor(container, opts) {
            // options: { density, speed }
            this.container = container || {
                offsetWidth: 300,
                offsetHeight: 600,
                appendChild: function(){}
            };
            opts = opts || {};
            this.density = opts.density !== undefined ? opts.density : 50;
            this.speed = opts.speed !== undefined ? opts.speed : 60;
            this.blur = opts.blur !== undefined ? opts.blur : 0.7;
            this.opacity = opts.opacity !== undefined ? opts.opacity : 0.12;
            this.fade = opts.fade !== undefined ? opts.fade : 0.5;
            this.minFontSize = opts.minFontSize !== undefined ? opts.minFontSize : 16;
            this.maxFontSize = opts.maxFontSize !== undefined ? opts.maxFontSize : 26;
            this.active = false;
            this.columns = [];
            this.animationTimer = null;
            this.canvas = null;
            this.ctx = null;
            this.settings = {
                density: this.density,
                speed: this.speed,
                opacity: this.opacity,
                fade: this.fade,
                blur: this.blur
            };
            this.fontSize = this.minFontSize;
        }
        init() {
            if (this.canvas) return;
            var width = this.container.offsetWidth || 300;
            var height = this.container.offsetHeight || 600;
            this.canvas = createCanvasShim(width, height);
            this.canvas.id = 'matrix-rain-canvas';
            this.canvas.style = this.canvas.style || {};
            this.canvas.style.position = 'absolute';
            this.canvas.style.top = '0';
            this.canvas.style.left = '0';
            this.canvas.style.width = '100%';
            this.canvas.style.height = '100%';
            this.canvas.style.pointerEvents = 'none';
            this.canvas.style.zIndex = '1';
            this.canvas.style.transition = 'opacity 0.4s';
            this.canvas.width = width;
            this.canvas.height = height;
            if (this.canvas.style) {
                this.canvas.style.filter = 'blur(' + (this.blur * 4) + 'px)';
            }
            if (typeof this.container.appendChild === 'function') {
                this.container.appendChild(this.canvas);
            }
            if (typeof this.canvas.getContext === 'function') {
                this.ctx = this.canvas.getContext('2d');
            }
            if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
                window.addEventListener('resize', () => this.resize());
            }
            this.resize();
        }
        resize() {
            if (!this.container || !this.canvas) return;
            var width = this.container.offsetWidth || 300;
            var height = this.container.offsetHeight || 600;
            this.canvas.width = width;
            this.canvas.height = height;
            this._resetColumns();
        }
        _resetColumns() {
            let width = this.canvas.width;
            let height = this.canvas.height;
            let fontSize = Math.max(this.minFontSize, Math.floor(width / this.density));
            this.fontSize = fontSize;
            let numCols = Math.floor(width / fontSize);
            this.columns = [];
            for (let i = 0; i < numCols; i++) {
                this.columns.push({
                    x: i * fontSize,
                    y: Math.random() * height,
                    chars: []
                });
            }
        }
        start() {
            this.init();
            this.active = true;
            if (this.canvas && this.canvas.style) this.canvas.style.opacity = this.opacity;
            if (!this.animationTimer) {
                var self = this;
                if (typeof window !== 'undefined' && typeof window.setInterval === 'function') {
                    this.animationTimer = window.setInterval(function() { self.draw(); }, this.speed);
                } else if (typeof setInterval === 'function') {
                    this.animationTimer = setInterval(function() { self.draw(); }, this.speed);
                }
            }
        }
        stop() {
            this.active = false;
            if (this.canvas && this.canvas.style) this.canvas.style.opacity = '0';
            if (this.animationTimer) {
                if (typeof window !== 'undefined' && typeof window.clearInterval === 'function') {
                    window.clearInterval(this.animationTimer);
                } else if (typeof clearInterval === 'function') {
                    clearInterval(this.animationTimer);
                }
                this.animationTimer = null;
            }
        }
        draw() {
            if (!this.active || !this.ctx) return;
            const ctx = this.ctx;
            const width = this.canvas.width;
            const height = this.canvas.height;
            if (ctx.save) ctx.save();
            ctx.globalAlpha = 1;
            ctx.fillStyle = `rgba(0,0,0,${this.fade})`;
            if (ctx.fillRect) ctx.fillRect(0, 0, width, height);
            if (ctx.restore) ctx.restore();
            ctx.font = this.fontSize + 'px monospace';
            ctx.textAlign = 'center';
            ctx.shadowColor = '#00ff4a';
            ctx.shadowBlur = this.blur * 8;
            ctx.globalAlpha = this.opacity;
            for (let c = 0; c < this.columns.length; c++) {
                let col = this.columns[c];
                let char = randomChar();
                col.chars.unshift(char);
                if (col.chars.length > height / this.fontSize) {
                    col.chars.pop();
                }
                for (let j = 0; j < col.chars.length; j++) {
                    let intensity = 1 - (j / col.chars.length) * 0.85;
                    ctx.fillStyle = `rgba(0,255,70,${intensity * this.opacity})`;
                    ctx.shadowColor = intensity === 1 ? '#cfc' : '#00ff4a';
                    ctx.shadowBlur = intensity === 1 ? this.blur * 12 : this.blur * 8;
                    if (ctx.fillText) ctx.fillText(col.chars[j], col.x + this.fontSize / 2, col.y - j * this.fontSize);
                }
                col.y += this.fontSize * (0.82 + Math.random() * 0.2);
                if (col.y > height + this.fontSize * 8) {
                    col.y = Math.random() * -50;
                    col.chars = [];
                }
            }
        }
        applySettings(settings) {
            for (let k in settings) {
                if (settings.hasOwnProperty(k)) {
                    this.settings[k] = settings[k];
                    this[k] = settings[k];
                }
            }
            this.resize();
        }
        getSettings() {
            return Object.assign({}, this.settings);
        }
        randomChar() {
            // For testing
            return randomChar();
        }
    }
    // Expose global instance for theme.js/main.js
    if (typeof window !== 'undefined') {
        window.MatrixRain = MatrixRain;
    } else if (typeof module !== 'undefined' && module.exports) {
        module.exports = MatrixRain;
    }
    return MatrixRain;
});
