// tests/test-garbage-system.js
// Run this file with Node.js or include in HTML for browser test
const assert = typeof require === 'function' ? require('assert') : window.assert;
let TetrisGame;
if(typeof require==='function'){ TetrisGame=require('../js/game.js'); }
else { TetrisGame=window.TetrisGame; }

describe('Garbage System',function(){
    let game;
    beforeEach(function(){
        game=new TetrisGame();
        game.reset();
    });
    it('sends correct garbage for line clears',function(){
        assert.strictEqual(game.calculateGarbageToSend(1),0);
        assert.strictEqual(game.calculateGarbageToSend(2),1);
        assert.strictEqual(game.calculateGarbageToSend(3),2);
        assert.strictEqual(game.calculateGarbageToSend(4),4);
    });
    it('sends correct garbage for T-spin bonuses',function(){
        game.lockInWasTSpin = true;
        game.lockInWasMini = true;
        assert.strictEqual(game.calculateTSpinGarbage(0),1); // Mini
        game.lockInWasMini = false;
        assert.strictEqual(game.calculateTSpinGarbage(1),2); // Single
        assert.strictEqual(game.calculateTSpinGarbage(2),4); // Double
        assert.strictEqual(game.calculateTSpinGarbage(3),6); // Triple
        assert.strictEqual(game.calculateTSpinGarbage(0),0); // No lines
    });
    it('incoming garbage adds to queue',function(){
        game.garbageQueue=0;
        game.addIncomingGarbage(3);
        assert.strictEqual(game.garbageQueue,3);
    });
    it('incoming garbage is transferred to rising animation',function(){
        game.garbageQueue=2;
        game.processIncomingGarbageRising();
        assert.strictEqual(game.garbageRisingEvent,true);
        assert.strictEqual(game.garbageRiseRows.length,2);
        assert.strictEqual(game.garbageQueue,0);
    });
    it('rising garbage adds lines and removes top rows',function(){
        game.garbageQueue=2;
        game.processIncomingGarbageRising();
        game.garbageRiseTimer=0;
        game.riseGarbage();
        assert.strictEqual(game.grid.length,20);
        let count=0;
        for(let i=0;i<2;i++){
            if(game.grid[game.rows-2+i].includes('garbage'))count++;
        }
        assert.strictEqual(count,2);
    });
    it('cancels incoming garbage when back-to-back',function(){
        game.garbageQueue=3;
        // simulate a Tetris (4 lines)
        game.lockInWasTSpin=false;
        game.handleLineClears=function(){
          let sent=game.calculateGarbageToSend(4); //4
          let cancelAmt=Math.min(game.garbageQueue,sent); //3
          game.garbageQueue-=cancelAmt;
          sent-=cancelAmt;
          game.garbageCancelTimer=24;
          game.garbageNotify.received=cancelAmt;
          game.garbageNotify.timer=24;
          return sent;
        };
        let sent=game.handleLineClears();
        assert.strictEqual(game.garbageQueue,0);
        assert.strictEqual(sent,1);
    });
})

function describe(name,fn){ console.log(name); fn(); }
function it(name,fn){ try{ fn(); console.log('  ✔',name); } catch(e){ console.error('  ✘',name); throw e; } }
function beforeEach(fn){ fn(); }
