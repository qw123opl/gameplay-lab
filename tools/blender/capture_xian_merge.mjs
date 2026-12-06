// GLB clip inspection, distinct from the actual-input gameplay recordings.
const fs=await import('node:fs/promises');
const {spaceId,out,baseUrl}=globalThis.xianSkills,page=(await taskSpace(spaceId)).page('p1');
await fs.mkdir(out,{recursive:true});
await page.goto(baseUrl+'/game/styles/blender/index.html?hero=xian');
await page.waitForFunction(()=>window.STYLE_API?.xian&&TESTKIT.ready);
await page.evaluate(async()=>{
  window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();ART.reset({});setHero('xian');STYLE_API.xian.reset();
  for(const e of enemies){e.dead=1;e.respawn=999;}
  P.aim=Math.PI/2;P.time=0;P.moving=0;STYLE_API.xian.preview={clip:'merge',phase:0};
});
for(let frame=0;frame<=96;frame++){
  const data=await page.evaluate(frame=>{
    P.time=frame/60;STYLE_API.xian.preview.phase=frame/96;pose(1/60);
    cam.zoom=2.6;cam.updateProjectionMatrix();ART.S.render();
    return {png:ART.png(),state:STYLE_API.xian.state()};
  },frame);
  await fs.writeFile(out+'/merge-'+String(frame).padStart(3,'0')+'.png',Buffer.from(data.png.split(',')[1],'base64'));
}
await page.evaluate(()=>{STYLE_API.xian.preview=null;});
console.log({frames:97,fps:60,clip:'merge',duration:1.6,method:'GLB preview, no gameplay displacement'});
