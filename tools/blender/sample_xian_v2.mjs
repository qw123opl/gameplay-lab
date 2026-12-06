const fs=await import('node:fs/promises');
const {spaceId,out,baseUrl}=globalThis.xianV2,page=(await taskSpace(spaceId)).page('p1'),samples=[];
for(const quality of ['normal','low']){
 await page.goto(baseUrl+'/game/styles/blender/index.html?hero=xian&low='+(quality==='low'?1:0));
 await page.waitForFunction(()=>window.STYLE_API?.xian&&TESTKIT.ready);
 await page.evaluate(async()=>{
  window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();ART.reset({qi:100});setHero('xian');STYLE_API.xian.reset();
  for(const e of enemies){e.dead=1;e.respawn=999;}P.invuln=999;window.__manual=false;
 });
 // Warm all animation bindings before measuring, without video encoding or verification jobs.
 await page.keyboard.down('d');await page.waitForFunction(()=>P.time>2);
 const sample=await page.evaluate(()=>new Promise(resolve=>{
  const stamps=[],start=performance.now(),gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  function frame(now){stamps.push(now);if(now-start<12000){requestAnimationFrame(frame);return;}
   const intervals=stamps.slice(1).map((n,i)=>n-stamps[i]).sort((a,b)=>a-b),info=renderer.info;
   info.autoReset=false;info.reset();composer.render();const sceneStats={calls:info.render.calls,triangles:info.render.triangles};info.autoReset=true;
   resolve({frames:stamps.length,seconds:(stamps.at(-1)-stamps[0])/1000,fps:(stamps.length-1)*1000/(stamps.at(-1)-stamps[0]),frameMsP50:intervals[Math.floor(intervals.length*.5)],frameMsP95:intervals[Math.floor(intervals.length*.95)],renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR),canvas:[renderer.domElement.width,renderer.domElement.height],devicePixelRatio,sceneStats,model:{triangles:STYLE_API.xian.triangles,drawCalls:STYLE_API.xian.drawCalls},state:STYLE_API.xian.state()});
  }requestAnimationFrame(frame);
 }));
 await page.keyboard.up('d');await page.evaluate(()=>{window.__manual=true;});samples.push({quality,...sample});
}
await fs.writeFile(out+'/performance.json',JSON.stringify({method:'12 seconds real requestAnimationFrame; empty training arena; no recorder or verifier; held movement at arena boundary after warmup',samples},null,2));console.log(samples);
