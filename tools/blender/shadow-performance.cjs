// Native RAF sampling, separately from screenshots and fixed-step regression.
// node tools/blender/shadow-performance.cjs <origin> <new JSON path>
const fs=require('node:fs'),{chromium}=require('./verify/node_modules/playwright');
const origin=process.argv[2],output=process.argv[3];
if(fs.existsSync(output))throw Error('Refusing to overwrite performance evidence');
(async()=>{
  const browser=await chromium.launch({channel:'chromium',args:['--use-angle=metal','--enable-gpu']});
  const report={sample:'stationary target, 10 repeated E presses per run, 60 warmup + 540 measured RAF intervals',runs:[],errors:[]};
  try {
    for(let round=1;round<=2;round++)for(const mode of round===1?['default','tjs']:['tjs','default']) {
      const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});
      page.on('pageerror',e=>report.errors.push(e.message));
      await page.addInitScript(()=>{let s=12345;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);});
      await page.goto(origin+'/game/styles/blender/index.html?nocd=shadow'+(mode==='tjs'?'&shadowfx=tjs':''));
      await page.waitForFunction(()=>window.TESTKIT?.ready);await page.focus('#view');
      await page.evaluate(()=>{
        soundOn=false;setHero('nin');setPreset('fast');heroChanged();Object.assign(P,{x:-7.5,z:0,hp:100});
        enemies.forEach((e,i)=>{resetEnemy(e,i?60+i*3:-4,0,false);Object.assign(e,{hp:1e6,maxHp:1e6,cd:999,stun:999,face:Math.PI});});
      });
      // Upload and compile both the travel and impact layers before sampling.
      await page.keyboard.press('KeyE');await page.waitForTimeout(1200);
      await page.evaluate(()=>{
        window.__sample={dt:[],last:0,resources:[],draws:[],hits:0,idle:{...renderer.info.memory}};
        const after=HEROES.nin.style.afterHit;HEROES.nin.style.afterHit=function(){window.__sample.hits++;return after.apply(this,arguments);};
        renderer.info.autoReset=false;
        const render=composer.render;composer.render=function(){renderer.info.reset();render.apply(this,arguments);
          const p=window.__sample;p.resources.push({...renderer.info.memory});p.draws.push({...renderer.info.render});};
        const sample=t=>{const p=window.__sample;if(p.last)p.dt.push(t-p.last);p.last=t;if(p.dt.length<600)requestAnimationFrame(sample);};requestAnimationFrame(sample);
      });
      for(let i=0;i<10;i++){
        await page.waitForFunction(()=>!P.atk&&!P.chain&&P.lock<=0&&P.freeze<=0);
        await page.keyboard.press('KeyE');await page.waitForFunction(n=>window.__sample.hits>=n,i+1);await page.waitForTimeout(500);
      }
      await page.waitForFunction(()=>window.__sample.dt.length>=600,null,{timeout:120000});
      const value=await page.evaluate(()=>{
        const p=window.__sample,dt=p.dt.slice(60,600),s=[...dt].sort((a,b)=>a-b),gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
        return {manual:window.__manual===true,intervalsMs:dt,fps:1000/(dt.reduce((a,b)=>a+b,0)/dt.length),p50Ms:s[270],p95Ms:s[513],hits:p.hits,idle:p.idle,
          peak:{geometries:Math.max(...p.resources.map(r=>r.geometries)),textures:Math.max(...p.resources.map(r=>r.textures)),calls:Math.max(...p.draws.map(r=>r.calls)),triangles:Math.max(...p.draws.map(r=>r.triangles))},
          canvas:[renderer.domElement.width,renderer.domElement.height],gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
      });
      report.runs.push({mode,round,...value});console.log(mode,round,value.fps,value.gpu);await page.close();
    }
    report.environment={browser:browser.version(),platform:process.platform,arch:process.arch};
    report.passed=report.errors.length===0&&report.runs.every(r=>!r.manual&&r.hits===10);
  }finally{await browser.close();fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');}
  if(!report.passed)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
