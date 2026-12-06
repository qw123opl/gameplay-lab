// Run inside ego-browser nodejs after setting globalThis.mergeCheck.
// Reuses the unchanged #39 bot; creates evidence only, never a pixel baseline.
const {root, spaceId, model, url, out} = globalThis.mergeCheck;
const fs = await import('node:fs/promises');
const path = await import('node:path');
const {createRequire} = await import('node:module');
const {createHash} = await import('node:crypto');
const require = createRequire(path.join(root, 'tools/blender/verify/package.json'));
const play = require('./bot.cjs'), {nonblank} = require('./compare.cjs'), {PNG} = require('pngjs');
const hash = value => createHash('sha256').update(value).digest('hex');
const task = await taskSpace(spaceId), page = task.page('p1');
await fs.mkdir(out, {recursive:false});
await page.cdp('Page.addScriptToEvaluateOnNewDocument', {source: `
  window.mergeErrors=[];
  addEventListener('error',e=>mergeErrors.push(e.message || 'resource error'));
  addEventListener('unhandledrejection',e=>mergeErrors.push(String(e.reason)));
`});
await page.goto(url);
await page.waitForFunction(()=>window.TESTKIT?.ready);
const report = {mode:'functional-only-no-pixel-baseline',model,url,checks:[],captures:[],
  sources:{},limitations:['Ego Lite / Metal 功能與非空白畫面驗證；不是像素回歸或 GPU 效能驗收。']};
for(const file of ['game/styles/blender/index.html','game/styles/blender/testkit.js',
  'game/styles/blender/character.js','game/styles/blender/fx.js','game/styles/shared/game.js',
  'game/styles/blender/assets/assassin_'+model+'.glb','tools/blender/bundle-standalone.cjs',
  'tools/blender/verify/bot.cjs','tools/blender/verify/compare.cjs']) {
  report.sources[file]=hash(await fs.readFile(path.join(root,file)));
}
if(url.startsWith('file:')) report.standaloneSha256=hash(await fs.readFile(new URL(url.split('?')[0])));
const check=(id,pass,detail)=>report.checks.push({id,pass:!!pass,detail});
report.loaded=await page.evaluate(()=>({model:ASSASSIN_MODEL,anim:STYLE_API.anim,
  deterministic:TESTKIT.deterministic,follow:STYLE_API.followBones.enabled,
  renderer:renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
check('model',report.loaded.model===model && report.loaded.anim.model===model &&
  report.loaded.anim.bones===60 && report.loaded.anim.actions.length===13 &&
  report.loaded.follow && report.loaded.deterministic,'正確模型、60 骨、13 動作、跟隨骨及固定時鐘');
const capture=async(name,state)=>{
  const clip=await page.evaluate(()=>{
    const r=document.querySelector('#view canvas').getBoundingClientRect();
    return {x:r.x,y:r.y,width:r.width,height:r.height};
  });
  const file=path.join(out,name+'.png');
  await page.screenshot({path:file,clip});
  const bytes=await fs.readFile(file), png=PNG.sync.read(bytes);
  check('canvas:'+name,png.width===960&&png.height===600&&nonblank(png),'960×600 非空白畫布');
  report.captures.push({name,frame:state.frame,sha256:hash(bytes)});
};
const {trace,inputs,...bot}=await play(page,capture,check);
report.bot=bot;
report.errors=await page.evaluate(()=>mergeErrors);
check('runtime-errors',report.errors.length===0,report.errors.join('; ')||'沒有 window error 或 unhandled rejection');
report.traceSha256=hash(JSON.stringify(trace));report.inputSha256=hash(JSON.stringify(inputs));
report.score={passed:report.checks.filter(c=>c.pass).length,total:report.checks.length};
report.status=report.score.passed===report.score.total?'functional-passed':'failed';
for(const [file,value] of [['report.json',report],['trace.json',trace],['inputs.json',inputs]])
  await fs.writeFile(path.join(out,file),JSON.stringify(value,null,2)+'\n');
console.log({model,status:report.status,score:report.score,captures:report.captures.length,bot,errors:report.errors});
if(report.status!=='functional-passed')throw Error('功能檢查失敗，請讀 report.json');
