// tests/matchmaking.test.js
(function(){
    // Universal assert for browser/Node.js
    var assert = (typeof window !== 'undefined' && window.assert) ? window.assert : function(test, msg) { if (!test) throw new Error(msg); };
    // UMD require for matchmaking.js
    let Matchmaking, calculateELO, MatchmakingQueue;

    // UMD loader logic, prefer browser global if available, fallback to require for Node, else fail.
    if (typeof window !== 'undefined' && window.Matchmaking && window.Matchmaking.calculateELO && window.Matchmaking.MatchmakingQueue) {
        Matchmaking = window.Matchmaking;
        calculateELO = Matchmaking.calculateELO;
        MatchmakingQueue = Matchmaking.MatchmakingQueue;
    } else if (typeof module !== 'undefined' && module.exports) {
        // Node.js/UMD
        Matchmaking = require('../js/matchmaking.js');
        calculateELO = Matchmaking.calculateELO;
        MatchmakingQueue = Matchmaking.MatchmakingQueue;
    } else if (typeof Matchmaking !== 'undefined' && Matchmaking.calculateELO && Matchmaking.MatchmakingQueue) {
        // Already loaded in global scope
        calculateELO = Matchmaking.calculateELO;
        MatchmakingQueue = Matchmaking.MatchmakingQueue;
    } else {
        throw new Error('Cannot find Matchmaking module');
    }

    // Minimal ELO test for browser and Node.js
    if (typeof document !== 'undefined' && document.body) {
        var div = document.createElement('div');
        div.innerHTML = '<b>Matchmaking/ELO Test Results:</b>';
        document.body.appendChild(div);
    }

    // Test ELO calculation
    let p1 = {rating:1500, gamesPlayed:0};
    let p2 = {rating:1500, gamesPlayed:0};
    let winELO = calculateELO(p1.rating, p2.rating, 1, p1.gamesPlayed); // should advance
    let loseELO = calculateELO(p1.rating, p2.rating, 0, p1.gamesPlayed); // should drop
    assert(winELO > p1.rating, 'Win increases rating');
    assert(loseELO < p1.rating, 'Lose decreases rating');

    // After provisional period (10 games)
    p1.gamesPlayed = 12;
    let nowELO = calculateELO(p1.rating, p2.rating, 1, p1.gamesPlayed);
    assert(Math.abs((nowELO - p1.rating) - 16) <= 1, 'Established K=16');

    // Queue matchmaking (+-120)
    let queue = new MatchmakingQueue();
    let found = null;
    let ptest1 = {id:'p1', rating:1520};
    let ptest2 = {id:'p2', rating:1660};
    queue.waitingPlayers = [{player:ptest1, time:Date.now()}];
    found = queue.join(ptest2);
    assert(found === ptest1, 'Matchmaking finds player in range');
    // Test queue expansion
    let queue2 = new MatchmakingQueue();
    let farplayer = {id:'x', rating:2500};
    queue2.waitingPlayers = [{player:farplayer, time:Date.now() - 61000}];
    let matched = queue2.join({id:'y', rating:1500});
    assert(matched === farplayer, 'Matchmaking expands range after timeout');

    // All tests passed
    if (typeof document !== 'undefined' && document.body) {
        var div2 = document.createElement('div');
        div2.innerHTML = 'All matchmaking/ELO tests passed.';
        document.body.appendChild(div2);
    }
    if (typeof process !== 'undefined' && process && process.stdout) {
        // Node.js ok
        process.stdout.write('All matchmaking/ELO tests passed.\n');
    }
})();
