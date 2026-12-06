// Run via ego-browser nodejs with globalThis.toonProbe={spaceId,baseUrl,out}.
// Compare actual shaded hero pixels while independently disabling light sources.
const fs=await import('node:fs/promises'),path=await import('node:path');
const {spaceId,baseUrl,out}=globalThis.toonProbe;
const task=await taskSpace(spaceId), page=await task.newPage();
await fs.mkdir(out,{recursive:true});
const reports=[];
for(const [model,shading] of [['v3','standard'],['v3','toon'],['inkhat','toon'],['baked','standard'],['baked','toon']]){
  await page.goto(baseUrl+'/game/styles/blender/index.html?'+new URLSearchParams({model,shading,verify:'1',seed:'12345'}));
  await page.waitForFunction(()=>window.TESTKIT?.ready);
  await page.evaluate(()=>{
    TESTKIT.prepare();
    window.probeHero=()=>{
      const body=HEROES.nin.root.getObjectByName('Body'), model=body.parent;
      const heroMeshes=new Set();model.traverse(o=>{if(o.isMesh)heroMeshes.add(o);});
      const saved=[],lights=[];
      scene.traverse(o=>{
        if((o.isMesh||o.isPoints||o.isSprite)&&!heroMeshes.has(o)){saved.push([o,o.visible]);o.visible=false;}
        if(o.isLight)lights.push([o,o.intensity]);
      });
      const target=new T.WebGLRenderTarget(960,600),previous=renderer.getRenderTarget();
      const background=scene.background,clear=renderer.getClearColor(new T.Color()).clone(),alpha=renderer.getClearAlpha();
      scene.background=null;renderer.setClearColor(0,0);
      const read=()=>{
        renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,cam);
        const rgba=new Uint8Array(960*600*4);renderer.readRenderTargetPixels(target,0,0,960,600,rgba);return rgba;
      };
      const delta=(a,b)=>{
        let pixels=0,changed=0,sum=0,mean=[0,0,0],max=0;
        for(let i=0;i<a.length;i+=4)if(a[i+3]>250&&b[i+3]>250){
          pixels++;let d=0;for(let k=0;k<3;k++){d+=Math.abs(a[i+k]-b[i+k]);mean[k]+=a[i+k];}
          sum+=d;if(d>0)changed++;max=Math.max(max,d);
        }
        return {pixels,changed,meanDelta:sum/(pixels*3),maxDelta:max/3,meanRGB:mean.map(v=>v/pixels)};
      };
      try{
        const lit=read();
        for(const [l]of lights)l.intensity=0;
        const dark=read();for(const [l,p]of lights)l.intensity=p;
        const lamp=lampLights[0],power=lamp.intensity;lamp.intensity=0;
        const noLamp=read();lamp.intensity=power;
        const fx=scene.getObjectByName('fx:flurry/reflection'),fPower=fx.intensity;fx.intensity=0;
        const noFx=read();fx.intensity=fPower;
        const previousRim=STYLE_API.shading.state().rim;
        if(STYLE_API.shading.state().active)STYLE_API.shading.setRim(0);
        const noRim=read();if(STYLE_API.shading.state().active)STYLE_API.shading.setRim(previousRim);
        return {allLights:delta(lit,dark),lamp:delta(lit,noLamp),flurry:delta(lit,noFx),rim:delta(lit,noRim),
          flurryVisible:fx.visible,flurryIntensity:fx.intensity,
          materials:[...new Set([...heroMeshes].map(o=>o.material.type))]};
      }finally{
        for(const [o,v]of saved)o.visible=v;for(const [l,p]of lights)l.intensity=p;
        scene.background=background;renderer.setClearColor(clear,alpha);renderer.setRenderTarget(previous);target.dispose();
      }
    };
  });
  const report={model,shading,directions:[]};
  for(let direction=0;direction<8;direction++){
    report.directions.push(await page.evaluate(d=>{
      P.aim=d*Math.PI/4;STYLE_API.frame(0);return {direction:d,key:STYLE_API.shading.state().keyDirectionView,...probeHero()};
    },direction));
  }
  report.ghostfire=await page.evaluate(()=>{
    setLook(LOOKS.findIndex(l=>l.name==='幽冥鬼火'));P.x=-6;P.z=-3;P.aim=0;STYLE_API.frame(0);STYLE_API.render();return {look:LOOKS[look].name,...probeHero()};
  });
  await page.evaluate(()=>{setLook(0);P.x=-7.5;P.z=0;P.aim=0;TESTKIT.step(30);});
  await page.focus('#view');await page.keyboard.down('KeyD');
  await page.evaluate(()=>TESTKIT.step(17));await page.keyboard.up('KeyD');
  await page.evaluate(()=>TESTKIT.step(15));await page.keyboard.down('KeyJ');
  await page.evaluate(()=>TESTKIT.step(60));await page.keyboard.up('KeyJ');
  report.flurry=[];
  for(let f=0;f<70;f++){
    const row=await page.evaluate(()=>{
      const state=TESTKIT.step(1)[0],fx=scene.getObjectByName('fx:flurry/reflection');
      return fx.visible?{frame:state.frame,attack:state.player.attack,...probeHero()}:null;
    });
    if(row)report.flurry.push(row);
  }
  report.smoke=await page.evaluate(()=>{
    return {before:TESTKIT.snapshot(),shading:STYLE_API.shading.state()};
  });
  await page.keyboard.down('KeyQ');await page.evaluate(()=>TESTKIT.step(1));await page.keyboard.up('KeyQ');
  report.smoke.lighting=await page.evaluate(()=>{TESTKIT.step(24);return probeHero();});
  report.smoke.active=await page.evaluate(()=>SMOKE.on);
  reports.push(report);
  console.log({model,shading,lightDelta:report.directions.map(r=>r.allLights.meanDelta),ghostfireLamp:report.ghostfire.lamp,
    flurryFrames:report.flurry.length,flurryDelta:Math.max(0,...report.flurry.map(r=>r.flurry.meanDelta)),smoke:report.smoke.active});
}
await fs.writeFile(path.join(out,'lighting-probe.json'),JSON.stringify(reports,null,2)+'\n');
await page.close();
