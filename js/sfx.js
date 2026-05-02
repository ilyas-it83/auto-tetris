// sfx.js
// Sound Effects system for Tetris (Web Audio API, no dependencies)
(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.TetrisSFX = factory();
    }
}(typeof self !== 'undefined' ? self : this, function() {
    // Utility: Seeded random for pitch mod
    function seededRandom(seed) {
        let x = Math.sin(seed) * 10000; return x - Math.floor(x);
    }

    // Helper to constrain
    function clamp(v, min, max) {
        return Math.max(min, Math.min(max, v));
    }

    class TetrisSFX {
        constructor(opts) {
            this.ctx = null;
            this.enabled = true;
            this.muted = false;
            this.musicVolume = 1.0; // not used here
            this.sfxVolume = 0.7;
            this.toneCache = new Map();
            this.pitchSeed = 0;
            this.fx = this._fxTable();
            this._connectUI();
        }
        audioCtx() {
            if (!this.ctx) {
                // Prefer AudioContext, fallback for Safari
                this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            }
            return this.ctx;
        }
        // ---- SFX Table ----
        _fxTable() {
            // All entries: {name, synth(params), duration}
            return {
                'rotate':        { synth: this._blipOsc.bind(this, 'triangle', 0.015, 220, 340), duration: 0.09 },
                'move':          { synth: this._blipOsc.bind(this, 'square', 0.006, 120, 135), duration: 0.04 },
                'softdrop':      { synth: this._blipOsc.bind(this, 'triangle', 0.01, 180, 220), duration: 0.06 },
                'harddrop':      { synth: this._thumpOsc.bind(this, 0.06, 90, 30, 0.7), duration: 0.12 },
                'lineclear1':    { synth: this._chimeOsc.bind(this, 0.14, [300, 210]), duration: 0.18 },
                'lineclear2':    { synth: this._chimeOsc.bind(this, 0.18, [330, 230, 155]), duration: 0.23 },
                'lineclear3':    { synth: this._chimeOsc.bind(this, 0.22, [350, 255, 192, 120]), duration: 0.29 },
                'lineclear4':    { synth: this._chordOsc.bind(this, 0.26, [420, 336, 254, 500]), duration: 0.34 }, // Tetris!
                'levelup':       { synth: this._levelUpFanfare.bind(this), duration: 0.57 },
                'gameover':      { synth: this._buzzerOsc.bind(this, 0.68), duration: 0.7 },
                'holdswap':      { synth: this._blipOsc.bind(this, 'sine', 0.031, 260, 170), duration: 0.12 },
                'tspin':         { synth: this._tspinOsc.bind(this), duration: 0.30 },
            };
        }
        // ---- Sound API ----
        play(name, opts={}) {
            if (!this.enabled || this.muted || this.sfxVolume < 0.01) return;
            let fx = this.fx[name];
            if (!fx) return;
            // Vary pitch for fun
            let vari = (opts.variation===false)? 0 : (Math.random()-0.5)*0.10;
            // Quick rate limit for movement
            if (name==='move') {
                if (!this._moveTimer) this._moveTimer = 0;
                let now = performance.now();
                if (now-this._moveTimer<12) return;
                this._moveTimer = now;
            }
            fx.synth(this.audioCtx(), clamp(this.sfxVolume*(opts.volMult||1),0,1), vari);
        }
        setVolume(v) {
            this.sfxVolume = clamp(Number(v)||0, 0, 1);
            this._updateUI();
        }
        getVolume() {
            return this.sfxVolume;
        }
        toggle(enable) {
            if (typeof enable==='boolean') {
                this.enabled = !!enable;
            } else {
                this.enabled = !this.enabled;
            }
            this._updateUI();
        }
        isEnabled() {
            return this.enabled && !this.muted && this.sfxVolume > 0.01;
        }
        // ----- Synths -----
        _blipOsc(type, len, f0, f1, ctx, vol, pitchVibr) {
            ctx = ctx||this.audioCtx();
            vol = (vol===undefined) ? 0.7 : vol;
            pitchVibr = (pitchVibr||0); // range -0.1..0.1
            let osc = ctx.createOscillator(), g = ctx.createGain();
            osc.type = type;
            let startF = f0*(1+pitchVibr), endF=f1*(1+pitchVibr);
            osc.frequency.setValueAtTime(startF, ctx.currentTime);
            osc.frequency.linearRampToValueAtTime(endF, ctx.currentTime+len*0.85);
            g.gain.value = vol;
            g.gain.setValueAtTime(vol, ctx.currentTime);
            g.gain.linearRampToValueAtTime(0.01, ctx.currentTime+len);
            osc.connect(g).connect(ctx.destination);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime+len);
            setTimeout(()=>{osc.disconnect(); g.disconnect();},(len*1200)|0);
        }
        _thumpOsc(len, baseF, thumpF, thumpV, ctx, vol, vibr) {
            ctx = ctx||this.audioCtx(); vol = (vol===undefined)?0.68:vol; vibr = (vibr||0);
            let osc = ctx.createOscillator(), g = ctx.createGain();
            osc.type='triangle';
            let f1 = baseF*(1+vibr), f2 = thumpF*(1+vibr), v2 = clamp(thumpV+vibr*0.4,0.3,1.1);
            osc.frequency.setValueAtTime(f1, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(f2, ctx.currentTime+len*0.36);
            g.gain.value = vol;
            g.gain.setValueAtTime(vol, ctx.currentTime);
            g.gain.linearRampToValueAtTime(v2, ctx.currentTime+len*0.21);
            g.gain.linearRampToValueAtTime(0.01, ctx.currentTime+len);
            osc.connect(g).connect(ctx.destination);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime+len);
            setTimeout(()=>{osc.disconnect(); g.disconnect();}, (len*1200)|0);
        }
        _chimeOsc(len, freqs, ctx, vol, vibr) {
            ctx=ctx||this.audioCtx(); vol=(vol===undefined)?0.38:vol; vibr = (vibr||0);
            for (let i=0; i<freqs.length; ++i) {
                let osc = ctx.createOscillator(), g = ctx.createGain();
                osc.type = (i==0)?'triangle':'sine';
                let baseF = freqs[i]+freqs[i]*vibr*0.23;
                osc.frequency.setValueAtTime(baseF, ctx.currentTime);
                g.gain.value = vol/(1+(i*0.7));
                g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
                g.gain.linearRampToValueAtTime(0.01, ctx.currentTime+len*(1-0.12*i));
                osc.connect(g).connect(ctx.destination);
                osc.start(ctx.currentTime);
                osc.stop(ctx.currentTime+len);
                setTimeout(()=>{osc.disconnect(); g.disconnect();}, (len*1200)|0);
            }
        }
        _chordOsc(len, freqs, ctx, vol, vibr) {
            ctx=ctx||this.audioCtx(); vol=(vol===undefined)?0.5:vol; vibr = (vibr||0);
            for (let i=0; i<freqs.length; ++i) {
                let osc = ctx.createOscillator(), g = ctx.createGain();
                osc.type = ([0,3].includes(i))?'triangle':'sine';
                let baseF = freqs[i]+freqs[i]*vibr*(0.25+0.07*i);
                osc.frequency.setValueAtTime(baseF, ctx.currentTime);
                g.gain.value = vol/(1+(i*0.6));
                g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
                g.gain.linearRampToValueAtTime(0.01, ctx.currentTime+len*(0.93-0.12*i));
                osc.connect(g).connect(ctx.destination);
                osc.start(ctx.currentTime);
                osc.stop(ctx.currentTime+len);
                setTimeout(()=>{osc.disconnect(); g.disconnect();}, (len*1200)|0);
            }
        }
        _levelUpFanfare(ctx, vol, vibr) {
            ctx=ctx||this.audioCtx(); vol=(vol===undefined)?0.7:vol; vibr=(vibr||0);
            // Play three ascending bell triad
            this._chimeOsc(0.18,[350, 522], ctx, vol, vibr);
            setTimeout(()=> this._chimeOsc(0.16,[400, 710], ctx, vol, vibr+0.03),110);
            setTimeout(()=> this._chordOsc(0.25,[570,330,800], ctx, vol, vibr+0.017),210);
        }
        _buzzerOsc(len, ctx, vol, vibr) {
            ctx=ctx||this.audioCtx(); vol=(vol===undefined)?0.6:vol; vibr=(vibr||0);
            let osc = ctx.createOscillator(), g = ctx.createGain();
            osc.type='square';
            let baseF = 98*(1+vibr);
            osc.frequency.setValueAtTime(baseF, ctx.currentTime);
            osc.frequency.linearRampToValueAtTime(55, ctx.currentTime+len*1.01);
            g.gain.value = vol;
            g.gain.setValueAtTime(vol, ctx.currentTime);
            g.gain.linearRampToValueAtTime(0.01, ctx.currentTime+len);
            osc.connect(g).connect(ctx.destination);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime+len);
            setTimeout(()=>{osc.disconnect(); g.disconnect();}, (len*1300)|0);
        }
        _tspinOsc(ctx, vol, vibr) {
            ctx=ctx||this.audioCtx(); vol=(vol===undefined)?0.55:vol; vibr = (vibr||0);
            this._blipOsc('triangle', 0.09, 480, 360, ctx, vol, vibr);
            setTimeout(()=>{
                this._chimeOsc(0.14, [580, 280], ctx, clamp(vol*0.9,0,1), vibr+0.06);
            }, 45);
        }
        // ----- UI Integration -----
        _connectUI() {
            // Setup basic controls: volume slider & toggle
            if (typeof document==='undefined') return;
            let controlsArea = document.querySelector('.controls');
            if (!controlsArea) return;
            // SFX Volume slider
            let volumeSpan = document.createElement('span');
            volumeSpan.style.marginTop = '10px';
            volumeSpan.style.display = 'block';
            volumeSpan.innerHTML = `<label for="tetris-sfx-volume" style="color:#fff;font-size:0.9em;padding-right:5px">SFX:</label>
                <input type="range" id="tetris-sfx-volume" min="0" max="100" value="${Math.round(this.sfxVolume*100)}" style="vertical-align:middle;width:85px" />
                <span id="tetris-sfx-volume-label">${Math.round(this.sfxVolume*100)}</span>%`;
            controlsArea.appendChild(volumeSpan);
            let vSlider = document.getElementById('tetris-sfx-volume');
            vSlider.addEventListener('input', (e)=> {
                this.setVolume(Number(e.target.value)/100);
                document.getElementById('tetris-sfx-volume-label').textContent=e.target.value;
            });
            // SFX toggle
            let toggleWrap = document.createElement('span');
            toggleWrap.style.marginLeft="12px";
            let cbx = document.createElement('input');
            cbx.type = 'checkbox';
            cbx.id = 'tetris-sfx-enable';
            cbx.checked = this.enabled;
            cbx.style.verticalAlign='middle';
            cbx.style.marginLeft='7px';
            toggleWrap.appendChild(cbx);
            let cblab = document.createElement('label');
            cblab.textContent = 'SFX';
            cblab.setAttribute('for','tetris-sfx-enable');
            cblab.style.color='#fff';
            cblab.style.fontSize='0.92em';
            cblab.style.marginLeft='4px';
            toggleWrap.appendChild(cblab);
            volumeSpan.appendChild(toggleWrap);
            cbx.addEventListener('change', (e)=>{
                this.toggle(e.target.checked);
            });
        }
        _updateUI() {
            if (typeof document==='undefined') return;
            let vSlider = document.getElementById('tetris-sfx-volume');
            if (vSlider) vSlider.value = Math.round(this.sfxVolume*100);
            let label = document.getElementById('tetris-sfx-volume-label');
            if (label) label.textContent = Math.round(this.sfxVolume*100);
            let cbx = document.getElementById('tetris-sfx-enable');
            if (cbx) cbx.checked = this.enabled;
        }
    }
    return new TetrisSFX();
}));
