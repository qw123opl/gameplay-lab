// Reproducible FX01 A/B, default-vs-main RGBA and unchanged FX03/04/05/ultimate.
// node tools/blender/shadow-study.cjs <fresh output> <git archive baseline dir>
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {chromium}=require('./verify/node_modules/playwright'),{PNG}=require('./verify/node_modules/pngjs');
const play=require('./verify/bot.cjs');
const root=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]),baseline=path.resolve(process.argv[3]);
const extend=process.argv.includes('--extend-ultimate');
if(!extend)fs.mkdirSync(out,{recursive:false});
const frames=fs.mkdtempSync(path.join(os.tmpdir(),'shadow-frames-'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const report={base:'8527772e4c3eb56db01fa869b7636dae45f1c0a8',sources:{},checks:[],errors:[],scenarios:{},performance:{},framesPath:frames};
if(extend){
  const prior=path.join(out,'report.json');
  fs.copyFileSync(prior,path.join(out,'initial-report.json'),fs.constants.COPYFILE_EXCL);
  Object.assign(report,JSON.parse(fs.readFileSync(prior)));
  report.initialSources={...report.sources};
  report.checks=report.checks.filter(c=>!c.id.startsWith('ultimate-')&&!c.id.startsWith('live-'));
  // Keep the failed exploratory run intact; isolated FPS is reported separately.
  report.initialErrors=report.errors;report.errors=[];report.exploratoryPerformance=report.performance;report.performance={};
  report.extension={reason:'The 90-frame comparison ended during the existing ultimate; extend the unchanged-ultimate check to 240 frames.',framesPath:frames};
}
for(const file of ['game/styles/blender/shadow-tjs.js','game/styles/blender/fx.js','game/styles/blender/index.html','game/styles/blender/ui.js','tools/blender/shadow-study.cjs'])report.sources[file]=hash(fs.readFileSync(path.join(root,file)));
const check=(id,pass,detail)=>{report.checks.push({id,pass:!!pass,detail});if(!pass)console.error('FAIL',id,detail);};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://local'),isBase=url.pathname.startsWith('/baseline/');
  const dir=isBase?baseline:root,p=path.resolve(dir,'.'+(isBase?url.pathname.slice(9):url.pathname));
  if(!p.startsWith(dir+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(url.pathname==='/favicon.ico'?204:404);return res.end();}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'})[path.extname(p)]||'application/octet-stream');
  fs.createReadStream(p).pipe(res);
});
const variants=['baseline','default','tjs'],selected=[0,1,2,3,5,8,12,18,24,36,60,90];
let browser,origin;
async function open(variant,query='') {
  const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});
  page.on('pageerror',e=>report.errors.push(variant+': '+e.message));
  page.on('console',m=>{if(m.type()==='error')report.errors.push(variant+': '+m.text());});
  await page.goto(origin+(variant==='baseline'?'/baseline':'')+'/game/styles/blender/index.html?verify=1&seed=12345'+(variant==='tjs'?'&shadowfx=tjs':'')+query);
  await page.waitForFunction(()=>window.TESTKIT?.ready);
  await page.evaluate(()=>TESTKIT.prepare());await page.focus('#view');
  return page;
}
async function capture(page,advance=1) {
  return page.evaluate(n=>{
    renderer.info.autoReset=false;renderer.info.reset();
    if(n)TESTKIT.step(n);else STYLE_API.render();
    const png=renderer.domElement.toDataURL('image/png');
    const info={memory:{...renderer.info.memory},render:{...renderer.info.render},programs:renderer.info.programs.length,tjs:window.SHADOW_TJS?.stats()};
    renderer.info.autoReset=true;
    return {png,state:TESTKIT.snapshot(),info};
  },advance);
}
function pngBytes(row){return Buffer.from(row.png.split(',')[1],'base64');}
async function sequence(variant,scenario) {
  const page=await open(variant),dir=path.join(frames,scenario+'-'+variant);fs.mkdirSync(dir);
  if(scenario==='kill')await page.evaluate(()=>{enemies[0].hp=30;});
  if(scenario==='miss')await page.evaluate(()=>{enemies[0].x=50;enemies[0].root.position.x=50;});
  if(scenario==='ultimate')await page.evaluate(()=>{P.qi=100;});
  const rows=[],key=scenario==='ultimate'?'KeyR':'KeyE';
  const length=scenario==='ultimate'?240:90;
  for(let f=0;f<=length;f++) {
    if(f===1)await page.keyboard.down(key);
    const row=await capture(page,f?1:0),bytes=pngBytes(row),decoded=PNG.sync.read(bytes);
    if(f===1)await page.keyboard.up(key);
    rows.push({frame:f,state:row.state,info:row.info,rgba:hash(decoded.data)});
    fs.writeFileSync(path.join(dir,String(f).padStart(3,'0')+'.png'),bytes);
    if(variant!=='baseline'&&selected.includes(f)&&scenario!=='ultimate')fs.writeFileSync(path.join(out,`${scenario}-${variant}-${String(f).padStart(3,'0')}.png`),bytes);
  }
  check(`${scenario}-${variant}-finished`,!rows.at(-1).state.player.attack,length+' frames after keyboard trigger');
  if(scenario==='kill')check(`${scenario}-${variant}-killed`,rows.some(r=>r.state.enemies[0].dead),'actual enemy kill');
  if(scenario==='hit')check(`${scenario}-${variant}-damage`,rows.at(-1).state.enemies[0].hp<3200,'actual hit, no kill');
  if(variant==='tjs')check(`${scenario}-cleanup`,rows.at(-1).info.tjs.activeDraws===0,'no optional mesh remains at 1.5 s');
  await page.close();return rows;
}
function sideBySide(scenario) {
  execFileSync('ffmpeg',['-v','error','-framerate','60','-i',path.join(frames,scenario+'-default','%03d.png'),'-framerate','60','-i',path.join(frames,scenario+'-tjs','%03d.png'),'-filter_complex','hstack=inputs=2','-c:v','libx264','-crf','20','-pix_fmt','yuv420p',path.join(out,scenario+'-side-by-side.mp4')]);
  for(const f of selected){
    const a=PNG.sync.read(fs.readFileSync(path.join(frames,scenario+'-default',String(f).padStart(3,'0')+'.png'))),b=PNG.sync.read(fs.readFileSync(path.join(frames,scenario+'-tjs',String(f).padStart(3,'0')+'.png'))),p=new PNG({width:1920,height:600});
    PNG.bitblt(a,p,0,0,960,600,0,0);PNG.bitblt(b,p,0,0,960,600,960,0);
    fs.writeFileSync(path.join(out,`${scenario}-pair-${String(f).padStart(3,'0')}.png`),PNG.sync.write(p));
  }
}
async function liveVideo() {
  const clips=[];
  for(const variant of ['default','tjs']) {
    const context=await browser.newContext({viewport:{width:960,height:600},recordVideo:{dir:frames,size:{width:960,height:600}}});
    const page=await context.newPage();page.on('pageerror',e=>report.errors.push('live: '+e.message));
    await page.goto(origin+'/game/styles/blender/index.html?nocd=shadow'+(variant==='tjs'?'&shadowfx=tjs':''));
    await page.waitForFunction(()=>window.TESTKIT?.ready);
    await page.evaluate(()=>{
      soundOn=false;
      const style=document.createElement('style');style.textContent='#view{position:fixed!important;left:0;top:0;width:960px!important;height:600px!important;z-index:99}#view>:not(canvas){visibility:hidden!important}';document.head.appendChild(style);resize();dispatchEvent(new Event('resize'));
      setHero('nin');setPreset('fast');heroChanged();Object.assign(P,{x:-7.5,z:0,hp:100});
      enemies.forEach((e,i)=>{resetEnemy(e,i?60+i*3:-4,0,false);Object.assign(e,{hp:3200,maxHp:3200,cd:999,stun:999,face:Math.PI});});
      window.__liveHits=0;const after=HEROES.nin.style.afterHit;HEROES.nin.style.afterHit=function(){window.__liveHits++;return after.apply(this,arguments);};
    });
    await page.focus('#view');await page.waitForTimeout(300);
    for(let i=0;i<3;i++){
      await page.waitForFunction(()=>!P.atk&&!P.chain&&P.lock<=0&&P.freeze<=0);
      await page.keyboard.press('KeyE');
      await page.waitForFunction(n=>window.__liveHits>=n,i+1,{timeout:30000});
      await page.waitForFunction(()=>!P.atk);await page.waitForTimeout(250);
    }
    const state=await page.evaluate(()=>({manual:window.__manual,hits:window.__liveHits,fx:window.SHADOW_TJS?.stats()}));
    check('live-'+variant,state.manual!==true&&state.hits>=3,JSON.stringify(state));
    await page.waitForTimeout(500);const clip=await page.video().path();await context.close();clips.push(clip);
  }
  execFileSync('ffmpeg',['-v','error','-i',clips[0],'-i',clips[1],'-filter_complex','[0:v]setpts=PTS-STARTPTS[a];[1:v]setpts=PTS-STARTPTS[b];[a][b]hstack=inputs=2:shortest=1','-c:v','libx264','-crf','20','-pix_fmt','yuv420p',path.join(out,'live-side-by-side.mp4')]);
  report.live={clips,description:'Unpaused native RAF recordings. Independent wall clocks; compare fixed-step videos for exact contact alignment.'};
}
async function unchanged(variant) {
  // bot.prepare() is single-shot; reload to let the established bot own setup.
  const page=await open(variant);await page.reload();await page.waitForFunction(()=>window.TESTKIT?.ready);
  const captures=[];const result=await play(page,async(name)=>{
    const row=await capture(page,0);captures.push({name,rgba:hash(PNG.sync.read(pngBytes(row)).data)});
  },(id,pass,detail)=>check(variant+'-'+id,pass,detail));
  await page.close();return {captures,trace:hash(JSON.stringify(result.trace)),inputs:hash(JSON.stringify(result.inputs))};
}

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  report.environment={platform:process.platform,arch:process.arch,browser:browser.version(),playwright:require('./verify/node_modules/playwright/package.json').version,canvas:[960,600],backend:'SwiftShader'};
  for(const scenario of extend?['ultimate']:['kill','hit','miss','ultimate']) {
    const results={};for(const v of variants){console.log(scenario,v);results[v]=await sequence(v,scenario);}
    check(scenario+'-default-main-pixels',results.default.every((r,i)=>r.rgba===results.baseline[i].rgba),results.default.length+' complete RGBA frames, threshold 0 pixels');
    check(scenario+'-gameplay-identical',results.tjs.every((r,i)=>JSON.stringify(r.state)===JSON.stringify(results.default[i].state)),results.default.length+' state snapshots');
    if(scenario==='ultimate')check('ultimate-tjs-pixels',results.tjs.every((r,i)=>r.rgba===results.default[i].rgba),results.default.length+' complete RGBA frames');
    report.scenarios[scenario]=results;
    if(scenario!=='ultimate')sideBySide(scenario);
  }
  if(extend){
    await browser.close();browser=await chromium.launch({channel:'chromium',args:['--use-angle=metal','--enable-gpu']});
    const old=path.join(out,'live-side-by-side.mp4');
    if(fs.existsSync(old))fs.renameSync(old,path.join(out,'initial-live-side-by-side.mp4'));
    console.log('live recordings (native, wait for each actual hit)');await liveVideo();return;
  }
  const normal={};for(const v of variants){console.log('unchanged',v);normal[v]=await unchanged(v);}
  check('FX03-FX04-FX05-default-main',JSON.stringify(normal.default)===JSON.stringify(normal.baseline),'all bot keyframes and full state/input hashes');
  check('FX03-FX04-FX05-tjs-default',JSON.stringify(normal.tjs)===JSON.stringify(normal.default),'all bot keyframes and full state/input hashes');report.unchanged=normal;
  await browser.close();browser=await chromium.launch({channel:'chromium',args:['--use-angle=metal','--enable-gpu']});
  console.log('live recordings');await liveVideo();
  // Run shadow-performance.cjs separately, with all capture browsers closed.
})().catch(e=>{report.errors.push(e.stack);console.error(e);}).finally(async()=>{
  if(browser)await browser.close();server.close();
  report.passed=report.errors.length===0&&report.checks.every(c=>c.pass);
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(report.passed?'PASS':'FAIL',out);if(!report.passed)process.exitCode=1;
});
