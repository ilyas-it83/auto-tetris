// crt-filter.js
// Provides CRT effect overlay and controls
(function () {
    const CRT_ENABLED_KEY = 'tetris_crt_enabled';
    const CRT_INTENSITY_KEY = 'tetris_crt_intensity';
    const CRT_DEFAULT_INTENSITY = 'medium';
    const CRT_SCANLINES_ID = 'crt-scanlines-overlay';
    const CRT_PARENT_CLASS = 'crt-screen';
    const CRT_GLOW_CLASS = 'crt-glow';
    const CRT_FLICKER_CLASS = 'crt-flicker';
    const CRT_RGB_CLASS = 'crt-rgb-separation';
    
    // Optionally detect device performance
    function isLowEndDevice() {
        // Simple heuristic: under 2 hardware concurrency or memory < 1GB
        if (window.navigator.hardwareConcurrency && window.navigator.hardwareConcurrency <= 2) return true;
        if (window.navigator.deviceMemory && window.navigator.deviceMemory <= 1) return true;
        // Optionally, check for mobile
        if (/Android|iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream) {
            return true;
        }
        return false;
    }
    function getCRTParent() {
        // Get wrapper div containing canvas for filter stacking
        var parent = document.getElementById('crt-wrapper');
        return parent;
    }
    function getGameCanvas() {
        return document.getElementById('game-canvas');
    }
    function getScanlines() {
        return document.getElementById(CRT_SCANLINES_ID);
    }
    function applyCRTFilter(enabled, intensity) {
        var parent = getCRTParent();
        var scanlines = getScanlines();

        if (!parent) return;
        // Remove all CRT classes
        parent.classList.remove(CRT_PARENT_CLASS, CRT_GLOW_CLASS, CRT_FLICKER_CLASS, 'crt-low', 'crt-medium', 'crt-high', CRT_RGB_CLASS);
        const overlay = scanlines;
        if (overlay) overlay.style.display = 'none';

        if (!enabled) return;
        parent.classList.add(CRT_PARENT_CLASS);
        parent.classList.add('crt-' + intensity);
        // Phosphor glow
        parent.classList.add(CRT_GLOW_CLASS);
        // Flicker effect
        parent.classList.add(CRT_FLICKER_CLASS);
        // RGB color separation (simulate via JS effect)
        parent.classList.add(CRT_RGB_CLASS);
        // Curved border radius is handled via .crt-screen and intensity class
        // Show SVG scanlines overlay
        if (overlay) {
            overlay.style.display = 'block';
            overlay.innerHTML = crtScanlinesSVG(parent.offsetWidth, parent.offsetHeight, intensity);
        }
        // RGB separation filter simulation by offsetting canvas shadow
        applyRGBSeparation(getGameCanvas(), intensity);
    }
    function applyRGBSeparation(canvas, intensity) {
        if (!canvas) return;
        // Remove previous filters
        canvas.style.filter = '';
        let rgbSpread = {
            'low': 'drop-shadow(0px 0px 1px #fa2727) drop-shadow(0px 0px 1px #27fa84) drop-shadow(0px 0px 0px #4187fa)',
            'medium': 'drop-shadow(2px 0px 1.5px #fa2727) drop-shadow(-1px 0px 1.5px #27fa84) drop-shadow(0px 1px 1.5px #4187fa)',
            'high': 'drop-shadow(3px 0px 2px #fa2727) drop-shadow(-2px 0px 2px #27fa84) drop-shadow(0px 2px 2px #4187fa)'
        };
        canvas.style.filter = rgbSpread[intensity];
    }
    function crtScanlinesSVG(width, height, intensity) {
        // SVG scanlines generator
        let w = width || 300;
        let h = height || 600;
        let lines = [];
        let opacity = {'low':0.1,'medium':0.22,'high':0.33}[intensity];
        let space = {'low':4,'medium':2,'high':2}[intensity];
        let thick = {'low':1,'medium':1.5,'high':2}[intensity];
        for (let y=0;y<h;y+=space) {
            lines.push(`<rect x="0" y="${y}" width="${w}" height="${thick}" fill="#000" opacity="${opacity}" />`);
        }
        return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;">
            ${lines.join('\n')}
        </svg>`;
    }
    // Save/load CRT filter state
    function saveCRTState(enabled, intensity) {
        try {
            localStorage.setItem(CRT_ENABLED_KEY, enabled ? '1' : '0');
            localStorage.setItem(CRT_INTENSITY_KEY, intensity);
        } catch(e){}
    }
    function loadCRTState() {
        let enabled = localStorage.getItem(CRT_ENABLED_KEY) === '1';
        let intensity = localStorage.getItem(CRT_INTENSITY_KEY) || CRT_DEFAULT_INTENSITY;
        return {enabled, intensity};
    }
    function initCRTControls() {
        // Setup settings controls
        var toggle = document.getElementById('crt-toggle');
        var intensitySelect = document.getElementById('crt-intensity');
        var intensityControls = document.getElementById('crt-intensity-controls');
        if (!toggle || !intensitySelect || !intensityControls) return;

        // Load previous state
        const crt = loadCRTState();
        toggle.checked = crt.enabled;
        intensitySelect.value = crt.intensity;
        intensityControls.style.display = crt.enabled ? '' : 'none';

        toggle.addEventListener('change', function() {
            // Disable automatically for low-end devices
            let turnOn = toggle.checked;
            if (turnOn && isLowEndDevice()) {
                alert('CRT filter disabled due to low device performance.');
                toggle.checked = false;
                turnOn = false;
            }
            intensityControls.style.display = turnOn ? '' : 'none';
            applyCRTFilter(turnOn, intensitySelect.value);
            saveCRTState(turnOn, intensitySelect.value);
        });
        intensitySelect.addEventListener('change', function() {
            applyCRTFilter(toggle.checked, intensitySelect.value);
            saveCRTState(toggle.checked, intensitySelect.value);
        });
        // Initial apply
        if (!crt.enabled && isLowEndDevice()) {
            toggle.checked = false;
            intensityControls.style.display = 'none';
        }
        applyCRTFilter(toggle.checked, intensitySelect.value);
    }
    // Start on DOMContentLoaded
    document.addEventListener('DOMContentLoaded', function () {
        initCRTControls();
        // Re-apply on window resize (scanlines overlay needs to fit)
        window.addEventListener('resize', function() {
            const crt = loadCRTState();
            applyCRTFilter(crt.enabled, crt.intensity);
        });
    });
})();
