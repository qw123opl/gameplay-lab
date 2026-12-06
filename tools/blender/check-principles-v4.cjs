// Supplemental functional checks; no creation or replacement of pixel baselines.
// node tools/blender/check-principles-v4.cjs http://127.0.0.1:8774 NEW_OUTPUT_DIR
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createRequire}=require('node:module');
const req=createRequire(path.join(__dirname,'verify/package.json'));
const {chromium}=req('playwright'),{PNG}=req('pngjs');
const play=require('./verify/bot.cjs'),{nonblank}=require('./verify/compare.cjs');
const root=path.resolve(__dirname,'../..'),base=process.argv[2],out=path.resolve(process.argv[3]);
const hash=v=>crypto.createHash('sha256').update(v).digest('hex');
const json=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const normalize=trace=>trace.map(({model,...state})=>state);
(async()=>{
  fs.mkdirSync(out); // A fresh folder is required; avoid mixing evidence.
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const summaries=[];let reference;
  try {
    for(const [model,quality] of [['inkhat','normal'],['inkhat_v4','normal'],['inkhat_v4','low']]) {
      const dir=path.join(out,model+'-'+quality);fs.mkdirSync(dir);
      const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1,locale:'en-US',timezoneId:'UTC'});
      await page.route('**/favicon.ico',route=>route.fulfill({status:204,body:''}));
      const report={mode:'functional-only-no-approved-pixel-baseline',model,quality,checks:[],captures:[],errors:[],sources:{}};
      const check=(id,pass,detail)=>report.checks.push({id,pass:!!pass,detail});
      page.on('pageerror',e=>report.errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))report.errors.push(m.text());});
      page.on('requestfailed',r=>report.errors.push(r.url()+': '+r.failure()?.errorText));
      for(const file of ['game/styles/blender/index.html','game/styles/blender/character.js','game/styles/blender/testkit.js',
        'game/styles/blender/fx.js','game/styles/shared/game.js','tools/blender/verify/bot.cjs','tools/blender/verify/compare.cjs',
        'game/styles/blender/assets/assassin_'+model+'.glb']) report.sources[file]=hash(fs.readFileSync(path.join(root,file)));
      report.url=new URL('/game/styles/blender/index.html?verify=1&seed=12345&model='+model+'&low='+(quality==='low'?1:0),base).href;
      await page.goto(report.url);await page.waitForFunction(()=>window.TESTKIT?.ready);
      report.loaded=await page.evaluate(()=>({model:ASSASSIN_MODEL,anim:STYLE_API.anim,unlit:STYLE_API.model.unlit,
        deterministic:TESTKIT.deterministic,follow:STYLE_API.followBones.enabled,shading:STYLE_API.shading.state(),
        renderer:renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
      const s=report.loaded;
      check('model',s.model===model&&s.anim.model===model&&s.anim.bones===60&&s.anim.actions.length===13&&s.follow&&!s.unlit&&s.deterministic,
        '指定模型、60 骨、13 動作、彈簧與固定時鐘');
      check('standard-lighting',!s.shading.active&&s.shading.key==='scene'&&s.shading.ramp==='off'&&s.shading.rim===0,'保留 standard 原版打光');
      const capture=async(name,state)=>{
        const rect=await page.locator('#view canvas').boundingBox();
        const bytes=await page.screenshot({clip:rect,animations:'disabled',timeout:60000});
        fs.writeFileSync(path.join(dir,name+'.png'),bytes);
        const png=PNG.sync.read(bytes);
        check('canvas:'+name,png.width===960&&png.height===600&&nonblank(png),'960×600 非空白畫布');
        report.captures.push({name,frame:state.frame,sha256:hash(bytes),spring:await page.evaluate(()=>STYLE_API.followBones.state())});
      };
      const {trace,inputs,...bot}=await play(page,capture,check);report.bot=bot;
      const motion=report.captures.flatMap(c=>c.spring);
      check('spring-motion',motion.some(s=>s.angle>.001)&&motion.every(s=>s.angle<=s.limit+1e-6),'配件跟隨有偏移且未超過角度上限');
      const replay={state:hash(JSON.stringify(normalize(trace))),input:hash(JSON.stringify(inputs))};
      if(!reference)reference=replay;
      check('identical-game-and-FX-state',reference.state===replay.state,'移除 model 標籤後，每格遊戲狀態與 FX03/04/05 顯示狀態逐值相同');
      check('identical-key-inputs',reference.input===replay.input,'相同逐格鍵盤輸入');
      check('runtime-errors',report.errors.length===0,report.errors.join('; ')||'無頁面與請求錯誤');
      report.replay=replay;report.score={passed:report.checks.filter(c=>c.pass).length,total:report.checks.length};
      report.status=report.score.passed===report.score.total?'functional-passed':'failed';
      report.limitations=['沒有已審核新模型像素基準，非新模型零像素差異通過。','SwiftShader，不代表實體手機或原生 GPU 效能。'];
      json(path.join(dir,'report.json'),report);json(path.join(dir,'trace.json'),trace);json(path.join(dir,'inputs.json'),inputs);
      const summary={model,quality,status:report.status,score:report.score,captures:report.captures.length,errors:report.errors};
      summaries.push(summary);console.log(JSON.stringify(summary));
      await page.close();
    }
    json(path.join(out,'summary.json'),summaries);
    if(summaries.some(r=>r.status!=='functional-passed'))throw Error('Functional check failed; inspect reports.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
