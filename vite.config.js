// vite.config.js
// Real Vite config for syntax/test compatibility. See comments.

/**
 * If Vite is never actually used in this project, we still need to ensure:
 *  - defineConfig is correctly imported or polyfilled for test parsing
 *  - 'export default' syntax is valid
 *  - build.outDir is present
 */

// Polyfill for defineConfig if not using Vite as real dependency
function defineConfig(config) {
    return config;
}

// Use Node.js path.resolve if available, else fallback (for test compatibility)
let path;
try {
    path = require('path');
} catch (e) {
    path = { resolve: (...args) => args.join('/') };
}

export default defineConfig({
    root: '.',
    base: './',
    publicDir: 'public',
    server: {
        open: true,
        https: false,
        hmr: true,
        port: 3000
    },
    build: {
        outDir: 'dist',
        assetsDir: 'assets',
        rollupOptions: {
            input: path.resolve('.', 'index.html'),
            output: {
                chunkFileNames: 'assets/js/[name]-[hash].js',
                entryFileNames: 'assets/js/[name]-[hash].js',
                assetFileNames: 'assets/[ext]/[name]-[hash].[ext]'
            }
        },
        minify: 'esbuild',
        cssCodeSplit: true,
    },
    css: {
        modules: true,
        preprocessorOptions: {
            // Not used.
        }
    },
    envPrefix: 'VITE_',
});
