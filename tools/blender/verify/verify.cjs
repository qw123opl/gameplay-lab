#!/usr/bin/env node
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{PNG}=require('pngjs');
const {compare,nonblank}=require('./compare.cjs'),play=require('./bot.cjs');
const ROOT=path.resolve(__dirname,'../../..');
const DOCS=path.join(ROOT,'docs/assassin-art/styles/blender/verify');
const args=process.argv.slice(2);
// Single-case runner; suite.cjs runs the approved model/quality matrix.
const options={model:'original',quality:'normal',seed:12345,create:false};
for(let i=0;i<args.length;i++){
  const a=args[i];
  if(a==='--create-baseline')options.create=true;
  else if(['--model','--quality','--seed','--out','--baseline'].includes(a)){
    if(!args[i+1]||args[i+1].startsWith('--'))throw new Error(`${a} 缺少值`);
    options[a.slice(2)]=args[++i];
  }else throw new Error(`未知參數 ${a}`);
}
if(!['original','inkhat','v2','v3','baked'].includes(options.model)||!['normal','low'].includes(options.quality))throw new Error('model 必須是 original/inkhat/v2/v3/baked；quality 必須是 normal/low');
options.seed=Number(options.seed);
if(!Number.isInteger(options.seed)||options.seed<0||options.seed>0xffffffff)throw new Error('seed 必須是 uint32');
const runId=new Date().toISOString().replace(/[:.]/g,'-');
const out=path.resolve(options.out||path.join(__dirname,'out',`${runId}-${options.model}-${options.quality}`));
const baseline=path.resolve(options.baseline||path.join(DOCS,'baselines',`${options.model}-${options.quality}`));
if(fs.existsSync(out))throw new Error(`輸出路徑已存在，請使用新路徑：${out}`);
if(options.create&&fs.existsSync(baseline))throw new Error(`基準已存在；請提供新的 --baseline 路徑供人工審核，禁止自動覆寫：${baseline}`);
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.mkdirSync(out); // Exclusive creation also rejects concurrent writers.
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const json=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');
const check=(id,pass,detail)=>report.checks.push({id,pass:!!pass,detail});
const report={schema:1,runId,status:'running',mode:options.create?'create-baseline':'compare',
  model:options.model,shading:'standard',quality:options.quality,seed:options.seed,checks:[],captures:[],errors:[],
  limitations:['SwiftShader 畫面回歸，不代表真實 GPU 效能。','固定練習靶，敵人 AI 暫停；不是自動戰術或勝率評估。','只比較遊戲畫布；DOM、手機觸控及視覺美感由其他驗收覆蓋。']};
