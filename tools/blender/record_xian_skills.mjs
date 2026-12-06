// Real keyboard inputs and the running game loop. ART only resets training targets.
// globalThis.xianSkills={spaceId,out,baseUrl,kind:'q'|'rain'|'point'|'sweep'}
const fs=await import('node:fs/promises');
const {spaceId,out,baseUrl,kind}=globalThis.xianSkills,page=(await taskSpace(spaceId)).page('p1');
await fs.mkdir(out,{recursive:true});
await page.goto(baseUrl+'/game/styles/blender/index.html?hero=xian');
await page.waitForFunction(()=>window.STYLE_API?.xian&&TESTKIT.ready);
await page.evaluate(async()=>{
  window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();
  window.XTRAIN=(aim=0)=>{
    const around=[[2.7,0],[4,-2],[-1,-3],[3.7,2.6],[-1.3,1.8]],c=Math.cos(aim),s=Math.sin(aim);
    ART.reset({px:-1.8,aim,qi:100,enemies:around.map(([x,z])=>({x:-1.8+c*x-s*z,z:s*x+c*z,hp:5000}))});
    setHero('xian');STYLE_API.xian.reset();P.aim=aim;P.qi=100;P.invuln=999;
    for(const e of enemies){e.cd=999;e.stun=999;}pose(0);composer.render();
  };
  XTRAIN();
  const cv=document.createElement('canvas');cv.width=960;cv.height=600;
  const ctx=cv.getContext('2d'),stream=cv.captureStream(60),chunks=[];
  const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:6000000});
  window.XCAP={cv,ctx,rec,chunks,stream,chapter:'XIAN / actual keyboard / 960 x 600 / 60 fps',rounds:[],inputs:[],traces:[],start:performance.now(),running:true};
  for(const type of ['keydown','keyup'])window.addEventListener(type,e=>XCAP.inputs.push({type,key:e.code,wall:(performance.now()-XCAP.start)/1000,time:P.time}));
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
  rec.onstop=async()=>{const blob=new Blob(chunks,{type:'video/webm'});XCAP.data=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(blob);});stream.getTracks().forEach(t=>t.stop());};
  function capture(now){
    if(!XCAP.running)return;
    ctx.drawImage(renderer.domElement,0,0,960,600);ctx.fillStyle='rgba(17,36,35,.82)';ctx.fillRect(0,0,960,28);
    ctx.font='14px sans-serif';ctx.fillStyle='#dcebdd';ctx.fillText(XCAP.chapter,14,19);
    XCAP.traces.push({wall:(now-XCAP.start)/1000,time:P.time,x:P.x,z:P.z,hp:enemies.map(e=>e.hp),...STYLE_API.xian.state()});requestAnimationFrame(capture);
  }
  rec.start(500);window.__manual=false;requestAnimationFrame(capture);
});
async function wait(s){const target=await page.evaluate(s=>P.time+s,s);await page.waitForFunction(t=>P.time>=t,target,{timeout:30000});}
for(let i=0;i<3;i++){
  const aim=kind==='rain'?(i===1?-.6:0):[0,-Math.PI/3,Math.PI/4][i];
  await page.evaluate(({aim,kind,i})=>{XTRAIN(aim);XCAP.chapter=`${kind.toUpperCase()} / take ${i+1} / real keyboard / 60 fps / stone targets`;},{aim,kind,i});
  await wait(.4);
  if(kind==='q'){
    if(i===2){await page.keyboard.press('e');await wait(1.05);}
    await page.keyboard.press('q');await wait(2.0);
  }else if(kind==='rain'){
    await page.keyboard.press('r');await wait(4.0);
  }else if(kind==='point'){
    await page.keyboard.press('j');await wait(1.8);
  }else{
    await page.keyboard.press('j');await wait(.72);await page.keyboard.press('j');await wait(1.7);
  }
  await page.evaluate(()=>XCAP.rounds.push({wall:(performance.now()-XCAP.start)/1000,events:[...STYLE_API.xian.events],fxEvents:[...STYLE_API.xian.fx.events]}));
}
await page.evaluate(()=>{XCAP.running=false;XCAP.rec.stop();window.__manual=true;});
await page.waitForFunction(()=>!!XCAP.data);
const data=await page.evaluate(()=>({video:XCAP.data,fps:60,rounds:XCAP.rounds,inputs:XCAP.inputs,traces:XCAP.traces,errors:ART.errors}));
await fs.writeFile(out+'/'+kind+'-actual-960.webm',Buffer.from(data.video,'base64'));delete data.video;
await fs.writeFile(out+'/'+kind+'-recording.json',JSON.stringify(data,null,2));
console.log({kind,rounds:data.rounds.length,inputs:data.inputs.length,frames:data.traces.length,errors:data.errors});
