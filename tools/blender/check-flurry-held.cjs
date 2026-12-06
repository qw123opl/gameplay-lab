// Live file:// input, also used for the ten-cast hardware timing run (--gpu).
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const gpu=process.argv.includes('--gpu');
const out=process.argv.find((arg,i)=>i>=2 && !arg.startsWith('--'));
const bundle=pathToFileURL(path.resolve(__dirname,'../../docs/assassin-art/styles/blender/play-standalone.html'));
async function run(browser,mode){
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.blockedChargeCalls=[];
    for(const [owner,key] of [[window,'fetch'],[XMLHttpRequest.prototype,'open'],[URL,'createObjectURL']])
      owner[key]=()=>{blockedChargeCalls.push(key);throw Error(key+' is blocked');};
    window.createImageBitmap=undefined;
  });
  await page.goto(mode==='0'?bundle.href+'?flurry=0':bundle.href);
  await page.waitForSelector('#cast-ult');
  await page.waitForFunction(()=>scene.getObjectByName('fx:shadow/flurry-impacts'));
  await page.addScriptTag({path:path.resolve(__dirname,'../../game/artcheck/page-lib.js')});
  await page.click('#sndBtn');await page.click('#sndBtn');
  await page.focus('#view');
  assert.equal(await page.locator('#flurryFx').inputValue(),mode==='0'?'0':'1');
  assert.equal(await page.locator('#flurryMarks,#chargeGlow').count(),0);
  const device=await page.evaluate((timing)=>{
    if(window.__manual)throw Error("需要即時試玩頁");
    ART.S=STYLE_API;ART.reseed=()=>{};
    ART.reset({px:-1.2,pz:0,enemies:[{x:.5,z:0,hp:3200,face:Math.PI}]});
    const e=enemies[0];e.stun=90;
    for(const parked of ART.parked){parked.stun=120;parked.cd=120;}
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const board=document.createElement('canvas');board.width=960;board.height=576;
    const pen=board.getContext('2d');
    const glow=scene.getObjectByName('fx:flurry/charge-glow');
    const lit=()=>glow.visible;
    const moon=scene.getObjectByName('fx:shadow/basic-blade');
    const marks=scene.getObjectByName('fx:shadow/flurry-impacts');
    let shot,prior=0;
    const casts=[];window.liveFlurries={casts,board};
    addEventListener('keydown',ev=>{
      if(ev.code!=='KeyJ'||!ev.isTrusted||ev.repeat)return;
      const side=window.checkSide || (timing && casts.length%2?-1:1);
      resetEnemy(e,P.x+side*(window.checkSide?6:1.7),P.z,false);
      Object.assign(e,{hp:3200,maxHp:3200,face:side>0?Math.PI:0,stun:90,cd:99});
      P.aim=side>0?0:Math.PI;
      shot={down:ev.timeStamp,cues:[],moon:false,floor:false,beats:0,intervals:[],chargeIntervals:[],done:false};casts.push(shot);
    });
    addEventListener('keyup',ev=>{
      if(ev.code==='KeyJ' && ev.isTrusted && shot)shot.held=ev.timeStamp-shot.down;
    });
    const samples=[];
    window.chargeAudit={samples};
    const render=composer.render;
    function capture(column,label){
      if(timing||casts.length>2)return;
      const cv=renderer.domElement,x=column*480,y=(casts.length-1)*288;
      const [u,v]=STYLE_API.toScreen(P.x+.45,1,P.z),w=cv.width*.46,h=w*256/480;
      pen.drawImage(cv,Math.max(0,Math.min(cv.width-w,u*cv.width-w/2)),Math.max(0,Math.min(cv.height-h,v*cv.height-h/2)),w,h,x,y,480,256);
      pen.fillStyle='#212429';pen.fillRect(x,y+256,480,32);pen.fillStyle='#fff';pen.font='16px sans-serif';pen.fillText(label,x+12,y+279);
    }
    composer.render=function(...args){
      const result=render.apply(this,args);
      const now=document.timeline.currentTime,a=P.atk;
      if(window.chargeAudit.track){
        samples.push({x:P.x,active:lit(),roll:!!P.dodge,hurt:P.hurtT>.55,holding:P.holding});
      }
      if(shot && !shot.done){
        if(!P.holding && lit())shot.stale=true;
        if(P.holding){
          shot.floor ||=rings.some(q=>q.m.visible && q.m.layers.test(cam.layers) && q.size===1.2 && q.m.position.y===.06);
          if(lit()){
            if(prior && shot.cues.length)shot.chargeIntervals.push(now-prior);
          }
          if(lit() && !shot.cues.includes(P.chargeCue)){
            shot.cues.push(P.chargeCue);capture(0,P.chargeCue===2?'滿蓄・J 按住':'半蓄・J 按住');
          }
        }
        if(a?.name==='flurry'){
          shot.tier=a.tier;shot.beats=Math.max(shot.beats,a.hitN);
          shot.moon ||=moon.visible && !TR.mesh.visible;
          if(marks.visible && !shot.mark){shot.mark=true;capture(1,'放開 J・第 '+a.hitN+' 下命中');}
          if(prior)shot.intervals.push(now-prior);
        }else if(shot.tier){
          shot.done=true;shot.resources=[renderer.info.memory.geometries,renderer.info.memory.textures];
        }
      }
      prior=now;return result;
    };
    return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,size:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
  },gpu);
  if(gpu)assert.ok(device.gpu && !/software|swiftshader|llvmpipe/i.test(device.gpu),JSON.stringify(device));
  await page.waitForTimeout(400);
  const durations=gpu?Array(11).fill(1000):[500,1000];
  for(const ms of durations){
    await page.keyboard.down('KeyJ');await page.waitForTimeout(ms);
    if(gpu)await page.waitForFunction(()=>P.chargeCue===2 && P.holding);
    await page.keyboard.up('KeyJ');
    try{
      await page.waitForFunction(()=>liveFlurries.casts.at(-1)?.done,null,{timeout:8000});
    }catch(error){
      console.error(mode,device,errors,await page.evaluate(()=>({shot:liveFlurries.casts.at(-1),hp:P.hp,focus:document.activeElement.id,move:P.atk?.name,holding:P.holding,manual:window.__manual})));
      throw error;
    }
  }
  const {casts,image}=await page.evaluate(()=>({casts:liveFlurries.casts,image:liveFlurries.board.toDataURL().split(',')[1]}));
  for(const [i,c] of casts.entries()){
    assert.ok(c.held>=durations[i]-10 && (gpu || c.held<durations[i]+150),JSON.stringify(c));
    assert.equal(c.tier,durations[i]===500?1:2,JSON.stringify(c));
    if(mode!=='0')assert.ok(c.cues.includes(c.tier)&&c.moon&&c.mark&&!c.floor&&!c.stale,JSON.stringify(c));
    else {
      assert.equal(c.floor,c.tier===2,'舊版地圈只在滿蓄顯示');
      assert.ok(!c.cues.length && !c.moon && !c.mark,JSON.stringify(c));
    }
    assert.equal(c.beats,6,JSON.stringify({mode,i,c}));
  }
  assert.deepEqual(errors,[]);
  if(gpu){
    const measured=casts.slice(1),ms=measured.flatMap(c=>c.intervals).sort((a,b)=>a-b);
    const holding=measured.flatMap(c=>c.chargeIntervals).sort((a,b)=>a-b);
    for(const cast of measured.slice(1))assert.deepEqual(cast.resources,measured[0].resources);
    console.log(JSON.stringify({mode,...device,casts:measured.length,frames:ms.length,
      fps:1000*ms.length/ms.reduce((a,b)=>a+b,0),median:ms[Math.floor(ms.length*.5)],p95:ms[Math.floor(ms.length*.95)],max:ms.at(-1),
      chargeFrames:holding.length,chargeP95:holding[Math.floor(holding.length*.95)],chargeMax:holding.at(-1),
      over25:ms.filter(x=>x>25).length,resources:measured.map(c=>c.resources)}));
  }else{
    if(out && mode==='1')fs.writeFileSync(out,Buffer.from(image,'base64'));
    console.log(mode,casts.map(c=>({ms:Math.round(c.held),cues:c.cues,beats:c.beats,floor:c.floor})));
  }
  if(!gpu && mode==='1'){
    await page.click('#advanced summary');
    await page.selectOption('#flurryFx','0');
    await page.keyboard.down('KeyJ');await page.waitForTimeout(1000);await page.keyboard.up('KeyJ');
    await page.waitForFunction(()=>liveFlurries.casts.length===3 && liveFlurries.casts[2].done);
    assert.ok(await page.evaluate(()=>{const c=liveFlurries.casts[2];return c.floor && !c.mark && c.beats===6;}));
    await page.selectOption('#flurryFx','1');
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await page.evaluate(()=>scene.getObjectByName('fx:shadow/flurry-impacts').visible),false);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'view');
    await page.evaluate(()=>{
      ART.cv=document.createElement('canvas');ART.cv.width=960;ART.cv.height=600;
      ART.cx=ART.cv.getContext('2d',{willReadFrequently:true});
    });
    await page.evaluate(require('./flurry-blade-probe.cjs'));
    await page.evaluate(()=>{window.checkSide=-1;});
    await page.keyboard.down('KeyJ');
    await page.waitForFunction(()=>P.chargeCue===2);
    const samples=[];
    // Turn through both side profiles while holding. A perfectly level profile
    // can leave both blades exposed for an entire pose at this camera angle.
    for(const yaw of [0,.24,-.24,Math.PI,Math.PI+.24,Math.PI-.24,-.48,.48]){
      await page.evaluate(a=>P.aim=a,yaw);
      await page.waitForTimeout(50);
      for(let i=0;i<2;i++){
        samples.push(await page.evaluate(()=>({...sampleBladePulse(),yaw:P.aim})));
        await page.waitForTimeout(17);
      }
    }
    await page.keyboard.up('KeyJ');
    await page.evaluate(()=>{window.checkSide=0;});
    assert.ok(samples.some(s=>s.hidden>0 && s.changed>0),'側身需要有被遮住的鋼刃與可見的刃光 '+JSON.stringify(samples));
    assert.ok(samples.every(s=>s.leak===0),'遮住的刀仍有著色 '+JSON.stringify(samples.filter(s=>s.leak)));
    console.log('側身',samples.reduce((n,s)=>n+s.hidden,0),'個遮擋像素，穿透 0');
    await page.waitForFunction(()=>liveFlurries.casts.at(-1)?.done);
    for(const interrupt of ['roll','hurt']){
      await page.evaluate(()=>{ART.reset({px:-1.2,pz:0,enemies:[{x:.5,z:0,hp:3200,face:Math.PI}]});});
      await page.keyboard.down('KeyJ');
      await page.waitForFunction(()=>P.holding && scene.getObjectByName('fx:flurry/charge-glow').visible);
      await page.evaluate(()=>{chargeAudit.samples.length=0;chargeAudit.track=true;});
      await page.keyboard.down('KeyD');
      await page.waitForFunction(()=>{const s=chargeAudit.samples;return s.length>1 && s.at(-1).x-s[0].x>.27;});
      await page.keyboard.up('KeyD');
      if(interrupt==='roll')await page.keyboard.press('KeyK');
      else await page.evaluate(()=>contact(enemies[0]));
      await page.waitForFunction(k=>chargeAudit.samples.some(f=>f[k]),interrupt);
      await page.waitForTimeout(650);await page.keyboard.up('KeyJ');
      await page.waitForFunction(()=>chargeAudit.samples.at(-1)?.holding===false);
      const samples=await page.evaluate(()=>{chargeAudit.track=false;return chargeAudit.samples;});
      const at=samples.findIndex(f=>f[interrupt]),before=samples.slice(0,at).filter(f=>f.active);
      assert.ok(before.length>1 && Math.abs(before.at(-1).x-before[0].x)>.15);
      assert.ok(samples.slice(at).every(f=>!f.active),interrupt+' 之後仍有刃光');
      console.log(interrupt,{travel:before.at(-1).x-before[0].x,offFrames:samples.length-at});
      await page.waitForTimeout(1000);
    }
  }
  assert.deepEqual(await page.evaluate(()=>window.blockedChargeCalls),[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({channel:gpu?'chrome':'chromium',args:gpu?['--use-angle=metal','--disable-software-rasterizer']:[]});
  try{for(const mode of ['1','0'])await run(browser,mode);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
