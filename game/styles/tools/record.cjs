// Record the game viewport (including HUD), from real key events at a fixed 60 Hz.
// Run from the repository root with Playwright, Chromium and ffmpeg available.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const {chromium}=require('playwright');
const id=process.argv[2];
if(!['bronze','ink','theatre','blender','original'].includes(id))throw Error('Choose a style or original.');
const root=path.resolve('.'),dir=id==='original'?process.argv[3]:path.resolve('docs/assassin-art/styles',id);
if(!dir)throw Error('Supply a temporary output path for the original.');
fs.mkdirSync(dir,{recursive:true});
const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',file.endsWith('.html')?'text/html':'application/javascript');fs.createReadStream(file).pipe(res);
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let browser,encoder;
  try{
    browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
    const page=await browser.newPage({viewport:{width:1100,height:850}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    if(id==='original'){
      await page.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({path:path.join(root,'game/styles/vendor',path.basename(r.request().url()))}));
      await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:''}));
    }
    await page.addInitScript(()=>{window.__manual=true});
    const entry=id==='original'?'game/index.html':'game/styles/'+id+'/index.html';
    await page.goto('http://127.0.0.1:'+server.address().port+'/'+entry+'?hero=nin&low=0');
    if(id==='blender')await page.waitForFunction(()=>window.STYLE_API?.anim);
    await page.addScriptTag({path:path.resolve('game/artcheck/page-lib.js')});
    await page.evaluate(()=>{ART.init();ART.reset({aim:.52});});
    // Same lens for all four portraits. This enlargement is only for the costume study.
    const portrait=await page.evaluate(()=>{
      const zoom=cam.zoom,p=cam.position.clone(),q=cam.quaternion.clone();
      cam.zoom*=3.4;cam.position.copy(CAMOFF).add(new T.Vector3(0,1.06,0));cam.lookAt(0,1.06,0);cam.updateProjectionMatrix();
      const png=ART.png();cam.position.copy(p);cam.quaternion.copy(q);cam.zoom=zoom;cam.updateProjectionMatrix();return png;
    });
    if(!fs.existsSync(path.join(dir,'portrait.png')))fs.writeFileSync(path.join(dir,'portrait.png'),Buffer.from(portrait.split(',')[1],'base64'));
    for(const [name,command] of [['light-hit','strike'],['shadow-step','blink']]){
      const result=await page.evaluate(cmd=>{
        const blink=cmd==='blink',position=blink?3.6:1.46;
        ART.reset({aim:0,enemies:[{x:position,z:0,face:Math.PI,cd:99}]});
        const hp=enemies[0].hp;
        if(blink)skillDown(0);else{attackDown(0);attackUp()}
        for(let i=0;i<24;i++){
          ART.step(1/60,1);
          if(blink?P.atk?.name==='backstab'&&Math.abs(P.x)>1.5:enemies[0].hp<hp){
            const frame=i+1,png=ART.png();return {frame,png};
          }
        }
        throw Error('Requested combat moment did not occur');
      },command);
      fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(result.png.split(',')[1],'base64'));
      console.log(id+' '+name+' at frame '+result.frame);
    }
    if(id==='original'||process.argv.includes('--stills'))return;
    await page.evaluate(()=>{ART.reset({px:-1.2,aim:0,enemies:[{x:.55,z:0,face:0,cd:1},{x:3.4,z:2.2,cd:2},{x:-3.7,z:-2.1,cd:2},{x:1,z:-4,cd:3},{x:-5,z:3,elite:1,cd:2}]});hud();showTouch(false)});
    const keys=new Map([[0,['KeyD',1]],[4,['KeyD',0]],[6,['KeyJ',1]],[10,['KeyJ',0]],[24,['KeyJ',1]],[29,['KeyJ',0]],
      [45,['KeyJ',1]],[49,['KeyJ',0]],[64,['KeyJ',1]],[69,['KeyJ',0]],[94,['KeyE',1]],[96,['KeyE',0]],
      [146,['KeyS',1]],[160,['KeyK',1]],[162,['KeyK',0]],[170,['KeyJ',1]],[175,['KeyJ',0]],[180,['KeyS',0]],
      [201,['KeyQ',1]],[204,['KeyQ',0]],[220,['KeyA',1]],[238,['KeyA',0]],[240,['KeyJ',1]],[300,['KeyJ',0]],
      [340,['KeyW',1]],[365,['KeyW',0]],[370,['KeyE',1]],[373,['KeyE',0]]]);
    encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-n','-f','image2pipe','-vcodec','mjpeg','-framerate','20','-i','pipe:0',
      '-vf','scale=768:480','-c:v','libx264','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart',path.join(dir,'play.mp4')],{stdio:['pipe','ignore','inherit']});
    const ended=once(encoder,'close');
    for(let f=0;f<420;f++){
      const k=keys.get(f);if(k)await page.keyboard[k[1]?'down':'up'](k[0]);
      await page.evaluate(draw=>{ART.step(1/60,1);if(draw)ART.S.render()},f%3===0);
      if(f%3===0){
        const frame=await page.screenshot({type:'jpeg',quality:86,clip:{x:0,y:0,width:960,height:600}});
        if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain');
      }
    }
    encoder.stdin.end();const [code]=await ended;if(code)throw Error('ffmpeg exited '+code);
    if(errors.length)throw Error(errors.join('\n'));console.log(id+': 420 simulation frames → 140 video frames, 7 seconds');
  }finally{if(encoder&&!encoder.stdin.writableEnded)encoder.kill();if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
