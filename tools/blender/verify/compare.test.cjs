const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PNG } = require('pngjs');
const { compare, nonblank } = require('./compare.cjs');
const image = () => new PNG({width:2,height:2});
test('identical RGBA passes, even one changed channel fails', () => {
  const a=image(),b=image();
  assert.equal(compare(a,b).changedPixels,0);
  b.data[4]=1;
  const result=compare(a,b);
  assert.equal(result.changedPixels,1);
  assert.equal(result.ratio,.25);
  assert.deepEqual([...result.diff.data.subarray(4,8)],[255,0,70,255]);
});
test('dimension changes and blank captures cannot pass', () => {
  assert.throws(()=>compare(image(),new PNG({width:1,height:4})),/尺寸/);
  const a=image();assert.equal(nonblank(a),false);
  a.data.set([255,255,255,255],0);assert.equal(nonblank(a),true);
});
