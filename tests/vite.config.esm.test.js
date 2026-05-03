// tests/vite.config.esm.test.js
// Simple manual ESM validity test for vite.config.js
// This project is browser-only and has no Node.js build or dependencies.
// However, this test can be run using a browser, or using Node.js >=14 with ESM support.
// 
// To run in Node.js: node --experimental-modules tests/vite.config.esm.test.js (Node v14)
// or simply: node tests/vite.config.esm.test.js (Node v16+)
// To run in browser: use a simple <script type="module"> that imports this file and shows the result in the console.

async function runTest() {
    let passed = false, errorMsg = '';
    try {
        // Try dynamic import (works in ESM environment only)
        const config = await import('../vite.config.js');
        if (typeof config.default === 'object' && config.default !== null) {
            passed = true;
        } else {
            errorMsg = 'vite.config.js does not export default as an object';
        }
    } catch (err) {
        errorMsg = err && err.message ? err.message : String(err);
    }
    if (passed) {
        if (typeof window !== 'undefined') {
            window.viteConfigTestResult = '\u2714 vite.config.js is valid ESM and exports default';
            console.log('\u2714 vite.config.js is valid ESM and exports default');
        } else {
            console.log('\u2714 vite.config.js is valid ESM and exports default');
        }
    } else {
        if (typeof window !== 'undefined') {
            window.viteConfigTestResult = '\u2716 Test failed: ' + errorMsg;
            console.error('\u2716 Test failed:', errorMsg);
        } else {
            console.error('\u2716 Test failed:', errorMsg);
            if (typeof process !== 'undefined' && process.exit) process.exit(1);
        }
    }
}

// Run the test automatically in Node.js and in browsers
if ((typeof process !== 'undefined' && process.versions && process.versions.node) || typeof window === 'undefined') {
    // Node.js
    runTest();
} else {
    // Browser
    runTest();
}
