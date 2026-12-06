// Run with ego-browser nodejs, configure globalThis.principlesV4UI.
const fs=await import('node:fs/promises');
const {spaceId,baseUrl,out,standalone}=globalThis.principlesV4UI;
const task=await taskSpace(spaceId),page=task.page('p1'),checks=[];
await fs.mkdir(out,{recursive:true});
const check=(id,pass,detail,fatal=true)=>{checks.push({id,pass:!!pass,detail});if(!pass&&fatal)throw Error(id+': '+JSON.stringify(detail));};
const state=()=>page.evaluate(()=>({url:location.href,model:STYLE_API.anim.model,
  selected:document.querySelector('.model-choice[aria-current=page]')?.id,shading:STYLE_API.shading.state(),
  width:innerWidth,scrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth}));
await page.cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
await page.goto(baseUrl+'/game/styles/blender/index.html');
await page.waitForFunction(()=>window.TESTKIT?.ready);
let s=await state();check('default-inkhat-standard',s.model==='inkhat'&&!s.shading.active&&s.selected==='modelInkhat',s);
await page.goto(baseUrl+'/game/styles/blender/index.html?model=inkhat_v4&shading=toon&nocd=smoke');
await page.waitForFunction(()=>window.TESTKIT?.ready);
s=await state();check('v4-toon-opt-in',s.model==='inkhat_v4'&&s.shading.active,s);
const hrefs=await page.evaluate(()=>[...document.querySelectorAll('.model-choice[id]')].map(a=>a.href));
check('switch-retains-query',hrefs.length===6&&hrefs.every(h=>new URL(h).searchParams.get('shading')==='toon'&&new URL(h).searchParams.get('nocd')==='smoke'),hrefs);
await page.goto(baseUrl+'/game/styles/blender/compare.html');
await page.waitForFunction(()=>[...document.querySelectorAll('iframe')].every(f=>f.contentWindow.TESTKIT?.ready));
const defaults=await page.evaluate(()=>[...document.querySelectorAll('iframe')].map(f=>({model:f.contentWindow.STYLE_API.anim.model,shading:f.contentWindow.STYLE_API.shading.state().active})));
check('compare-default-unchanged',defaults.length===3&&defaults.every(s=>s.model==='inkhat'&&!s.shading),defaults);
await page.goto(baseUrl+'/game/styles/blender/compare.html?columns=2&left=inkhat&right=inkhat_v4');
await page.waitForFunction(()=>[...document.querySelectorAll('section:not([hidden]) iframe')].every(f=>f.contentWindow.TESTKIT?.ready));
const pair=await page.evaluate(()=>[...document.querySelectorAll('section:not([hidden]) iframe')].map(f=>f.contentWindow.STYLE_API.anim.model));
check('compare-pair',JSON.stringify(pair)===JSON.stringify(['inkhat','inkhat_v4']),pair);
await page.cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
await page.goto(baseUrl+'/game/styles/blender/index.html?model=inkhat');
await page.waitForFunction(()=>window.TESTKIT?.ready);
const mobileBase=await state();
await page.goto(baseUrl+'/game/styles/blender/index.html?model=inkhat_v4');
await page.waitForFunction(()=>window.TESTKIT?.ready);
s=await state();check('mobile-v4-no-horizontal-overflow',s.model==='inkhat_v4'&&s.scrollWidth<=390,{targetWidth:390,...s},false);
check('mobile-baseline-same-width',s.scrollWidth===mobileBase.scrollWidth,{inkhat:mobileBase,inkhat_v4:s});
await page.screenshot({path:out+'/mobile-page.png'});
await page.cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
await page.cdp('Network.enable');
await page.cdp('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
try {
  await page.goto('file://'+standalone+'?verify=1&seed=12345&model=inkhat_v4');
  await page.waitForFunction(()=>window.TESTKIT?.ready);
  s=await state();check('standalone-v4-offline',s.model==='inkhat_v4'&&!s.shading.active,s);
  await page.evaluate(()=>TESTKIT.prepare());await page.focus('#view');
  const start=await page.evaluate(()=>TESTKIT.snapshot());
  await page.keyboard.down('KeyD');await page.evaluate(()=>TESTKIT.step(16));await page.keyboard.up('KeyD');
  const moved=await page.evaluate(()=>TESTKIT.snapshot());
  check('offline-move',moved.player.x>start.player.x+1,{start:start.player.x,end:moved.player.x});
  await page.keyboard.down('KeyK');await page.evaluate(()=>TESTKIT.step(1));await page.keyboard.up('KeyK');
  check('offline-dodge',!!(await page.evaluate(()=>TESTKIT.snapshot())).player.dodge,'K triggers dodge');
  await page.evaluate(()=>TESTKIT.step(30));
  await page.keyboard.down('KeyJ');await page.evaluate(()=>TESTKIT.step(1));await page.keyboard.up('KeyJ');
  check('offline-attack',!!(await page.evaluate(()=>TESTKIT.snapshot())).player.attack,'J triggers attack');
  await page.screenshot({path:out+'/standalone-v4.png'});
  for(const query of ['', '?model=original','?model=v2','?model=v3','?model=baked','?model=inkhat']) {
    await page.goto('file://'+standalone+query);
    await page.waitForFunction(()=>window.TESTKIT?.ready);
    const wanted=new URLSearchParams(query).get('model')||'inkhat';
    s=await state();check('offline-'+(query||'default'),s.model===wanted,s);
  }
} finally {
  await page.cdp('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
}
await fs.writeFile(out+'/ui-checks.json',JSON.stringify({checks,passed:checks.filter(c=>c.pass).length,total:checks.length,
  limitations:['Mobile viewport emulation only, not a physical phone or Safari.','Offline file is generated separately; tracked standalone remains unchanged.']},null,2)+'\n');
console.log({passed:checks.filter(c=>c.pass).length,total:checks.length});
if(checks.some(c=>!c.pass))throw Error('UI checks contain failures; see ui-checks.json.');
