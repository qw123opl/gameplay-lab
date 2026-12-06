// Run inside ego-browser nodejs, with globalThis.xianCapture={spaceId,out,baseUrl}.
const fs=await import('node:fs/promises');
const {spaceId,out,baseUrl}=globalThis.xianCapture;
await fs.mkdir(out,{recursive:false});
const task=await taskSpace(spaceId),page=task.page('p1');
await page.goto(baseUrl+'/game/styles/blender/index.html?hero=xian');
await page.waitForFunction(()=>window.STYLE_API?.xian&&window.TESTKIT?.ready);
await page.evaluate(async()=>{
 window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();
 ART.reset({});setHero('xian');STYLE_API.xian.reset();
 window.xianShot=(zoom=1)=>{cam.zoom=zoom;cam.updateProjectionMatrix();composer.render();ART.grab();return ART.cv.toDataURL('image/png').split(',')[1]};
});
const write=async(name,png)=>fs.writeFile(out+'/'+name+'.png',Buffer.from(png,'base64'));
const report={views:[],clips:[],gameplay:[],errors:[]};
for(const low of [false,true])for(let i=0;i<8;i++){
 const png=await page.evaluate(({low,i})=>{
  setQuality(low);P.aim=i*Math.PI/4;STYLE_API.xian.preview={clip:'idle',phase:.25};pose(0);return xianShot(1.15);
 },{low,i});
 const name=(low?'low':'normal')+'-dir-'+i;await write(name,png);report.views.push(name);
}
for(const clip of ['idle','run','run_front','attack','dodge','dodge_front','cast','jianjue']){
 await fs.mkdir(out+'/'+clip);
 await page.evaluate(clip=>{setQuality(false);P.aim=clip==='jianjue'||clip.endsWith('_front')?Math.PI/2:-Math.PI/2;STYLE_API.xian.reset();STYLE_API.xian.preview={clip:clip.replace('_front',''),phase:0};},clip);
 const states=[];
 for(let f=0;f<60;f++){
  const row=await page.evaluate(f=>{STYLE_API.xian.preview.phase=f/59;P.time+=1/30;pose(1/30);return {image:xianShot(2.1),state:STYLE_API.xian.state()};},f);
  await write(clip+'/f'+String(f).padStart(3,'0'),row.image);states.push(row.state);
 }
 await fs.writeFile(out+'/'+clip+'/frames.json',JSON.stringify(states));report.clips.push(clip);
}
// Real inputs: locomotion, attack, dodge (the existing xian gameplay is blink), E flight.
await page.evaluate(()=>{ART.reset({});setHero('xian');STYLE_API.xian.preview=null;STYLE_API.xian.reset();});
await fs.mkdir(out+'/play');
for(let f=0;f<150;f++){
 const row=await page.evaluate(f=>{
  if(f===0)keys.KeyD=true;if(f===30)keys.KeyD=false;
  if(f===35)attackDown(0);if(f===36)attackUp();
  if(f===75)dodgeDown();if(f===100)skillDown(0);
  ART.step(1/30,1);return {image:xianShot(1.4),f,x:P.x,z:P.z,attack:P.atk?.name,dodge:!!P.dodge,out:SW.out,mode:SW.mode,state:STYLE_API.xian.state()};
 },f);
 await write('play/f'+String(f).padStart(3,'0'),row.image);delete row.image;report.gameplay.push(row);
}
report.errors=await page.evaluate(()=>ART.errors);
report.inventory=await page.evaluate(()=>({clips:STYLE_API.xian.clips,bones:STYLE_API.xian.bones,follow:STYLE_API.xian.followBones}));
await fs.writeFile(out+'/capture.json',JSON.stringify(report,null,2));
console.log({out,views:report.views.length,clips:report.clips,frames:report.gameplay.length,errors:report.errors});
