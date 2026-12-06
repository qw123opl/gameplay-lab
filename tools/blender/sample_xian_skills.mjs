// Run alone, without video encoding or an official verification browser.
// globalThis.xianSkills={spaceId,out,baseUrl,quality:'normal'|'low',legacy:false}
const fs=await import('node:fs/promises');
const {spaceId,out,baseUrl,quality,legacy=false}=globalThis.xianSkills,page=(await taskSpace(spaceId)).page('p1');
await fs.mkdir(out,{recursive:true});
await page.goto(baseUrl+'/game/styles/blender/index.html?hero=xian&low='+(quality==='low'?1:0)+'&xianfx='+(legacy?'0':'1'));
await page.waitForFunction(()=>window.STYLE_API?.xian&&TESTKIT.ready);
await page.evaluate(async()=>{
  window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();
  ART.reset({px:-1.8,qi:100,enemies:[{x:1,z:0,hp:50000},{x:3,z:-2,hp:50000},{x:-2,z:-2.5,hp:50000},{x:2.5,z:2.4,hp:50000},{x:-3,z:1,hp:50000}]});
  setHero('xian');STYLE_API.xian.reset();P.invuln=999;pose(0);composer.render();
  window.__manual=false;
});
await page.evaluate(()=>{
  window.XPERF={};
  const WARM=2,ROUNDS=10,PERIOD=3.8,stamps=[],memory=[],peaks={calls:0,triangles:0,fxTriangles:0};
  const inputs=[],gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  let round=-1,phase=0,start=performance.now(),measuring=false;
  renderer.info.autoReset=false;renderer.info.reset();
  function prepare(){
    P.x=-1.8;P.z=0;P.vx=P.vz=0;P.aim=0;P.qi=100;P.cd=[0,0];P.combo=0;P.comboT=0;P.freeze=0;
    const positions=[[1,0],[3,-2],[-2,-2.5],[2.5,2.4],[-3,1]];
    enemies.forEach((e,i)=>{resetEnemy(e,...positions[i],false);e.hp=50000;e.cd=999;e.stun=999;});
  }
  function frame(now){
    const age=(now-start)/1000,next=Math.floor(age/PERIOD),local=age-next*PERIOD;
    if(next!==round){
      if(round>=WARM)memory.push({round:round-WARM+1,...renderer.info.memory,fx:STYLE_API.xian.fx.state()});
      round=next;phase=0;
      if(round>=WARM+ROUNDS){
        window.__manual=true;renderer.info.autoReset=true;renderer.info.reset();
        const intervals=stamps.slice(1).map((v,i)=>v-stamps[i]).sort((a,b)=>a-b);
        XPERF.result={warmupRounds:WARM,rounds:ROUNDS,seconds:(stamps.at(-1)-stamps[0])/1000,
          frames:stamps.length,fps:(stamps.length-1)*1000/(stamps.at(-1)-stamps[0]),
          p50:intervals[Math.floor(intervals.length*.5)],p95:intervals[Math.floor(intervals.length*.95)],
          max:intervals.at(-1),over25:intervals.filter(v=>v>25).length,peaks,memory,inputs,
          renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
          canvas:[renderer.domElement.width,renderer.domElement.height],devicePixelRatio,errors:ART.errors};return;
      }
      prepare();skillDown('ult');inputs.push({round,action:'R',wall:age});
      if(round===WARM)measuring=true;
    }
    if(local>=.7&&phase===0){attackDown(0);attackUp();phase=1;inputs.push({round,action:'J point',wall:age});}
    if(local>=1.48&&phase===1){attackDown(0);attackUp();phase=2;inputs.push({round,action:'J sweep',wall:age});}
    if(local>=2.7&&phase===2){skillDown(1);phase=3;inputs.push({round,action:'Q',wall:age});}
    if(measuring){
      stamps.push(now);peaks.calls=Math.max(peaks.calls,renderer.info.render.calls);
      peaks.triangles=Math.max(peaks.triangles,renderer.info.render.triangles);
      peaks.fxTriangles=Math.max(peaks.fxTriangles,STYLE_API.xian.fx.state().triangles);
    }
    renderer.info.reset();requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
});
await page.waitForFunction(()=>!!XPERF.result,null,{timeout:60000});
const sample=await page.evaluate(()=>XPERF.result);
const report={quality,mode:legacy?'legacy':'ink',method:'Real rAF; 2 warmup rounds then 10 rounds, each R/J/J/Q. Training HP/position/qi/cooldowns restored before each round. No recorder or concurrent verifier.',...sample};
await fs.writeFile(out+'/'+report.mode+'-'+quality+'.json',JSON.stringify(report,null,2));
console.log({...report,memory:report.memory.map(r=>({round:r.round,geometries:r.geometries,textures:r.textures,overflow:r.fx.overflow})),inputs:report.inputs.length});