function sourceHashes(){
  const files=[];
  for(const dir of ['game/styles/blender','game/styles/shared','game/styles/ink','game/styles/vendor','tools/blender/verify']){
    function walk(p){for(const ent of fs.readdirSync(p,{withFileTypes:true})){
      if(['node_modules','out'].includes(ent.name))continue;
      const full=path.join(p,ent.name);
      if(ent.isDirectory())walk(full);else if(/\.(js|cjs|html|css|glb|png|webp|json)$/.test(ent.name))files.push(full);
    }}walk(path.join(ROOT,dir));
  }
  return Object.fromEntries(files.sort().map(file=>[path.relative(ROOT,file),hash(fs.readFileSync(file))]));
}
function serve(){
  const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary'};
  const server=http.createServer((req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost'),file=path.resolve(ROOT,'.'+decodeURIComponent(url.pathname));
      if(!file.startsWith(ROOT+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
        res.writeHead(url.pathname==='/favicon.ico'?204:404);return res.end();
      }
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
      fs.createReadStream(file).pipe(res);
    }catch{res.writeHead(400);res.end();}
  });
  return server;
}
function finish(){
  const failed=report.checks.filter(c=>!c.pass).length+report.errors.length;
  if(report.status!=='skipped')report.status=failed?'failed':options.create?'baseline-created':'passed';
  report.score={passed:report.checks.filter(c=>c.pass).length,total:report.checks.length,failed};
  json(path.join(out,'report.json'),report);
  const rel=f=>path.relative(out,f).split(path.sep).join('/');
  const rows=report.captures.map(c=>`| ${c.name} | ${c.frame} | ${c.changedPixels??'建立基準'} | [目前](${c.actual})${c.diff?` / [差異](${c.diff})`:''} |`).join('\n');
  const md=`# 刺客自動驗收\n\n狀態：**${report.status}**；${report.model} / ${report.quality}；seed=${report.seed}。\n\n`+
    `機器檢查 ${report.score.passed}/${report.score.total}；錯誤 ${report.errors.length}。\n\n`+
    report.checks.map(c=>`- [${c.pass?'x':' '}] ${c.id}：${c.detail}`).join('\n')+
    `\n\n| 關鍵幀 | frame | 差異像素（門檻 0） | 證據 |\n|---|---:|---:|---|\n${rows}\n\n`+
    `限制：\n\n${report.limitations.map(s=>'- '+s).join('\n')}\n\n`+
    (report.reason?`跳過原因：${report.reason}\n\n`:'')+report.errors.map(s=>`錯誤：${s}\n`).join('')+
    `\n[完整 JSON](report.json)`+
    (fs.existsSync(path.join(out,'trace.json'))?' · [逐格軌跡](trace.json) · [輸入紀錄](inputs.json)':'')+'\n';
  fs.writeFileSync(path.join(out,'report.md'),md);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  fs.writeFileSync(path.join(out,'report.html'),`<!doctype html><meta charset="utf-8"><title>刺客驗收 ${esc(runId)}</title><style>body{font:16px system-ui;background:#eee9d9;color:#273a32;margin:24px}article{margin:24px 0}img{width:32%;height:auto}pre{white-space:pre-wrap}</style><h1>${esc(report.status)} · ${esc(options.model)} / ${esc(options.quality)}</h1><pre>${esc(md)}</pre>`+
    report.captures.map(c=>`<article><h2>${esc(c.name)} · frame ${c.frame} · 差異 ${c.changedPixels??'基準'} px</h2><p>基準 / 目前 / 差異（紅色）</p>${[c.expected,c.actual,c.diff].map(f=>f?`<img src="${esc(f)}" alt="${esc(c.name)}">`:'').join('')}</article>`).join(''));
  console.log(`${report.status}: ${report.score.passed}/${report.score.total} checks; ${report.captures.length} captures; ${rel(path.join(out,'report.md'))} (${out})`);
  if(failed)process.exitCode=1;
}
async function main(){
  report.commit=execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();
  report.sources=sourceHashes();
  const asset=`game/styles/blender/assets/assassin${options.model==='original'?'':'_'+options.model}.glb`;
  if(!fs.existsSync(path.join(ROOT,asset))){
    if(['original','inkhat'].includes(options.model))throw new Error('已審核模型缺失：'+asset);
    report.status='skipped';report.reason=`${asset} 不存在，沒有假裝用原版代跑。`;return;
  }
  let expected;
  if(!options.create){
    const file=path.join(baseline,'manifest.json');
    if(!fs.existsSync(file))throw new Error(`缺少基準 ${file}；先明確執行 npm run baseline`);
    expected=JSON.parse(fs.readFileSync(file));
    report.baseline={manifest:baseline,sha256:hash(fs.readFileSync(file)),sourceCommit:expected.commit};
  }
  const server=serve();let browser;
  try{
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
    const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1,locale:'en-US',timezoneId:'UTC'});
    page.on('pageerror',e=>report.errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
    page.on('requestfailed',r=>report.errors.push(`${r.url()}: ${r.failure()?.errorText}`));
    page.on('response',r=>{if(r.status()>=400)report.errors.push(`HTTP ${r.status()} ${r.url()}`);});
    const query=new URLSearchParams({hero:'nin',verify:'1',seed:String(options.seed),low:options.quality==='low'?'1':'0'});
    // Exercise the real default for inkhat, including its default lighting.
    // Keep #39's original model and standard lighting pinned explicitly.
    if(options.model!=='inkhat'){query.set('model',options.model);query.set('shading','standard');}
    report.page='game/styles/blender/index.html?'+query;
    await page.goto(`http://127.0.0.1:${server.address().port}/game/styles/blender/index.html?${query}`);
    await page.waitForFunction(()=>window.TESTKIT?.ready,{},{timeout:30000});
    report.appearance=await page.evaluate(()=>({model:ASSASSIN_MODEL,file:STYLE_API.model.file,shading:STYLE_API.shading.state()}));
    const appearance=report.appearance,lighting=appearance.shading;
    check('appearance',appearance.model===options.model&&appearance.file===path.basename(asset)&&
      !lighting.active&&lighting.key==='scene'&&lighting.ramp==='off'&&lighting.rim===0,
      '實際載入 '+appearance.file+'；standard 打光'+(options.model==='inkhat'?'；未指定 model/shading，驗證頁面預設':''));
    if(report.checks.some(c=>!c.pass))throw new Error('實際模型或打光與已審核設定不符');
    const gpu=await page.evaluate(()=>{
      const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
      return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    });
    report.environment={platform:process.platform,arch:process.arch,browser:browser.version(),
      playwright:require('playwright/package.json').version,renderer:gpu,viewport:[1280,900],canvas:[960,600],dpr:1};
    if(expected){
      check('environment',JSON.stringify(expected.environment)===JSON.stringify(report.environment),'瀏覽器、GPU 後端、平台、尺寸必須和基準一致');
      check('configuration',expected.seed===options.seed&&expected.model===options.model&&expected.quality===options.quality&&
        (expected.shading??'standard')===report.shading,'種子、模型、打光及畫質必須和基準一致（#39 未記 shading 時為 standard）');
      if(report.checks.some(c=>!c.pass))throw new Error('環境或設定與基準不符，請在原環境重跑，或建立獨立的新基準供審核');
    }
    const capture=async(name,state)=>{
      if(report.captures.some(c=>c.name===name))throw new Error('重複關鍵幀名稱 '+name);
      const file=`${name}.png`;
      // The fixture pins the canvas rectangle. Avoid locator's wall-clock
      // stability polling, which conflicts with the deliberately frozen clock.
      const rect=await page.locator('#view canvas').boundingBox();
      if(!rect||rect.x!==0||rect.y!==0||rect.width!==960||rect.height!==600)
        throw new Error('測試畫布未固定在 0,0 / 960×600：'+JSON.stringify(rect));
      const bytes=await page.screenshot({clip:rect,animations:'disabled',timeout:60000});
      fs.writeFileSync(path.join(out,file),bytes);
      const actual=PNG.sync.read(bytes);
      check(`canvas:${name}`,actual.width===960&&actual.height===600&&nonblank(actual),'960×600 非空白畫布');
      const c={name,frame:state.frame,actual:file,sha256:hash(bytes),state};
      report.captures.push(c);
      console.log(`frame ${state.frame}: ${name}`);
      if(expected){
        const row=expected.captures.find(r=>r.name===name);
        const prior=path.join(baseline,file);
        if(!row||!fs.existsSync(prior))throw new Error(`基準缺少 ${name}，不自動產生或略過`);
        const expectedBytes=fs.readFileSync(prior);
        if(hash(expectedBytes)!==row.sha256)throw new Error('基準圖片與 manifest 雜湊不符 '+name);
        const {diff,...metrics}=compare(PNG.sync.read(expectedBytes),actual);
        Object.assign(c,metrics,{expected:`${name}-expected.png`,diff:`${name}-diff.png`});
        fs.writeFileSync(path.join(out,c.expected),expectedBytes);
        fs.writeFileSync(path.join(out,c.diff),PNG.sync.write(diff));
        check(`pixels:${name}`,metrics.changedPixels===0,`${metrics.changedPixels} px，ratio=${metrics.ratio}`);
      }
    };
    const result=await play(page,capture,check);
    const {trace,inputs,...metrics}=result;
    // One complete state per line keeps committed evidence reviewable without
    // dropping any frame or changing the canonical trace hash.
    fs.writeFileSync(path.join(out,'trace.json'),'[\n'+trace.map(row=>JSON.stringify(row)).join(',\n')+'\n]\n');
    json(path.join(out,'inputs.json'),inputs);
    report.bot=metrics;report.traceSha256=hash(JSON.stringify(trace));report.inputSha256=hash(JSON.stringify(inputs));
    if(expected){
      check('capture-set',JSON.stringify(expected.captures.map(c=>c.name))===JSON.stringify(report.captures.map(c=>c.name)),'關鍵幀清單與順序一致');
      check('input-replay',expected.inputSha256===report.inputSha256,'相同逐格鍵盤輸入');
      check('state-replay',expected.traceSha256===report.traceSha256,'每一格玩家、敵人、判定及特效狀態一致');
    }
    check('runtime-errors',report.errors.length===0,'頁面、console、請求與 HTTP 錯誤合計 '+report.errors.length);
    if(options.create&&!report.errors.length&&report.checks.every(c=>c.pass)){
      fs.mkdirSync(path.dirname(baseline),{recursive:true});
      fs.mkdirSync(baseline); // Another run may have created it while this bot played.
      for(const c of report.captures)fs.copyFileSync(path.join(out,c.actual),path.join(baseline,c.actual),fs.constants.COPYFILE_EXCL);
      json(path.join(baseline,'manifest.json'),{...report,status:'baseline',createdAt:new Date().toISOString()});
    }
  }finally{
    if(browser)await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}
main().catch(e=>{report.errors.push(e.stack||String(e));console.error(e.message);}).finally(finish);
