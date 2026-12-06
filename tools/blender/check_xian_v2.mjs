// Execute using ego-browser nodejs with globalThis.xianV2={spaceId,out,baseUrl}.
const fs=await import('node:fs/promises');
const {spaceId,out,baseUrl}=globalThis.xianV2,task=await taskSpace(spaceId),page=task.page('p1');
await page.goto(baseUrl+'/game/styles/blender/index.html?hero=xian');
await page.waitForFunction(()=>window.STYLE_API?.xian&&TESTKIT.ready);
const report=await page.evaluate(async()=>{
 window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();
 const api=STYLE_API.xian,checks={},traces={};
 const reset=()=>{ART.reset({qi:100});setHero('xian');api.preview=null;api.reset();pose(0);};
 const step=n=>{const rows=[];for(let i=0;i<n;i++){ART.step(1/30,1);rows.push({time:P.time,attack:P.atk?.name,hitN:P.atk?.hitN,...api.state()});}return rows;};
 reset();attackDown(0);step(2);attackUp();traces.point=step(21);
 attackDown(0);step(2);attackUp();traces.sweep=step(68);
 checks.point=traces.point.some(s=>s.clip==='point');checks.sweep=traces.sweep.some(s=>s.clip==='sweep');
 checks.singleSword=[...traces.point,...traces.sweep].every(s=>s.swordCount===1)&&!SW.mesh.visible;
 reset();attackDown(0);traces.charge=step(85);attackUp();traces.release=step(75);
 checks.charge=traces.charge.some(s=>s.clip==='charge_enter')&&traces.charge.some(s=>s.clip==='charge_loop');
 checks.release=traces.release.some(s=>s.clip==='charge_exit')&&traces.release.some(s=>s.clip==='point');
 reset();skillDown(0);traces.launch=step(45);skillDown(0);traces.recall=step(75);
 checks.launch=traces.launch.some(s=>s.clip==='point'&&s.out);
 checks.recall=traces.recall.some(s=>s.clip==='recall')&&!SW.out;
 reset();skillDown('ult');traces.rain=step(60);const event=api.events.find(e=>e.type==='rain-start');
 checks.rainPeak=!!event&&event.clipTime>=.53&&event.clipTime<=.565;
 checks.rainHeight=traces.rain.some(s=>s.clip==='rain'&&s.sword[1]>5.3);
 const earlyRain=traces.rain.filter(s=>s.clip==='rain'&&s.time<.53);
 checks.noEarlyRain=earlyRain.length>5&&earlyRain.every(s=>s.rain===0);
 reset();const before={x:P.x,z:P.z};dodgeDown();traces.brush=step(60);
 checks.brush=traces.brush.some(s=>s.clip==='brush');checks.blinkDistance=Math.abs(Math.hypot(P.x-before.x,P.z-before.z)-3.8)<.3;
 reset();const x=P.x;keys.KeyD=true;traces.walk=step(42);keys.KeyD=false;step(10);
 checks.glide=traces.walk.every(s=>s.walkMode==='glide'&&s.clip==='walk_glide'&&s.hover===.04);
 checks.glideTravel=P.x-x>6;
 reset();const qStart={x:P.x,z:P.z};skillDown(1);step(3);
 checks.legacyQ=Math.abs(Math.hypot(P.x-qStart.x,P.z-qStart.z)-4.4)<.01;
 reset();const target=enemies[0];ART.parked=ART.parked.filter(e=>e!==target);
 resetEnemy(target,2,0,false);target.hp=1000;target.freeze=99;target.cd=99;
 attackDown(0);attackUp();step(11);const hpBefore=target.hp;step(8);
 checks.pointDamage=hpBefore===1000&&target.hp<1000;
 reset();for(const p of PJ){p.on=false;p.mesh.visible=false;}
 ART.parked=ART.parked.filter(e=>e!==target);resetEnemy(target,3,0,false);target.hp=1000;target.freeze=99;target.cd=99;
 attackDown(0);step(40);attackUp();step(26);
 checks.hiddenWaveDamage=target.hp<1000&&PJ.some(p=>p.on&&p.kind==='wave')&&PJ.filter(p=>p.on).every(p=>!p.mesh.visible);
 setHero('nin');pose(0);checks.hideOnAssassin=api.state().swordCount===0;setHero('xian');pose(0);checks.showOnXian=api.state().swordCount===1;
 checks.finite=true;
 for(const clip of api.clips){api.preview={clip,phase:0};for(let i=0;i<=30;i++){api.preview.phase=i/30;P.time+=1/30;pose(1/30);HEROES.xian.root.traverse(o=>{if(o.isBone&&!o.matrixWorld.elements.every(Number.isFinite))checks.finite=false;});}}
 api.preview=null;
 return {checks,traces,rainEvent:event,inventory:{triangles:api.triangles,drawCalls:api.drawCalls,bones:api.bones,clips:api.clips,runtimeSprings:api.runtimeSprings},errors:ART.errors};
});
await page.goto(baseUrl+'/game/styles/blender/index.html?hero=xian&xianspeed=0.55');await page.waitForFunction(()=>window.STYLE_API?.xian&&TESTKIT.ready);
report.lowSpeed=await page.evaluate(async()=>{
 window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();ART.reset({});setHero('xian');STYLE_API.xian.reset();pose(0);
 const x=P.x,z=P.z;keys.KeyD=true;ART.step(1/30,30);keys.KeyD=false;const state=STYLE_API.xian.state(),distance=Math.hypot(P.x-x,P.z-z);
 return {state,distance,expectedPhase:(distance/.734)%1,error:Math.abs(state.walkPhase-(distance/.734)%1)};
});
report.checks.lowSpeed=report.lowSpeed.state.walkMode==='distance'&&report.lowSpeed.state.hover===0&&report.lowSpeed.error<1e-6;
report.status=Object.values(report.checks).every(Boolean)&&!report.errors.length?'passed':'failed';
await fs.mkdir(out,{recursive:true});await fs.writeFile(out+'/runtime-checks.json',JSON.stringify(report,null,2));
console.log({status:report.status,checks:report.checks,inventory:report.inventory,rain:report.rainEvent,lowSpeed:report.lowSpeed,errors:report.errors});
