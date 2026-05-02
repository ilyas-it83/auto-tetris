// tournament.test.js
var Tournament;
if (typeof window !== 'undefined' && window.Tournament) {
    Tournament = window.Tournament;
} else {
    // Use require for node/testing
    Tournament = require('../js/tournament.js');
}

function assert(cond, msg) {
    if (!cond) throw new Error('Assertion failed: ' + msg);
}

function testBracketGeneration() {
    let players = [];
    for(let i=0; i<8; i++) {
        players.push({id:'p'+i, name:'Player'+i, rating:1500+i});
    }
    let t = new Tournament({players: players, size:8, bestOf:3});
    assert(t.bracket.length === 3, 'Should have 3 rounds for 8 players');
    assert(t.bracket[0].length === 4, 'First round has 4 matches');
    assert(t.bracket[1].length === 2, 'Second round has 2 matches');
    assert(t.bracket[2].length === 1, 'Final round has 1 match');
}

function testSeedingOrder() {
    let players = [];
    let base = 1600;
    for(let i=0; i<8; i++) {
        players.push({id:'p'+i, name:'Player'+i, rating:base-i*10});
    }
    let t = new Tournament({players: players, size:8, bestOf:3});
    // Highest vs lowest seed
    let m = t.bracket[0][0];
    assert(m[0].rating === 1600 && m[1].rating === 1530, 'First match is top seed vs lowest seed');
}

function testBracketAdvancement() {
    let players = [];
    for(let i=0; i<8; i++) {
        players.push({id:'p'+i, name:'Player'+i, rating:1500+i});
    }
    let t = new Tournament({players: players, size:8, bestOf:3});
    t.start();
    // Play all matches in first round
    for(let i=0; i<4; i++) {
        t.playMatch(i, {winsA:2, winsB:1});
    }
    assert(t.round === 2, 'Should advance to next round');
    // Play all matches in second round
    for(let i=0; i<2; i++) {
        t.playMatch(i, {winsA:2, winsB:0});
    }
    assert(t.round === 3, 'Should advance to final round');
    t.playMatch(0, {winsA:3, winsB:2});
    assert(t.status === 'completed', 'Tournament should be completed');
    assert(t.champion != null, 'Champion should be set');
}

function runAllTests() {
    testBracketGeneration();
    testSeedingOrder();
    testBracketAdvancement();
    console.log('Tournament tests passed!');
}

if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded',runAllTests);
} else {
    runAllTests();
}
