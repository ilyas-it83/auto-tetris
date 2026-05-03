// tests/test-matrix-rain.js
(function(){
  function assert(c,m){if(!c)throw new Error('Assert failed: '+m);}
  var MatrixRain, charPool, randomChar;
  if(typeof window !=='undefined' && window.MatrixRain){
    MatrixRain=window.MatrixRain;
    charPool=window.MatrixRain_charPool;
    randomChar=window.MatrixRain_randomChar;
  }else if(typeof require==='function'){
    var m = require('../js/matrix-rain.js');
    MatrixRain = m.MatrixRain;
    charPool = m.charPool;
    randomChar = m.randomChar;
  }
  assert(typeof MatrixRain==='function','MatrixRain is constructor');
  assert(typeof charPool==='string' && charPool.length>10,'charPool is string');
  assert(typeof randomChar==='function','randomChar is function');
  var variety={};
  for(var i=0;i<24;++i){
    var c=randomChar(charPool);
    assert(charPool.indexOf(c)!==-1,'randomChar returns from charPool');
    variety[c]=1;
  }
  assert(Object.keys(variety).length>6,'randomChar variety');
  if(typeof document!=='undefined'){
    var el=document.body;
    var mr=new MatrixRain({parent:el,charPool:charPool,randomChar:randomChar,zIndex:44,alpha:0.67});
    assert(document.getElementById('matrix-rain-canvas'),'Canvas created');
    mr.destroy();
    assert(!document.getElementById('matrix-rain-canvas'),'Canvas destroyed');
  }
})();
