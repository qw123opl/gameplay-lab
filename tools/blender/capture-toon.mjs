// Run via ego-browser nodejs with globalThis.toonCapture =
// {spaceId, baseUrl, root, out, mode:'functional'|'visual', variants?}.
// Uses the installed browser; never launches a second browser or edits a baseline.
const fs = await import('node:fs/promises'), path = await import('node:path');
const {createRequire} = await import('node:module'), crypto = await import('node:crypto');
const {spaceId,baseUrl,root,out,mode,variants} = globalThis.toonCapture;
const req=createRequire(path.join(root,'tools/blender/verify/package.json'));
const {PNG}=req('pngjs'),play=req('./bot.cjs'),{nonblank}=req('./compare.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const task=await taskSpace(spaceId),page=task.page('p1');
const specs=variants || (mode==='functional' ? [
  {id:'v3-standard',model:'v3',shading:'standard'},
  {id:'v3-toon',model:'v3',shading:'toon'},
  {id:'inkhat-toon',model:'inkhat',shading:'toon'},
  {id:'inkhat-toon-low',model:'inkhat',shading:'toon',low:true}
] : [
  {id:'original',model:'original',shading:'standard'},
  {id:'v3',model:'v3',shading:'standard'},
  {id:'inkhat-toon',model:'inkhat',shading:'toon'}
]);
await fs.mkdir(out,{recursive:true});
for(const spec of specs){
  const dir=path.join(out,spec.id);await fs.mkdir(dir); // Never mix two runs.
  await page.goto(baseUrl+'/game/styles/blender/index.html?'+new URLSearchParams({
    model:spec.model,shading:spec.shading,low:spec.low?'1':'0',verify:'1',seed:'12345'}));
  await page.waitForFunction(()=>window.TESTKIT?.ready);
  const loaded=await page.evaluate(()=>{
    window.toonErrors=[];
    addEventListener('error',e=>toonErrors.push(e.message));
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {anim:STYLE_API.anim,shading:STYLE_API.shading.state(),renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),ua:navigator.userAgent};
  });
  const report={mode:mode==='functional'?'functional-only-no-approved-pixel-baseline':'visual-evidence',spec,loaded,checks:[],captures:[]};
  report.sources={};
  for(const file of ['game/styles/blender/index.html','game/styles/blender/character.js','game/styles/blender/shading.js',
    'game/styles/blender/fx.js','game/styles/blender/testkit.js','game/styles/shared/game.js','tools/blender/verify/bot.cjs',
    'game/styles/blender/assets/assassin'+(spec.model==='original'?'':'_'+spec.model)+'.glb'])
    report.sources[file]=hash(await fs.readFile(path.join(root,file)));
  const check=(id,pass,detail)=>report.checks.push({id,pass:!!pass,detail});
  const save=async(name)=>{
    const image=await page.evaluate(()=>{STYLE_API.render();return STYLE_API.canvas.toDataURL('image/png');});
    const bytes=Buffer.from(image.split(',')[1],'base64');await fs.writeFile(path.join(dir,name+'.png'),bytes);return bytes;
  };
  if(mode==='functional'){
    const capture=async(name,state)=>{
      const bytes=await save(name),png=PNG.sync.read(bytes);
      check('canvas:'+name,png.width===960&&png.height===600&&nonblank(png),'960×600 非空白畫布');
      report.captures.push({name,frame:state.frame,sha256:hash(bytes)});
    };
    const {trace,inputs,...bot}=await play(page,capture,check);report.bot=bot;
    // Remove the intentional model label only; all gameplay and FX state remains.
    report.stateSha256=hash(JSON.stringify(trace.map(({model,...row})=>row)));
    report.inputSha256=hash(JSON.stringify(inputs));
    await fs.writeFile(path.join(dir,'trace.json'),JSON.stringify(trace));
    await fs.writeFile(path.join(dir,'inputs.json'),JSON.stringify(inputs));
    check('correct-model',loaded.anim.model===spec.model&&loaded.anim.bones===60&&loaded.anim.actions.length===13,'v3 骨架與 13 動作');
    const shader=await page.evaluate(()=>({errors:toonErrors,materials:[...new Set(
      (()=>{const a=[];H.root.getObjectByName('Body').parent.traverse(o=>{if(o.isMesh)a.push(o.material);});return a;})()
    )].map(m=>({type:m.type,roughness:m.roughness,metalness:m.metalness})),failedPrograms:renderer.info.programs.filter(p=>p.diagnostics&&!p.diagnostics.runnable).length}));
    report.shader=shader;
    check('runtime-errors',!shader.errors.length&&!shader.failedPrograms,JSON.stringify(shader.errors));
    if(spec.shading==='toon')check('matte',shader.materials.every(m=>m.type==='MeshStandardMaterial'&&m.roughness===1&&m.metalness===0),'粗糙度 1、金屬度 0；shader 清除鏡面項');
  }else{
    await page.evaluate(()=>TESTKIT.prepare());
    for(let direction=0;direction<8;direction++){
      const meta=await page.evaluate(d=>{P.aim=d*Math.PI/4;STYLE_API.frame(0);STYLE_API.render();return {direction:d,center:STYLE_API.toScreen(P.x,1,P.z)};},direction);
      await save('direction-'+direction);report.captures.push(meta);
    }
    // Reload for each shot: no lingering spring/particle/RNG state from other scenes.
    for(const cut of ['smoke','ghostfire','flurry']){
      const frames=path.join(dir,cut);await fs.mkdir(frames);
      await page.reload();await page.waitForFunction(()=>window.TESTKIT?.ready);
      await page.evaluate(cut=>{
        TESTKIT.prepare();
        if(cut==='ghostfire')setLook(LOOKS.findIndex(l=>l.name==='幽冥鬼火'));
      },cut);
      await page.focus('#view');
      const rows=[],events=[];
      const key=async(code,down,f)=>{await page.keyboard[down?'down':'up'](code);events.push({f,code,down});};
      // 5 seconds per cut; original keyboard input drives the production game.
      for(let f=0;f<300;f++){
        if(cut==='smoke'){
          if(f===12)await key('KeyQ',true,f);if(f===13)await key('KeyQ',false,f);
          if(f===100)await key('KeyD',true,f);if(f===126)await key('KeyD',false,f);
          if(f===155)await key('KeyJ',true,f);if(f===156)await key('KeyJ',false,f);
          if(f===190)await key('KeyK',true,f);if(f===191)await key('KeyK',false,f);
        }else if(cut==='ghostfire'){
          if(f===12){await key('KeyA',true,f);await key('KeyW',true,f);}
          if(f===45)await key('KeyA',false,f);if(f===72)await key('KeyW',false,f);
          if(f===110)await key('KeyQ',true,f);if(f===111)await key('KeyQ',false,f);
          if(f===200)await key('KeyJ',true,f);if(f===260)await key('KeyJ',false,f);
        }else{
          if(f===0)await key('KeyD',true,f);if(f===17)await key('KeyD',false,f);
          if(f===45)await key('KeyJ',true,f);if(f===105)await key('KeyJ',false,f);
          if(f===180)await key('KeyJ',true,f);if(f===240)await key('KeyJ',false,f);
        }
        const row=await page.evaluate(({capture,cut})=>{
          const state=TESTKIT.step(1)[0],reflection=scene.getObjectByName('fx:flurry/reflection');
          return {state,center:STYLE_API.toScreen(P.x,1,P.z),look:LOOKS[look].name,
            reflection:reflection?.visible?reflection.intensity:0,
            image:capture?STYLE_API.canvas.toDataURL('image/jpeg',.92):null};
        },{capture:f%2===0,cut});
        if(row.image)await fs.writeFile(path.join(frames,String(f/2).padStart(4,'0')+'.jpg'),Buffer.from(row.image.split(',')[1],'base64'));
        delete row.image;rows.push(row);
      }
      await fs.writeFile(path.join(frames,'frames.json'),JSON.stringify({fps:30,simulationHz:60,events,rows}));
      console.log({variant:spec.id,cut,frames:150,reflectionFrames:rows.filter(r=>r.reflection>0).length});
    }
  }
  report.status=mode==='visual'?'captured':report.checks.every(c=>c.pass)?'passed':'failed';
  await fs.writeFile(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log({variant:spec.id,mode,status:report.status,passed:report.checks.filter(c=>c.pass).length,total:report.checks.length,stateSha256:report.stateSha256,renderer:loaded.renderer});
  if(report.status==='failed')throw Error('Functional checks failed: '+spec.id);
}
