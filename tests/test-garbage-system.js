// tests/test-garbage-system.js
(function(){
    let game = new (typeof window !== 'undefined' ? window.TetrisGame : require('../js/game.js'))();
    // Test garbage calculation
    let g = game.calculateSentGarbage(null, 2, null, 0);
    console.assert(g === 1, '2 lines clears sends 1 garbage');
    g = game.calculateSentGarbage(null, 3, null, 0);
    console.assert(g === 2, '3 lines clears sends 2 garbage');
    g = game.calculateSentGarbage(null, 4, null, 0);
    console.assert(g === 4, '4 lines clears sends 4 garbage');
    g = game.calculateSentGarbage(null, 1, null, 0);
    console.assert(g === 0, '1 line clear sends 0 garbage');
    g = game.calculateSentGarbage(null, 2, null, 2);
    console.assert(g === 2, '2 lines + combo 2 sends 2 garbage');
    g = game.calculateSentGarbage(null, 3, null, 4);
    console.assert(g === 4, '3 lines + combo 4 sends 4 garbage');
    g = game.calculateSentGarbage('tspin', 0, 'mini', 0);
    console.assert(g === 1, 'T-spin mini sends 1 garbage');
    g = game.calculateSentGarbage('tspin', 0, 'single', 0);
    console.assert(g === 2, 'T-spin single sends 2 garbage');
    g = game.calculateSentGarbage('tspin', 0, 'double', 0);
    console.assert(g === 4, 'T-spin double sends 4 garbage');
    g = game.calculateSentGarbage('tspin', 0, 'triple', 0);
    console.assert(g === 6, 'T-spin triple sends 6 garbage');
    // Simulate receiving garbage
    let oldQueue = game.garbageQueue;
    game.queueIncomingGarbage(2);
    console.assert(game.garbageQueue === oldQueue + 2, 'Incoming garbage queued');
    // Simulate rising garbage
    let oldGrid = JSON.stringify(game.grid);
    game.receiveGarbageLines(1);
    game.garbageRiseTimer = 0;
    game.applyGarbageRise();
    let newGrid = JSON.stringify(game.grid);
    console.assert(oldGrid !== newGrid, 'Garbage row added to grid');
    console.log('Garbage System tests passed.');
})();
