// tests/node-test-runner.js
// Lightweight test runner to enable running tests/*.js files with Node.js
// No dependencies. Compatible with browser and Node.
// Usage: node tests/node-test-runner.js

const fs = require('fs');
const path = require('path');

const TESTS_DIR = path.join(__dirname);

// Simple assert to globally expose for test files
if (typeof global !== 'undefined') {
    global.assert = function assert(cond, msg) {
        if (!cond) throw new Error(msg || 'Assertion failed');
    };
}

function findTestFiles(dir) {
    return fs.readdirSync(dir)
        .filter(f => f.endsWith('.js') && f !== 'node-test-runner.js')
        .map(f => path.join(dir, f));
}

function runTestFile(file) {
    console.log('Running:', path.basename(file));
    try {
        require(file);
        console.log('  \x1b[32mPASS\x1b[0m:', path.basename(file));
        return { file, ok: true };
    } catch (e) {
        console.log('  \x1b[31mFAIL\x1b[0m:', path.basename(file));
        if (e && e.stack) console.log(e.stack); else console.log(e);
        return { file, ok: false, error: e };
    }
}

function main() {
    const testFiles = findTestFiles(TESTS_DIR);
    if (testFiles.length === 0) {
        console.log('No test files found in', TESTS_DIR);
        process.exit(0);
    }
    let pass = 0;
    for (const file of testFiles) {
        const res = runTestFile(file);
        if (res.ok) pass++;
    }
    console.log('\nSummary:');
    console.log('  %d passed / %d total', pass, testFiles.length);
    process.exit(pass === testFiles.length ? 0 : 1);
}

if (require.main === module) {
    main();
}
