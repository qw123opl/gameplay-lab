const {test}=require('node:test');
const assert=require('node:assert/strict');
const {select,accepted}=require('./suite.cjs');

test('default protects both approved models and both qualities; filters stay explicit',()=>{
  assert.deepEqual(select([]).cases,[
    {model:'original',quality:'normal'},{model:'original',quality:'low'},
    {model:'inkhat',quality:'normal'},{model:'inkhat',quality:'low'}]);
  assert.deepEqual(select(['--model','inkhat','--quality','low']).cases,[{model:'inkhat',quality:'low'}]);
  assert.equal(select(['--quality','low']).cases.length,2);
  assert.throws(()=>select(['--baseline','candidate']),/單一/);
  assert.doesNotThrow(()=>select(['--model','inkhat','--quality','low','--baseline','candidate']));
  for(const args of [['--model'],['--quality','medium'],['--model','typo'],['--seed','-1'],['--create-baseline']])
    assert.throws(()=>select(args));
});

test('suite fails closed on skipped, incomplete, changed or crashed cases',()=>{
  const passing=()=>({status:'passed',errors:[],checks:[{pass:true}],
    captures:Array.from({length:28},(_,i)=>({name:String(i),changedPixels:0}))});
  assert.equal(accepted(passing(),0),true);
  for(const mutate of [r=>r.status='skipped',r=>r.captures.pop(),r=>r.captures[0].changedPixels=1,
    r=>delete r.captures[0].changedPixels,r=>r.captures[1].name='0',r=>r.checks[0].pass=false,r=>r.errors.push('failed')]){
    const r=passing();mutate(r);assert.equal(accepted(r,0),false);
  }
  assert.equal(accepted(passing(),1),false);
  assert.equal(accepted(undefined,0),false);
});
