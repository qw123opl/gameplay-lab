const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../../../game/styles/blender/xian-motion.js');
test('slow comparison advances by measured travel and stops with zero distance',()=>{
  const a=M.locomotion(.2,M.STRIDE/4,.9,.55);
  assert.equal(a.mode,'distance');assert.ok(Math.abs(a.phase-.45)<1e-9);
  assert.equal(M.locomotion(.2,0,1,.55).phase,.2);
});
test('wind glide retains 1.4 second cadence independently of travel',()=>{
  const a=M.locomotion(0,6.6,.7,6.6),b=M.locomotion(0,0,.7,6.6);
  assert.equal(a.clip,'walk_glide');assert.equal(a.phase,.5);assert.equal(a.phase,b.phase);
  assert.ok(Math.abs(M.locomotion(0,100,.7,12).phase-.65)<1e-9);
});
test('speed parameter rejects invalid input without changing default',()=>{
  for(const v of [null,'','nan','Infinity','-2','0'])assert.equal(M.speedFrom(v),6.6);
  assert.equal(M.speedFrom('.55'),.55);assert.equal(M.speedFrom('999'),12);
});
test('second attacks select sweep; charged attack releases into point',()=>{
  assert.equal(M.attackClip('light2'),'sweep');assert.equal(M.attackClip('cmd2'),'sweep');
  assert.equal(M.attackClip('wave'),'point');assert.equal(M.attackClip('swArray'),'point');
});
