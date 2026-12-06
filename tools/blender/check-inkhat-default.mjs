// Run with ego-browser nodejs and globalThis.inkhatDefault = {spaceId,baseUrl,root,out}.
// Functional evidence only: never creates or changes a pixel baseline.
const fs=await import('node:fs/promises'),path=await import('node:path');
const assert=(await import('node:assert/strict')).default;
const {createRequire}=await import('node:module');
const crypto=await import('node:crypto');
const {spaceId,baseUrl,root,out}=globalThis.inkhatDefault;
const req=createRequire(path.join(root,'tools/blender/verify/package.json'));
const play=req('./bot.cjs'),{nonblank}=req('./compare.cjs'),{PNG}=req('pngjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const task=await taskSpace(spaceId),page=task.page('p1');
await fs.mkdir(out); // Refuse to mix evidence from separate runs.
const report={mode:'functional-only-no-pixel-baseline',checks:[],variants:[]};
const check=(id,pass,detail)=>{report.checks.push({id,pass:!!pass,detail});assert.ok(pass,id+': '+detail);};
const state=()=>page.evaluate(()=>({url:location.href,model:STYLE_API.model,anim:STYLE_API.anim,
  shading:STYLE_API.shading.state(),selected:document.querySelector('.model-choice[aria-current="page"]')?.id,
  failedPrograms:renderer.info.programs.filter(p=>p.diagnostics&&!p.diagnostics.runnable).length,
  renderer:renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
const goto=async(query='')=>{await page.goto(baseUrl+'/game/styles/blender/index.html'+query);await page.waitForFunction(()=>window.TESTKIT?.ready);};
await goto();report.default=await state();
check('no-query-default',new URL(report.default.url).search===''&&report.default.model.variant==='inkhat'&&
  report.default.model.file==='assassin_inkhat.glb'&&report.default.selected==='modelInkhat'&&!report.default.shading.active,
  '無參數頁載入深墨斗笠，頁首選中 inkhat，standard 打光未啟用額外 shader');
await page.screenshot({path:path.join(out,'default-page.png')});
await page.evaluate(await fs.readFile(path.join(root,'game/artcheck/page-lib.js'),'utf8'));
const directions=await page.evaluate(()=>{
  ART.init();
  const dirs=[['東',0],['東南',Math.PI/4],['南',Math.PI/2],['西南',Math.PI*3/4],
    ['西',Math.PI],['西北',-Math.PI*3/4],['北',-Math.PI/2],['東北',-Math.PI/4]];
  for(const [name,aim] of dirs){ART.reset({aim});ART.tile('朝'+name,0,0,240,200);}
  return ART.sheet(4);
});
await fs.writeFile(path.join(out,'default-eight-directions.png'),Buffer.from(directions.split(',')[1],'base64'));
// Original bot and real keyboard inputs, with no model/shading query override.
await goto('?verify=1&seed=12345');
const captures=[];
const {trace,inputs,...bot}=await play(page,async(name,snapshot)=>{
  const data=await page.evaluate(()=>{STYLE_API.render();return STYLE_API.canvas.toDataURL('image/png');});
  const bytes=Buffer.from(data.split(',')[1],'base64'),png=PNG.sync.read(bytes);
  check('canvas:'+name,png.width===960&&png.height===600&&nonblank(png),'960×600 非空白畫布');
  await fs.writeFile(path.join(out,name+'.png'),bytes);captures.push({name,frame:snapshot.frame,sha256:hash(bytes)});
},check);
report.bot=bot;report.captures=captures;
report.stateSha256=hash(JSON.stringify(trace.map(({model,...row})=>row)));
report.inputSha256=hash(JSON.stringify(inputs));
await fs.writeFile(path.join(out,'trace.json'),JSON.stringify(trace));
await fs.writeFile(path.join(out,'inputs.json'),JSON.stringify(inputs));
for(const model of ['original','v2','v3','baked','inkhat'])for(const shading of ['standard','toon']){
  await goto('?'+new URLSearchParams({model,shading}));const loaded=await state();
  check('variant:'+model+'/'+shading,loaded.model.variant===model&&loaded.shading.active===(shading==='toon')&&
    loaded.failedPrograms===0,'既有模型／打光參數正常載入');report.variants.push(loaded);
}
await goto('?shading=toon');const toon=await state();
check('toon-only-default',toon.model.variant==='inkhat'&&toon.shading.active,'只指定 toon 仍載入預設 inkhat');
// Model links must retain the selected lighting parameters.
await page.click('#modelOriginal');await page.waitForFunction(()=>window.TESTKIT?.ready&&ASSASSIN_MODEL==='original');
check('link-preserves-toon',(await state()).shading.active,'切回原版模型仍保留 toon 參數');
for(const query of ['', '?left=original&middle=v3&right=inkhat&rightShading=toon']){
  await page.goto(baseUrl+'/game/styles/blender/compare.html'+query);
  await page.waitForFunction(()=>[...document.querySelectorAll('iframe')].every(f=>f.contentWindow.TESTKIT?.ready));
  const frames=await page.evaluate(()=>[...document.querySelectorAll('iframe')].map(f=>({
    model:f.contentWindow.STYLE_API.model.variant,shading:f.contentWindow.STYLE_API.shading.state(),
    selected:f.closest('section').querySelector('select').value})));
  check('compare:'+query,frames.every((f,i)=>f.model===(query?['original','v3','inkhat'][i]:'inkhat')&&
    f.selected===f.model&&f.shading.active===!!(query&&i===2)),'三欄預設與指定組合正常載入');
  if(!query){report.compareDefault=frames;await page.screenshot({path:path.join(out,'compare-default.png')});}
}
report.sources={};
for(const file of ['game/styles/blender/index.html','game/styles/blender/compare.html','game/styles/blender/shading.js',
  'game/styles/blender/character.js','game/styles/blender/fx.js','game/styles/shared/game.js',
  'game/styles/blender/assets/assassin_inkhat.glb','tools/blender/verify/bot.cjs'])
  report.sources[file]=hash(await fs.readFile(path.join(root,file)));
report.status='functional-passed';report.score={passed:report.checks.length,total:report.checks.length};
await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log({status:report.status,score:report.score,default:report.default,captures:captures.length});
