const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../../../game/styles/blender/xian-fx.js');
test('sweep centreline stays in the existing 3.1m, one-radian contact fan',()=>{
  for(let i=0;i<=500;i++){
    const [x,z]=F.arc(i/500);
    assert.ok(Math.hypot(x,z)<=3.1);assert.ok(Math.abs(Math.atan2(z,x))<=1);
  }
  assert.ok(F.arc(0)[1]-F.arc(1)[1]>4.7,'wide single stroke, not the assassin short crescent');
});
test('brush has a heavy onset, dry irregular breadth, and a zero-width end',()=>{
  assert.ok(F.width(.06)>.8);assert.equal(F.width(1),0);
  for(let i=0;i<=100;i++)assert.ok(Number.isFinite(F.width(i/100))&&F.width(i/100)>=0);
  assert.ok(F.width(.1)>F.width(.9)*3);
  assert.ok(F.width(.75)<F.width(.06)*.2,'the final quarter is a sharp tail, not a solid bar');
});
test('rain reserves vary height, angle and phase without consuming combat RNG',()=>{
  const saved=Math.random;Math.random=()=>{throw Error('combat RNG used');};
  try{
    const drops=Array.from({length:8},(_,i)=>F.rainSeed(i+101));
    assert.ok(Math.max(...drops.map(d=>d.height))-Math.min(...drops.map(d=>d.height))>1);
    assert.ok(new Set(drops.map(d=>d.phase)).size===8);
    assert.ok(drops.some(d=>d.dx<0)&&drops.some(d=>d.dx>0));
    assert.deepEqual(F.rainSeed(103),drops[2]);
  }finally{Math.random=saved;}
});
test('ghost facing selection wraps consistently through negative and positive turns',()=>{
  for(let i=-40;i<40;i++){
    const a=i*.27,n=F.ghostIndex(a);assert.ok(Number.isInteger(n)&&n>=0&&n<8);
    assert.equal(n,F.ghostIndex(a+2*Math.PI));
  }
});
