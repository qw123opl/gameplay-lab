// Exhaustive 60 Hz footprint scan. Only peak PNGs are kept; every metric row is saved.
const fs=await import('node:fs/promises');
const {spaceId,out,baseUrl}=globalThis.xianSkills,page=(await taskSpace(spaceId)).page('p1');
await fs.mkdir(out,{recursive:true});
await page.goto(baseUrl+'/game/styles/blender/index.html?hero=xian');
await page.waitForFunction(()=>window.STYLE_API?.xian&&TESTKIT.ready);
await page.evaluate(async()=>{
  window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();
  const api=STYLE_API.xian,fx=api.fx;
  window.XSCAN={rows:[],peak:null,frame:0};
  XSCAN.setup=(kind,count)=>{
    ART.reset({px:-1.8,qi:100,enemies:[{x:1,z:0,hp:5000},{x:2.8,z:-2,hp:5000},{x:-2,z:-2.5,hp:5000},{x:2.5,z:2.4,hp:5000},{x:-2.7,z:1,hp:5000}].slice(0,count)});
    setHero('xian');api.reset();P.qi=100;P.invuln=999;
    for(const e of enemies){e.cd=999;e.stun=999;}ART.reseed(719);pose(0);
    XSCAN.rows=[];XSCAN.peak=null;XSCAN.frame=0;
    if(kind==='sweep'){attackDown(0);attackUp();ART.step(1/60,44);attackDown(0);attackUp();}
    else if(kind==='point'){attackDown(0);attackUp();}
    else if(kind==='q')skillDown(1);else skillDown('ult');
  };
  const encode=img=>{ART.cx.putImageData(img,0,0);return ART.cv.toDataURL('image/png').split(',')[1];};
  const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
  const lum=(d,i)=>.2126*lin(d[i])+.7152*lin(d[i+1])+.0722*lin(d[i+2]);
  XSCAN.chunk=n=>{
    for(let f=0;f<n;f++){
      ART.step(1/60,1);const frame=XSCAN.frame++;
      if(fx.state().quads===0){XSCAN.rows.push({frame,area:0,ratio:0,noise:0});continue;}
      ART.S.render();const full=ART.grab();renderer.shadowMap.autoUpdate=false;
      fx.visible=false;const off=ART.grab(),presence=api.presence.value;
      api.presence.value=1;const occludedBody=presence===1?off:ART.grab();
      H.root.visible=false;const occludedAbsent=ART.grab();H.root.visible=true;
      const targets=enemies.flatMap(e=>[e.root,e.bars]),visibility=targets.map(o=>o.visible);
      targets.forEach(o=>o.visible=false);const body=ART.grab();
      H.root.visible=false;const absent=ART.grab();H.root.visible=true;
      targets.forEach((o,i)=>o.visible=visibility[i]);
      api.presence.value=presence;fx.visible=true;const repeat=ART.grab();renderer.shadowMap.autoUpdate=true;
      let area=0,hero=0,occludedHero=0,noise=0,L=0,B=0;
      const a=full.data,b=off.data,h=absent.data,c=body.data,r=repeat.data,oc=occludedBody.data,oh=occludedAbsent.data;
      for(let i=0;i<a.length;i+=4){
        if(Math.abs(c[i]-h[i])+Math.abs(c[i+1]-h[i+1])+Math.abs(c[i+2]-h[i+2])>24)hero++;
        if(Math.abs(oc[i]-oh[i])+Math.abs(oc[i+1]-oh[i+1])+Math.abs(oc[i+2]-oh[i+2])>24)occludedHero++;
        if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])<=24)continue;
        if(Math.abs(a[i]-r[i])+Math.abs(a[i+1]-r[i+1])+Math.abs(a[i+2]-r[i+2])>6){noise++;continue;}
        area++;L+=lum(a,i);B+=lum(b,i);
      }
      L/=area||1;B/=area||1;
      const row={frame,time:P.time,area,hero,ratio:area/Math.max(1,hero),occludedHero,occludedRatio:area/Math.max(1,occludedHero),contrast:(Math.max(L,B)+.05)/(Math.min(L,B)+.05),noise,
        fx:fx.state(),clip:api.state().clip,clipTime:api.state().time};XSCAN.rows.push(row);
      if(!XSCAN.peak||row.ratio>XSCAN.peak.ratio)XSCAN.peak={...row,full:encode(full),off:encode(off),body:encode(body),nohero:encode(absent)};
    }
    return {frame:XSCAN.frame,peak:XSCAN.peak?.ratio};
  };
});
const summary=[];
for(const [name,kind,count,frames]of [['q','q',5,72],['point','point',5,72],['sweep','sweep',5,96],['rain-five','rain',5,240],['rain-single','rain',1,240]]){
  await page.evaluate(({kind,count})=>XSCAN.setup(kind,count),{kind,count});
  for(let i=0;i<frames;i+=12)await page.evaluate(()=>XSCAN.chunk(12));
  const data=await page.evaluate(()=>({rows:XSCAN.rows,peak:XSCAN.peak,errors:ART.errors}));
  for(const key of ['full','off','body','nohero']){await fs.writeFile(out+'/'+name+'-'+key+'.png',Buffer.from(data.peak[key],'base64'));delete data.peak[key];}
  await fs.writeFile(out+'/'+name+'.json',JSON.stringify(data,null,2));summary.push({name,...data.peak});
  console.log({name,peak:data.peak.ratio,contrast:data.peak.contrast,noise:data.rows.reduce((n,r)=>n+r.noise,0),frames:data.rows.length});
}
await fs.writeFile(out+'/summary.json',JSON.stringify(summary,null,2));
