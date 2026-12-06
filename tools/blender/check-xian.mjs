// Run in ego-browser with globalThis.xianCheck={spaceId,out}.
const fs=await import('node:fs/promises');
const {spaceId,out}=globalThis.xianCheck;
const page=(await taskSpace(spaceId)).page('p1');
await page.reload();await page.waitForFunction(()=>window.STYLE_API?.xian);
await page.evaluate(async()=>{window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();ART.reset({});setHero('xian');});
const report={clips:{},checks:{}};
for(const clip of ['idle','run','attack','dodge','cast','jianjue','spell_idle']){
 report.clips[clip]=await page.evaluate(clip=>{
  STYLE_API.xian.reset();STYLE_API.xian.preview={clip,phase:0};
  const times=[],states=[];
  for(let f=0;f<120;f++){STYLE_API.xian.preview.phase=f/119;P.time+=1/60;const start=performance.now();pose(1/60);times.push(performance.now()-start);states.push(STYLE_API.xian.state());}
  let nonfinite=0;HEROES.xian.root.traverse(o=>{if(o.isSkinnedMesh)for(const v of o.geometry.attributes.position.array)if(!Number.isFinite(v))nonfinite++;});
  return {maxCapsulePenetration:Math.max(...states.map(s=>s.cloth.maxCapsulePenetration)),nonfinite,poseMeanMs:times.reduce((a,b)=>a+b)/times.length,poseP95Ms:times.sort((a,b)=>a-b)[113],capeRange:Math.max(...states.map(s=>s.follow[0].x))-Math.min(...states.map(s=>s.follow[0].x))};
 },clip);
}
report.checks=await page.evaluate(()=>{
 const api=STYLE_API.xian,out={};
 api.preview={clip:'jianjue',phase:.5};pose(0);
 const root=HEROES.xian.root,point=n=>root.getObjectByName(n).getWorldPosition(new T.Vector3());
 out.fingerSpans=Object.fromEntries(['index','middle','ring','pinky'].map(n=>[n,point('DEF-f_'+n+'01R').distanceTo(point('DEF-f_'+n+'03R'))]));
 out.twoFingerSign=out.fingerSpans.index>.04&&out.fingerSpans.middle>.04&&out.fingerSpans.ring<.04&&out.fingerSpans.pinky<.04;
 ART.reset({});setHero('xian');api.preview=null;api.reset();skillDown(0);for(let i=0;i<8;i++)ART.step(1/30,1);
 out.launch={out:SW.out,clip:api.state().clip,away:Math.hypot(SW.x-P.x,SW.z-P.z)};
 out.launchGesture=SW.out&&api.state().clip==='jianjue'&&out.launch.away>1;
 ART.reset({});setHero('xian');P.qi=100;skillDown('ult');for(let i=0;i<8;i++)ART.step(1/30,1);
 out.rainGesture=RAIN.t>0&&api.state().clip==='spell_idle';
 ART.reset({});setHero('xian');api.reset();api.preview={clip:'run',phase:.5};for(let i=0;i<40;i++){P.time+=1/30;P.x+=.15;pose(1/30);}P.x+=5;P.time+=1/30;pose(1/30);out.teleportReset=api.state().follow.every(b=>Math.abs(b.x)<1e-10&&Math.abs(b.z)<1e-10);
 setHero('nin');pose(0);out.swordHiddenOnAssassin=!scene.getObjectByName('FlyingSword').visible;
 setHero('xian');pose(0);out.swordVisibleOnXian=scene.getObjectByName('FlyingSword').visible;
 out.errors=ART.errors;return out;
});
report.status=Object.values(report.clips).every(c=>c.nonfinite===0&&c.maxCapsulePenetration<.00011)&&Object.entries(report.checks).filter(([k])=>!['fingerSpans','launch','errors'].includes(k)).every(([,v])=>v===true)&&report.checks.errors.length===0?'passed':'failed';
await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');
console.log(report);
