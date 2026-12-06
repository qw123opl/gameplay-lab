// Functional evidence for models without approved pixel baselines; never writes baselines.
// node tools/blender/check-bake-functional.cjs <new-output-directory>
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createRequire}=require('node:module'),{pathToFileURL}=require('node:url');
const verifyRequire=createRequire(path.join(__dirname,'verify/package.json'));
const {chromium}=verifyRequire('playwright'),{PNG}=verifyRequire('pngjs');
const play=require('./verify/bot.cjs'),{nonblank}=require('./verify/compare.cjs');
const root=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]);
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const json=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');
(async()=>{
  fs.mkdirSync(out); // New output only: never mix evidence from separate runs.
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try{
    for(const model of ['inkhat','v2','v3','baked']){
      const dir=path.join(out,model);fs.mkdirSync(dir);
      const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1,locale:'en-US',timezoneId:'UTC',offline:true});
      const report={mode:'functional-only-no-pixel-baseline',model,checks:[],captures:[],errors:[],sources:{}};
      const check=(id,pass,detail)=>report.checks.push({id,pass:!!pass,detail});
      page.on('pageerror',e=>report.errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
      page.on('requestfailed',r=>report.errors.push(r.url()+': '+r.failure()?.errorText));
      for(const file of ['game/styles/blender/index.html','game/styles/blender/character.js','game/styles/blender/testkit.js',
        'game/styles/blender/fx.js','game/styles/shared/game.js','tools/blender/verify/bot.cjs','tools/blender/verify/compare.cjs',
        'game/styles/blender/assets/assassin_'+model+'.glb','docs/assassin-art/styles/blender/play-standalone.html'])
        report.sources[file]=hash(fs.readFileSync(path.join(root,file)));
      await page.goto(pathToFileURL(path.join(root,'docs/assassin-art/styles/blender/play-standalone.html')).href+
        '?verify=1&seed=12345'+(model==='inkhat'?'':'&model='+model));
      await page.waitForFunction(()=>window.TESTKIT?.ready);
      report.loaded=await page.evaluate(()=>({model:ASSASSIN_MODEL,anim:STYLE_API.anim,unlit:STYLE_API.model.unlit,
        deterministic:TESTKIT.deterministic,follow:STYLE_API.followBones.enabled,shading:STYLE_API.shading.state(),
        renderer:renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
      const loaded=report.loaded,following=model!=='baked';
      check('model',loaded.model===model&&loaded.anim.model===model&&loaded.anim.bones===(following?60:57)&&
        loaded.anim.actions.length===13&&loaded.follow===following&&loaded.unlit===!following&&loaded.deterministic,
        '正確模型、骨頭、13 動作、彈簧狀態、材質與固定時鐘');
      check('standard-lighting',!loaded.shading.active&&loaded.shading.key==='scene'&&loaded.shading.ramp==='off'&&loaded.shading.rim===0,
        '未指定 shading 時維持原版打光');
      if(model==='inkhat')check('default-model',!new URL(page.url()).searchParams.has('model'),
        '未指定 model，確實走預設深墨斗笠路徑');
      const capture=async(name,state)=>{
        const rect=await page.locator('#view canvas').boundingBox();
        const bytes=await page.screenshot({clip:rect,animations:'disabled',timeout:60000});
        fs.writeFileSync(path.join(dir,name+'.png'),bytes);
        const png=PNG.sync.read(bytes);
        check('canvas:'+name,png.width===960&&png.height===600&&nonblank(png),'960×600 非空白畫布');
        const spring=await page.evaluate(()=>STYLE_API.followBones.state());
        report.captures.push({name,frame:state.frame,sha256:hash(bytes),spring});
      };
      const {trace,inputs,...bot}=await play(page,capture,check);report.bot=bot;
      if(following){
        const spring=report.captures.flatMap(c=>c.spring);
        check('spring-motion',spring.some(s=>s.angle>.001)&&spring.every(s=>s.angle<=s.limit+1e-6),
          '配件彈簧有實際偏移且不超過角度上限');
      }
      check('runtime-errors',report.errors.length===0,report.errors.join('; ')||'沒有頁面或請求錯誤');
      report.traceSha256=hash(JSON.stringify(trace));report.inputSha256=hash(JSON.stringify(inputs));
      report.score={passed:report.checks.filter(c=>c.pass).length,total:report.checks.length};
      report.status=report.score.passed===report.score.total?'functional-passed':'failed';
      report.limitations=['沒有已審核像素基準，非正式畫面回歸通過。','Chromium SwiftShader，不代表原生 GPU 效能。'];
      json(path.join(dir,'report.json'),report);json(path.join(dir,'trace.json'),trace);json(path.join(dir,'inputs.json'),inputs);
      console.log(JSON.stringify({model,status:report.status,score:report.score,captures:report.captures.length,errors:report.errors}));
      await page.close();if(report.status!=='functional-passed')throw Error(model+' functional check failed');
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
