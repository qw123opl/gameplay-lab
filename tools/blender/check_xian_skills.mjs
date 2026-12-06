// ego-browser nodejs: globalThis.xianSkills={spaceId,out,baseUrl}; import this file.
const fs=await import('node:fs/promises');
const {spaceId,out,baseUrl,targetCount=5}=globalThis.xianSkills,page=(await taskSpace(spaceId)).page('p1');
await fs.mkdir(out,{recursive:true});
const reports={};
for(const legacy of [false,true]){
  await page.goto(baseUrl+'/game/styles/blender/index.html?hero=xian&xianfx='+(legacy?'0':'1'));
  await page.waitForFunction(()=>window.STYLE_API?.xian&&TESTKIT.ready);
  reports[legacy?'legacy':'ink']=await page.evaluate(async targetCount=>{
    window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();
    const api=STYLE_API.xian,fx=api.fx,checks={},cases={},screens=[];
    let oldRainLeaked=false,waveVisible=false;
    const targets=[{x:1,z:0,hp:5000},{x:2.8,z:-2,hp:5000},{x:-2,z:-2.5,hp:5000},{x:2.5,z:2.4,hp:5000},{x:-2.7,z:1,hp:5000}].slice(0,targetCount);
    function reset(px=-1.8){
      ART.reset({px,qi:100,enemies:targets});setHero('xian');api.preview=null;api.reset();
      for(const e of enemies){e.cd=999;e.stun=999;}
      P.qi=100;P.invuln=999;pose(0);ART.reseed(719);
    }
    function snap(){return {p:[P.x,P.z,P.hp,P.qi,P.time,P.freeze,...P.cd],attack:P.atk?.name||'',
      sword:[SW.out,SW.mode,SW.x,SW.z],rain:[RAIN.t,RAIN.next,...RAIN.drops.flatMap(d=>[d.on,d.t,d.x,d.z])],
      enemies:enemies.map(e=>[e.x,e.z,e.hp,e.poise,e.dead,e.freeze,e.vx,e.vz]),
      projectiles:PJ.filter(p=>p.on).map(p=>[p.kind,p.x,p.z,p.t,p.hit.size])};}
    function step(n,rows){for(let i=0;i<n;i++){
      ART.step(1/60,1);if(rows)rows.push(snap());
      if(fx.mode==='ink'){
        oldRainLeaked ||= RAIN.drops.some(d=>d.on&&d.m.visible);
        waveVisible ||= PJ.some(p=>p.on&&p.kind==='wave')&&fx.state().quads>0;
      }
    }}
    function capture(name){
      if(fx.mode!=='ink')return;
      // stats() disables renderer autoReset; warm the next RenderPass so Three's
      // per-frame geometry cache has uploaded this pose before either mask image.
      pose(0);ART.S.render();const full=ART.png();renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
      fx.visible=false;const off=ART.png();
      // Q briefly dissolves. Record both its visible pixels and the complete
      // same-pose silhouette, so a vanishing denominator cannot inflate scale.
      const original=api.presence.value;api.presence.value=1;const occludedBody=ART.png();
      H.root.visible=false;const occludedNohero=ART.png();H.root.visible=true;
      const targets=enemies.flatMap(e=>[e.root,e.bars]),visibility=targets.map(o=>o.visible);
      targets.forEach(o=>o.visible=false);const body=ART.png();
      H.root.visible=false;const nohero=ART.png();H.root.visible=true;
      targets.forEach((o,i)=>o.visible=visibility[i]);
      api.presence.value=original;fx.visible=true;
      const restored=ART.png();renderer.shadowMap.autoUpdate=true;
      screens.push({name,full,off,body,nohero,occludedBody,occludedNohero,restored,state:api.state(),stats:ART.info()});
    }
    reset();const qBefore=snap();HEROES.xian.style.skills[1].use();const qAfter=snap();pose(0);capture('q-00');
    checks.qInstant=Math.abs(qAfter.p[0]-qBefore.p[0]-4.4)<1e-6&&qAfter.p[4]===qBefore.p[4];
    checks.qImmediateDamage=qAfter.enemies[0][2]<qBefore.enemies[0][2];
    checks.qNoAddedLock=P.lock===0;
    cases.q=[qBefore,qAfter];for(const [n,label]of [[3,'03'],[5,'08'],[7,'15'],[12,'27'],[30,'57']]){step(n,cases.q);capture('q-'+label);}
    checks.qClip=fx.mode==='legacy'||api.state().clip==='merge';
    reset();skillDown(0);step(55);const remote=[SW.x,SW.z],time=P.time;HEROES.xian.style.skills[1].use();
    cases.remoteQ=[snap()];checks.remoteInstant=Math.hypot(P.x-remote[0],P.z-remote[1])<1e-6&&P.time===time&&!SW.out;
    step(100,cases.remoteQ);
    reset();attackDown(0);attackUp();cases.point=[];step(24,cases.point);capture('point-24');step(3,cases.point);capture('point-27');step(7,cases.point);capture('point-34');step(24,cases.point);
    reset();attackDown(0);attackUp();cases.combo=[];step(44,cases.combo);attackDown(0);attackUp();
    step(27,cases.combo);capture('sweep-27');step(4,cases.combo);capture('sweep-31');step(7,cases.combo);capture('sweep-38');step(65,cases.combo);
    reset();skillDown('ult');cases.rain=[];step(32,cases.rain);capture('rain-32');
    checks.rainWarning=fx.mode==='legacy'||RAIN.t===0&&fx.state().quads>0;
    step(15,cases.rain);capture('rain-47');step(23,cases.rain);capture('rain-70');step(54,cases.rain);capture('rain-124');
    step(1,cases.rain);capture('rain-125');step(1,cases.rain);capture('rain-126');step(1,cases.rain);capture('rain-127');
    step(64,cases.rain);capture('rain-191');step(49,cases.rain);
    const rainEvents=fx.events?.filter(e=>e.type==='contact')||[],dropEvents=fx.events?.filter(e=>e.type==='drop')||[];
    // At fixed 60 Hz, floating point next=.1 crosses on the seventh tick.
    // The unmodified game therefore emits 23 drops, not an invented 26.
    checks.rainContacts=fx.mode==='legacy'||rainEvents.filter(e=>e.kind==='rain').length===23;
    checks.rainFinale=fx.mode==='legacy'||rainEvents.filter(e=>e.kind==='rainEnd').length===1;
    checks.noOverflow=fx.mode==='legacy'||fx.state().overflow===0;
    checks.oldRainHidden=fx.mode==='legacy'||!oldRainLeaked;
    checks.rainDispersed=fx.mode==='legacy'||
      Math.max(...dropEvents.map(e=>e.height))-Math.min(...dropEvents.map(e=>e.height))>1&&
      dropEvents.some(e=>e.dx<0)&&dropEvents.some(e=>e.dx>0)&&
      new Set(dropEvents.map(e=>e.time)).size===dropEvents.length;
    const rainState=fx.state();reset();attackDown(0);step(65);attackUp();cases.wave=[];step(110,cases.wave);
    checks.waveDamage=enemies[0].hp<5000;
    checks.waveVisible=fx.mode==='legacy'||waveVisible;
    reset();skillDown(1);pose(0);setHero('nin');pose(0);
    checks.heroSwitch=fx.mode==='legacy'||!fx.mesh.visible&&fx.state().paths===0;
    setHero('xian');pose(0);checks.cleanReturn=fx.mode==='legacy'||!fx.mesh.visible;
    return {checks,cases,screens,rainEvents,dropEvents,rainState,errors:ART.errors};
  },targetCount);
  for(const shot of reports[legacy?'legacy':'ink'].screens){
    for(const key of ['full','off','body','nohero','occludedBody','occludedNohero','restored']){
      await fs.writeFile(out+'/'+shot.name+'-'+key+'.png',Buffer.from(shot[key].split(',')[1],'base64'));delete shot[key];
    }
  }
}
const comparisons={};
for(const key of Object.keys(reports.ink.cases)){
  const a=reports.ink.cases[key],b=reports.legacy.cases[key];
  comparisons[key]={equal:JSON.stringify(a)===JSON.stringify(b),frames:a.length};
  if(!comparisons[key].equal)comparisons[key].firstDifference=a.findIndex((v,i)=>JSON.stringify(v)!==JSON.stringify(b[i]));
}
const passed=Object.values(comparisons).every(c=>c.equal)&&Object.values(reports).every(r=>Object.values(r.checks).every(Boolean)&&!r.errors.length);
await fs.writeFile(out+'/runtime-report.json',JSON.stringify({status:passed?'passed':'failed',comparisons,...reports},null,2));
console.log({status:passed?'passed':'failed',comparisons,checks:reports.ink.checks,legacyChecks:reports.legacy.checks,rain:reports.ink.rainState,errors:[...reports.ink.errors,...reports.legacy.errors]});
