// Pure timing helpers shared by the opt-in adapter and its unit tests.
(function(root){
  const STRIDE=.734, WALK_SECONDS=1.4;
  function locomotion(phase,distance,dt,speed){
    const grounded=speed<=.7;
    const advance=grounded?Math.max(0,distance)/STRIDE:
      Math.max(0,dt)/WALK_SECONDS*Math.min(1.3,Math.max(1,speed/6.6));
    return {phase:(phase+advance)%1,mode:grounded?'distance':'glide',clip:grounded?'walk':'walk_glide'};
  }
  function speedFrom(value){
    if(value===null||value==='')return 6.6;
    const n=Number(value);return Number.isFinite(n)&&n>0?Math.min(12,Math.max(.1,n)):6.6;
  }
  function attackClip(name){return ['light2','cmd2'].includes(name)?'sweep':'point';}
  const timings={point:{contact:.4,end:.8},sweep:{contact:.43,end:1},rain:{contact:.53,end:1.3},recall:{contact:.48,end:.8},brush:{contact:.23,end:.6},merge:{contact:0,end:.42}};
  const api={STRIDE,WALK_SECONDS,locomotion,speedFrom,attackClip,timings};
  root.XianMotion=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
