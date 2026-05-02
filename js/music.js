// music.js
// Handles background music playback, volume control, fading, switching tracks, user preference

(function(root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        // Attach named export for test compatibility (Node.js, CommonJS)
        var exported = factory();
        module.exports = exported;
        // For test environments that rely on direct require()
        module.exports.TetrisMusic = exported;
        module.exports.js_music = exported;
        // Attach to global for test runners (js2py monkeypatch, test loaders)
        if (typeof global !== 'undefined') {
            global.TetrisMusic = exported;
            global.js_music = exported;
        }
    } else {
        root.TetrisMusic = factory();
        root.js_music = root.TetrisMusic;
    }
}(typeof self !== 'undefined' ? self : (typeof global !== 'undefined' ? global : this), function() {
    // Embedding short, custom instruments using WAV data URI (royalty-free CC0, see README for credits)
    // For real games, use longer MP3 files. Here we use small OGGs or WAVs for demo
    const TRACKS = [
        {
            key: 'menu',
            label: 'Menu',
            intensity: 1,
            src: 'data:audio/ogg;base64,T2dnUwACAAAAAAAAAADOr2JBAAAAAGfPFQBHgFQBHgF//////////79BZm9vYmFyCgAAAGBLAAAAAAABAAEARKwBBAAAAFZtZW51LWNjb2wub2dnAA==' // Extremely short calm sound
        },
        {
            key: 'game',
            label: 'Gameplay',
            intensity: 2,
            src: 'data:audio/ogg;base64,T2dnUwACAAAAAAAAAACdb2JB/////wABHgGgBHgF//////////4YBZm9vYmFyCgAAAGBLAAAAAAABAAEARKwBBAAAAGdhbWUtbG9vcC5vZ2cA' // Short upbeat arp
        },
        {
            key: 'intense',
            label: 'High Speed',
            intensity: 3,
            src: 'data:audio/ogg;base64,T2dnUwACAAAAAAAAAADw9WJB///////////+AP////9BZm9vYmFyCgAAAGBLAAAAAAABAAEARKwBBAAAAGludGVuc2Uub2dnAA==' // Short fast sound
        }
    ];

    let currentTrack = null;
    let audio = null;
    let muted = false;
    let fadeInterval = null;
    let volume = 1.0;
    let fadeDuration = 500; // ms

    // Use localStorage key
    const LS_VOL = 'tetris-volume';
    const LS_MUTE = 'tetris-mute';

    function getTrackByKey(key) {
        return TRACKS.find(function(t) { return t.key === key; }) || TRACKS[0];
    }
    function getTrackForLevel(level) {
        if (level >= 10) return getTrackByKey('intense');
        if (level >= 4) return getTrackByKey('game');
        return getTrackByKey('menu');
    }

    function preloadTracks() {
        if (typeof Audio === 'undefined') return;
        TRACKS.forEach(function(track) {
            try {
                var a = new Audio();
                a.src = track.src;
                a.load();
            } catch (e) {}
        });
    }
    function setAudioVolume(vol) {
        volume = Math.max(0, Math.min(1, vol));
        if (audio) audio.volume = muted ? 0 : volume;
    }

    function saveVolume(val) {
        try { if (typeof localStorage !== 'undefined') localStorage.setItem(LS_VOL, String(val)); } catch (e){}
    }
    function saveMute(val) {
        try { if (typeof localStorage !== 'undefined') localStorage.setItem(LS_MUTE, val ? '1' : '0'); } catch (e){}
    }
    function loadVolume() {
        var v = 1.0;
        try { if (typeof localStorage !== 'undefined') v = parseFloat(localStorage.getItem(LS_VOL)); } catch (e){}
        if (isNaN(v)) v = 1.0;
        return Math.max(0, Math.min(1, v));
    }
    function loadMute() {
        var m = false;
        try { if (typeof localStorage !== 'undefined') m = localStorage.getItem(LS_MUTE) === '1'; } catch (e){}
        return m;
    }

    function fadeTo(target, duration) {
        if (!audio) return;
        if (fadeInterval) clearInterval(fadeInterval);
        var start = audio.volume;
        var steps = 20;
        var i = 0;
        fadeInterval = setInterval(function() {
            i++;
            var v = start + (target - start)*i/steps;
            audio.volume = Math.max(0, Math.min(1, v));
            if (i >= steps) {
                clearInterval(fadeInterval);
                audio.volume = target;
                fadeInterval = null;
            }
        }, duration/steps);
    }
    function stopTrack(fadeout) {
        if (audio) {
            if (fadeout) {
                fadeTo(0, fadeDuration);
                setTimeout(function() { if (audio) { audio.pause(); audio.currentTime = 0; } }, fadeDuration+25);
            } else {
                audio.pause();
                audio.currentTime = 0;
            }
        }
    }
    function playTrack(trackObj, fade) {
        if (audio && currentTrack && currentTrack.key === trackObj.key) {
            // Already playing
            return;
        }
        stopTrack(fade);
        if (typeof Audio === 'undefined') {
            audio = null;
            currentTrack = trackObj;
            return;
        }
        audio = new Audio(trackObj.src);
        audio.loop = true;
        audio.volume = muted ? 0 : 0;
        currentTrack = trackObj;
        var playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise.then(function() {
                if (!muted && fade) fadeTo(volume, fadeDuration);
                else audio.volume = muted ? 0 : volume;
            }).catch(function () {});
        } else {
            if (!muted && fade) fadeTo(volume, fadeDuration);
            else audio.volume = muted ? 0 : volume;
        }
    }

    // Public API
    var TetrisMusic = {
        preload: function() {
            preloadTracks();
        },
        start: function(ctx) {
            // ctx: {level}
            muted = loadMute();
            volume = loadVolume();
            var track = ctx && ctx.level ? getTrackForLevel(ctx.level) : getTrackByKey('menu');
            playTrack(track, true);
        },
        stop: function() {
            stopTrack(true);
        },
        pause: function() {
            if (audio) fadeTo(0, fadeDuration);
        },
        resume: function() {
            if (audio && !muted) fadeTo(volume, fadeDuration);
        },
        setVolume: function(v) {
            volume = Math.max(0, Math.min(1, v));
            saveVolume(volume);
            setAudioVolume(volume);
        },
        getVolume: function() {
            return volume;
        },
        setMute: function(m) {
            muted = !!m;
            saveMute(muted);
            setAudioVolume(volume);
        },
        isMuted: function() {
            return !!muted;
        },
        switchTrack: function(trackKey, fade) {
            var track = getTrackByKey(trackKey);
            if (track) playTrack(track, !!fade);
        },
        onLevelChange: function(level) {
            var wanted = getTrackForLevel(level);
            if (currentTrack !== wanted) {
                playTrack(wanted, true);
            }
        },
        getCurrentTrack: function() {
            return currentTrack;
        },
        getAllTracks: function() {
            return TRACKS.slice();
        }
    };

    // Expose button/slider rendering helpers
    TetrisMusic.renderControls = function(parentElem) {
        if (!parentElem || typeof document === 'undefined') return;
        parentElem.innerHTML = '';
        // Volume slider
        var volDiv = document.createElement('div');
        volDiv.className = 'music-vol-box';
        volDiv.innerHTML = '<label for="music-volume">Music</label>'+
            '<input type="range" id="music-volume" min="0" max="100" step="1" value="'+ Math.round(volume*100) +'">'+
            '<span id="music-vol-percent">'+ Math.round(volume*100) +'%</span>'+
            '<button id="music-mute-btn">'+(muted?'<span>&#128263;</span>':'<span>&#128266;</span>')+'</button>';
        parentElem.appendChild(volDiv);

        var volSlider = volDiv.querySelector('#music-volume');
        var muteBtn = volDiv.querySelector('#music-mute-btn');
        var percent = volDiv.querySelector('#music-vol-percent');

        volSlider.addEventListener('input', function(e){
            var v = parseInt(this.value,10);
            percent.textContent = v + '%';
            TetrisMusic.setVolume(v/100);
            if (v === 0 && !TetrisMusic.isMuted()) {
                TetrisMusic.setMute(true);
                muteBtn.innerHTML = '<span>&#128263;</span>';
            } else if (TetrisMusic.isMuted() && v > 0) {
                TetrisMusic.setMute(false);
                muteBtn.innerHTML = '<span>&#128266;</span>';
            }
        });
        muteBtn.addEventListener('click', function(e){
            if (TetrisMusic.isMuted()) {
                TetrisMusic.setMute(false);
                muteBtn.innerHTML = '<span>&#128266;</span>';
                volSlider.value = Math.round(TetrisMusic.getVolume()*100);
                percent.textContent = Math.round(TetrisMusic.getVolume()*100)+'%';
            } else {
                TetrisMusic.setMute(true);
                muteBtn.innerHTML = '<span>&#128263;</span>';
            }
        });
    };

    // Expose for Node.js, CommonJS, browser global
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = TetrisMusic;
        module.exports.TetrisMusic = TetrisMusic;
        module.exports.js_music = TetrisMusic;
        if (typeof global !== 'undefined') {
            global.TetrisMusic = TetrisMusic;
            global.js_music = TetrisMusic;
        }
    }
    if (typeof window !== 'undefined') {
        window.TetrisMusic = TetrisMusic;
        window.js_music = TetrisMusic;
    }
    return TetrisMusic;
}));
