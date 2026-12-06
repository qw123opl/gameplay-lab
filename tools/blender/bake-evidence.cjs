// Deterministic game screenshots, raw light-response probe and a 13s gameplay reel.
// NODE_PATH=<playwright install> node tools/blender/bake-evidence.cjs <scratch> [original baked]
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]);
const args=process.argv.slice(3),probeOnly=args.includes('--probe-only');
const variants=args.filter(a=>!a.startsWith('--')).length?args.filter(a=>!a.startsWith('--')):['original','baked'];
assert.ok(variants.every(v=>['original','baked'].includes(v)),'Unsupported model variant');
const server=http.createServer((q,s)=>{
  const file=path.join(root,decodeURIComponent(q.url.split('?')[0]));
  if(!file.startsWith(root+'/')||!fs.existsSync(file)||fs.statSync(file).isDirectory()){s.writeHead(404);s.end();return;}
  s.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary'})[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(s);
});
function probe(){
  const model=HEROES.nin.root.children.find(o=>o.getObjectByName('Body'));
  const target=new T.WebGLRenderTarget(960,600,{format:T.RGBAFormat});
  const savedChildren=scene.children.map(o=>[o,o.visible]);
  const lights=[];scene.traverse(o=>{if(o.isLight)lights.push([o,o.intensity]);});
  const background=scene.background,clearAlpha=renderer.getClearAlpha();
  const clearColor=renderer.getClearColor(new T.Color()).clone(),prev=renderer.getRenderTarget();
  const rgba=()=>{renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,cam);
    const data=new Uint8Array(960*600*4);renderer.readRenderTargetPixels(target,0,0,960,600,data);return data;};
  try{
    for(const [o]of savedChildren)if(o!==HEROES.nin.root && !o.isLight)o.visible=false;
    scene.background=null;renderer.setClearColor(0,0);
    const rows=[];
    for(let direction=0;direction<8;direction++){
      P.aim=direction*Math.PI/4;STYLE_API.frame(0);
      for(const [light,power]of lights)light.intensity=power;
      const lit=rgba();for(const [light]of lights)light.intensity=0;
      const dark=rgba();let pixels=0,delta=0,max=0,changed=0,sum=0;
      for(let i=0;i<lit.length;i+=4)if(lit[i+3]>250 && dark[i+3]>250){
        pixels++;let d=0;for(let c=0;c<3;c++){d+=Math.abs(lit[i+c]-dark[i+c]);sum+=lit[i+c];}
        if(d)changed++;delta+=d;max=Math.max(max,d/3);
      }
      rows.push({direction,pixels,meanRGB:sum/(pixels*3),meanLightDelta:delta/(pixels*3),maxLightDelta:max,changed});
    }
    const materials=new Set();model.traverse(o=>{if(o.isMesh)materials.add(o.material.type);});
    return {model:STYLE_API.model,materials:[...materials],rows};
  }finally{
    for(const [o,v]of savedChildren)o.visible=v;
    for(const [light,power]of lights)light.intensity=power;
    scene.background=background;renderer.setClearColor(clearColor,clearAlpha);renderer.setRenderTarget(prev);target.dispose();
  }
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try{
    if(args.includes('--compare-only')){
      const page=await browser.newPage({viewport:{width:1920,height:1080}});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/game/styles/blender/compare.html`);
      const ready=()=>page.waitForFunction(()=>[...document.querySelectorAll('iframe')].every(f=>
        f.contentWindow.TESTKIT?.ready && f.contentWindow.__manual!==true));
      await ready();
      const models=await page.evaluate(()=>[...document.querySelectorAll('iframe')].map(f=>{
        const api=f.contentWindow.STYLE_API;api.frame(0);api.render();return api.model;
      }));
      assert.deepEqual(models.map(m=>m.variant),['original','v2','v3']);
      await page.selectOption('#right','baked');
      await page.waitForFunction(()=>document.querySelectorAll('iframe')[2].contentWindow.STYLE_API?.anim?.model==='baked');
      await ready();
      // Let each iframe's normal loop redraw after its responsive ResizeObserver.
      await page.evaluate(()=>Promise.all([...document.querySelectorAll('iframe')].map(f=>
        new Promise(resolve=>f.contentWindow.requestAnimationFrame(()=>
          f.contentWindow.requestAnimationFrame(resolve))))));
      await page.screenshot({path:path.join(out,'compare-page.png')});
      if(errors.length)throw Error(errors.join('\n'));
      const selected=await page.evaluate(()=>[...document.querySelectorAll('iframe')].map(f=>f.contentWindow.STYLE_API.model.variant));
      assert.deepEqual(selected,['original','v2','baked']);
      assert.equal(new URL(page.url()).searchParams.get('right'),'baked');
      console.log(JSON.stringify({models,selected,errors}));await page.close();return;
    }
    for(const variant of variants){
      const dir=path.join(out,variant);fs.mkdirSync(path.join(dir,'frames'),{recursive:true});
      const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>window.__manual=true);
      await page.goto(`http://127.0.0.1:${server.address().port}/game/styles/blender/index.html?model=${variant}`);
      await page.waitForFunction(()=>window.TESTKIT?.ready && window.STYLE_API?.model && document.querySelector('#cast-ult'));
      await page.addScriptTag({path:path.join(root,'game/artcheck/page-lib.js')});
      await page.evaluate(()=>ART.init());
      const scenes=[];
      for(const look of [0,2,4]){
        const stats=[];
        for(let direction=0;direction<8;direction++){
          const row=await page.evaluate(({look,direction})=>{
            setLook(look);ART.reset({aim:direction*Math.PI/4});
            ART.grab();return {image:ART.cv.toDataURL('image/png'),name:LOOKS[look].name,
              center:STYLE_API.toScreen(P.x,1,P.z)};
          },{look,direction});
          fs.writeFileSync(path.join(dir,`look${look}-dir${direction}.png`),Buffer.from(row.image.split(',')[1],'base64'));
          delete row.image;stats.push(row);
        }
        scenes.push({look,stats});
      }
      await page.evaluate(()=>{setLook(0);ART.reset();});
      const response=await page.evaluate(probe);
      fs.writeFileSync(path.join(dir,'probe.json'),JSON.stringify({response,scenes,errors},null,2));
      if(probeOnly){console.log(variant,JSON.stringify(response));await page.close();continue;}
      await page.addScriptTag({path:path.join(root,'tools/blender/play-session.js')});
      const length=await page.evaluate(()=>playTrial.length),rows=[];
      for(let f=0;f<length;f++){
        const row=await page.evaluate(()=>playTrial.next(true));
        fs.writeFileSync(path.join(dir,'frames',`${String(row.frame).padStart(4,'0')}.jpg`),Buffer.from(row.image.split(',')[1],'base64'));
        delete row.image;rows.push(row);
      }
      fs.writeFileSync(path.join(dir,'frames.json'),JSON.stringify(rows));
      if(errors.length)throw Error(errors.join('\n'));
      console.log(variant,JSON.stringify(response),length+' gameplay frames');
      await page.close();
    }
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
