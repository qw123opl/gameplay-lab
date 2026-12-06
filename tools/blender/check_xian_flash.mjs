// Same actual hit path, one frame at a time, including hit-stop and repeated hits.
// globalThis.xianSkills={spaceId,out,baseUrl}; import with ego-browser nodejs.
const fs=await import('node:fs/promises');
const {spaceId,out,baseUrl}=globalThis.xianSkills,page=(await taskSpace(spaceId)).page('p1');
await fs.mkdir(out,{recursive:true});
await page.goto(baseUrl+'/game/styles/blender/index.html?hero=xian');
await page.waitForFunction(()=>window.STYLE_API?.xian&&TESTKIT.ready);
const report=await page.evaluate(async()=>{
  window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();
  const api=STYLE_API.xian,rows=[],screens=[];
  function reset(){ART.reset({px:-1.8,qi:100,enemies:[{x:1,z:0,hp:50000}]});setHero('xian');api.reset();
    P.invuln=999;enemies[0].cd=enemies[0].stun=999;pose(0);ART.reseed(719);}
  function sample(frame){let count=0,white=0,half=0;enemies[0].root.traverse(o=>{if(o.isMesh&&!o.userData.outline&&o.userData.mat){count++;if(o.material===M.flash)white++;if(o.material.userData.xianHalfFlash)half++;}});
    return {frame,clock:api.fx.state().clock,actor:P.time,freeze:P.freeze,whiteMeshes:white,totalMeshes:count,halfMeshes:half};}
  function capture(name){
    ART.S.render();const full=ART.png();renderer.shadowMap.autoUpdate=false;
    const e=enemies[0],fx=api.fx,materials=[];fx.visible=false;const lit=ART.grab();
    e.root.traverse(o=>{if(o.isMesh)materials.push([o,o.material]);});setMat(e,null);const neutral=ART.grab();
    e.root.visible=false;const absent=ART.grab();e.root.visible=true;
    for(const[o,m]of materials)o.material=m;fx.visible=true;renderer.shadowMap.autoUpdate=true;
    let body=0,bright=0;
    for(let i=0;i<lit.data.length;i+=4){
      const difference=(a,b)=>Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
      if(difference(neutral.data,absent.data)>24){body++;if(difference(lit.data,neutral.data)>24)bright++;}
    }
    screens.push({name,full,bodyPixels:body,brightPixels:bright,coverage:bright/Math.max(1,body)});
  }
  reset();HEROES.xian.style.skills[1].use();pose(0);rows.push(sample(0));
  capture('single-00');
  for(let i=1;i<=8;i++){ART.step(1/60,1);rows.push(sample(i));if(i<=3)capture('single-0'+i);}
  const checks={singleWhiteFrame:rows.filter(r=>r.whiteMeshes===r.totalMeshes).length===1,
    secondFrameHalf:rows[1].whiteMeshes===0&&rows[1].halfMeshes===1,
    afterSecondClear:rows.slice(2).every(r=>r.whiteMeshes===0&&r.halfMeshes===0),
    halfPixelCoverage:screens[1].coverage>.12&&screens[1].coverage<.70,
    darkPixelCoverage:screens[2].coverage===0};
  reset();HEROES.xian.style.skills[1].use();slowmo=1;pose(0);const slow=[sample(0)];
  for(let i=1;i<=5;i++){ART.step(1/60,1);slow.push(sample(i));}
  checks.slowMotionOneFrame=slow.filter(r=>r.whiteMeshes===r.totalMeshes).length===1&&slow[1].halfMeshes===1;
  reset();const burst=[];
  for(let i=0;i<24;i++){
    if(i)ART.step(1/60,1);
    // Deliberate overlapping rain contacts: exercise the same hitCircle path.
    hitCircle(enemies[0].x,enemies[0].z,1.3,{dmg:8,knock:3,poise:10,heavy:0,name:'rain'},{remote:true,noQi:true});
    pose(0);burst.push(sample(i));if(i<4)capture('burst-0'+i);
  }
  const fullFrames=burst.filter(r=>r.whiteMeshes===r.totalMeshes).map(r=>r.frame);
  checks.burstRearm=fullFrames.length===3&&fullFrames.every((f,i)=>i===0||f-fullFrames[i-1]>=8);
  checks.burstDarkGap=burst.filter(r=>r.whiteMeshes===0&&r.halfMeshes===0).length>=18;
  reset();skillDown('ult');const rain=[];
  for(let i=0;i<240;i++){ART.step(1/60,1);rain.push(sample(i));}
  let run=0,maxRun=0;
  for(const r of rain){run=r.whiteMeshes===r.totalMeshes?run+1:0;maxRun=Math.max(maxRun,run);}
  checks.rainOneFrame=maxRun===1;checks.rainHasHalf=rain.some(r=>r.halfMeshes===1);
  return {rows,slow,burst,fullFrames,rain,maxRainWhiteRun:maxRun,screens,checks,status:Object.values(checks).every(Boolean)?'passed':'failed',errors:ART.errors};
});
for(const shot of report.screens){await fs.writeFile(out+'/'+shot.name+'.png',Buffer.from(shot.full.split(',')[1],'base64'));delete shot.full;}
await fs.writeFile(out+'/flash-check.json',JSON.stringify(report,null,2));
console.log({status:report.status,checks:report.checks,fullFrames:report.fullFrames,maxRainWhiteRun:report.maxRainWhiteRun,screens:report.screens,errors:report.errors});
if(report.status!=='passed'||report.errors.length)throw Error('Xian hit flash regression');
