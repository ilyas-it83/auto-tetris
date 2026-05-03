// matrix-rain.js
// Canvas Matrix Rain effect, layerable, exposes charPool and randomChar\;(function(){
  // Prevent double-definition
  if (typeof window !== "undefined" && window.MatrixRain) return;

  var charPool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%^&*abcdefghijklmnopqrstuvwxyz';
  function randomChar(pool) {
    pool = pool || charPool;
    return pool.charAt(Math.floor(Math.random()*pool.length));
  }

  function MatrixRain(options){
    options = options || {};
    this.parent = options.parent || document.body;
    this.id = options.id || 'matrix-rain-canvas';
    this.charPool = options.charPool || charPool;
    this.randomChar = options.randomChar || randomChar;
    this.zIndex = options.zIndex === undefined ? 0 : options.zIndex;
    this.alpha = options.alpha === undefined ? 0.34 : options.alpha;
    this.fontSize = options.fontSize || 20;
    this.color = options.color || '#00ff41';
    this.fps = options.fps || 60;
    this.autoResize = options.autoResize !== false;
    this.init();
  }
  MatrixRain.prototype.init = function(){
    var canvas = document.getElementById(this.id);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = this.id;
      canvas.style.position = 'absolute';
      canvas.style.left="0"; canvas.style.top="0";canvas.style.width="100%";canvas.style.height="100%";
      canvas.style.pointerEvents = 'none';
      canvas.style.zIndex = String(this.zIndex);
      canvas.style.opacity = this.alpha;
      canvas.setAttribute('aria-hidden','true');
      this.parent.insertBefore(canvas, this.parent.firstChild);
    }
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.setupCanvasSize();
    this.columns = Math.floor(this.canvas.width/this.fontSize);
    this.drops = [];
    for(var i=0;i<this.columns;++i) this.drops[i] = Math.floor(Math.random()*10);
    this._animationFrame = null;
    this._lastFrame = 0;
    this.animate = this.animate.bind(this);
    if(this.autoResize){
      window.addEventListener('resize', this.setupCanvasSize.bind(this));
    }
    this.start();
  };
  MatrixRain.prototype.setupCanvasSize = function(){
    if(this.parent === document.body){
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    } else {
      var rect = this.parent.getBoundingClientRect();
      this.canvas.width = rect.width;
      this.canvas.height = rect.height;
    }
    this.columns = Math.floor(this.canvas.width / this.fontSize);
    this.drops = [];
    for(var i=0;i<this.columns;++i) this.drops[i] = Math.floor(Math.random()*this.canvas.height/this.fontSize);
  };
  MatrixRain.prototype.start = function(){
    if(!this._animationFrame) this._animationFrame = requestAnimationFrame(this.animate);
  };
  MatrixRain.prototype.stop = function(){
    if(this._animationFrame) {
      cancelAnimationFrame(this._animationFrame);
      this._animationFrame = null;
    }
  };
  MatrixRain.prototype.animate = function(ts){
    if (this._lastFrame && (ts - this._lastFrame < 1000/this.fps)) {
      this._animationFrame = requestAnimationFrame(this.animate);
      return;
    }
    this._lastFrame = ts;
    this.ctx.fillStyle = "rgba(0,0,0,0.16)";
    this.ctx.fillRect(0,0,this.canvas.width,this.canvas.height);
    this.ctx.font = this.fontSize+"px monospace";
    this.ctx.fillStyle = this.color;
    for (var i=0;i<this.columns;++i) {
      var char = this.randomChar(this.charPool);
      var x = i * this.fontSize;
      var y = this.drops[i] * this.fontSize;
      this.ctx.fillText(char,x,y);
      if(y>this.canvas.height && Math.random()>0.975){ this.drops[i]=Math.floor(Math.random()*5); }
      this.drops[i]++;
    }
    this._animationFrame = requestAnimationFrame(this.animate);
  };
  MatrixRain.prototype.destroy = function(){
    this.stop();
    if(this.canvas && this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
  };
  // Expose
  if(typeof window!=="undefined"){
    window.MatrixRain = MatrixRain;
    window.MatrixRain_charPool = charPool;
    window.MatrixRain_randomChar = randomChar;
  }
  if(typeof module !=='undefined' && module.exports){
    module.exports = {MatrixRain,charPool,randomChar};
  }
})();
