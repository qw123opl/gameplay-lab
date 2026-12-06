// Real keyboard input into the running game; ART only prepares an empty training arena.
const fs=await import('node:fs/promises');
const {spaceId,out,baseUrl}=globalThis.xianV2,page=(await taskSpace(spaceId)).page('p1');
await page.goto(baseUrl+'/game/styles/blender/index.html?hero=xian');
await page.waitForFunction(()=>window.STYLE_API?.xian&&TESTKIT.ready);
await page.evaluate(async()=>{
 window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();ART.reset({qi:100});setHero('xian');STYLE_API.xian.reset();
 for(const e of enemies){e.dead=1;e.respawn=999;e.cd=999;}
 P.qi=100;P.invuln=999;pose(0);composer.render();
 const cv=document.createElement('canvas');cv.width=960;cv.height=600;
 const ctx=cv.getContext('2d'),stream=cv.captureStream(30),chunks=[];
 const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:5000000});
 window.XCAP={cv,ctx,rec,chunks,stream,chapter:'01 IDLE / approved R5',chapters:[],traces:[],shots:{},start:performance.now(),running:true};
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
 rec.onstop=async()=>{const blob=new Blob(chunks,{type:'video/webm'});XCAP.data=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(blob);});stream.getTracks().forEach(t=>t.stop());};
 function capture(now){if(!XCAP.running)return;ctx.drawImage(renderer.domElement,0,0,960,600);ctx.fillStyle='rgba(0,0,0,.7)';ctx.fillRect(0,0,960,30);ctx.font='16px sans-serif';ctx.fillStyle='white';ctx.fillText(XCAP.chapter,16,21);XCAP.traces.push({wall:(now-XCAP.start)/1000,time:P.time,x:P.x,z:P.z,...STYLE_API.xian.state()});requestAnimationFrame(capture);}
 rec.start(500);window.__manual=false;requestAnimationFrame(capture);
});
async function wait(seconds){const target=await page.evaluate(s=>P.time+s,seconds);await page.waitForFunction(t=>P.time>=t,target,{timeout:60000});}
async function chapter(label){await page.evaluate(label=>{XCAP.chapter=label;XCAP.chapters.push({label,wall:(performance.now()-XCAP.start)/1000,time:P.time});},label);}
async function shot(name){const b64=await page.evaluate(()=>XCAP.cv.toDataURL('image/png').split(',')[1]);await fs.writeFile(out+'/'+name+'.png',Buffer.from(b64,'base64'));}
await wait(4);await shot('idle-game');
await chapter('02 WALK / wind glide 6.6 / calm 1.4s cycle');
for(const key of ['d','s','a','w']){await page.keyboard.down(key);await wait(1.4);await page.keyboard.up(key);}
await shot('walk-game');await wait(.7);
await chapter('03 J COMBO / point > sweep');
await page.keyboard.press('j');await wait(.72);await page.keyboard.press('j');await wait(.48);await shot('sweep-game');await wait(2);
await chapter('04 HOLD J / charge enter-loop-exit > point');
await page.keyboard.down('j');await wait(2.4);await shot('charge-game');await page.keyboard.up('j');await wait(.74);await shot('point-game');await wait(2);
await chapter('05 E / launch > controlled sword > recall');
await page.keyboard.press('e');await wait(1.3);await shot('sword-out-game');await page.keyboard.press('e');await wait(.45);await shot('recall-game');await wait(2.1);
await chapter('06 R / rain begins at overhead sword peak');
await page.keyboard.press('r');await wait(.65);await shot('rain-game');await wait(3);
await chapter('07 K / brush with original 3.8-unit blink');
await page.keyboard.press('k');await wait(.27);await shot('brush-game');await wait(2.5);
await page.evaluate(()=>{XCAP.running=false;XCAP.rec.stop();window.__manual=true;});
await page.waitForFunction(()=>!!XCAP.data);
const data=await page.evaluate(()=>({video:XCAP.data,chapters:XCAP.chapters,traces:XCAP.traces,events:STYLE_API.xian.events,errors:ART.errors}));
await fs.writeFile(out+'/gameplay-actual-960.webm',Buffer.from(data.video,'base64'));delete data.video;
await fs.writeFile(out+'/recording-trace.json',JSON.stringify(data,null,2));
console.log({chapters:data.chapters,events:data.events,frames:data.traces.length,errors:data.errors});
