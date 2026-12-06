// Run from the repo root against the packed trial page.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function test(browser, query, initial) {
  const page = await browser.newPage({offline:true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {if (!/^(file|data):/.test(r.url())) errors.push(r.url());});
  await page.addInitScript(() => {
    window.__manual = true;
    window.forbidden = [];
    for (const [obj,key] of [[window,'fetch'],[XMLHttpRequest.prototype,'open'],[URL,'createObjectURL']]) {
      obj[key] = () => { forbidden.push(key); throw Error(key); };
    }
  });
  const trial = pathToFileURL(path.resolve('docs/assassin-art/styles/blender/play-standalone.html'));
  trial.search = query;
  try {
    await page.goto(trial.href);
    await page.waitForSelector('#cast-smoke');
    await page.addScriptTag({content:fs.readFileSync('game/artcheck/page-lib.js','utf8')});
    assert.equal(await page.locator('#blindmark, #smokehero').count(),0);
    assert.equal(await page.locator('#smokeFx').inputValue(),initial);
    await page.evaluate(() => {
      ART.init();
      ART.reset({px:0,pz:0,enemies:[{x:2,z:0,hp:180},{x:8,z:0,hp:180}]});
      enemies[0].stun=enemies[1].stun=12;
    });
    await page.keyboard.down('KeyQ');
    await page.evaluate(() => ART.step(1/60,18));
    await page.keyboard.up('KeyQ');
    await page.locator('#advanced summary').click();
    async function check(enabled) {
      const result=await page.evaluate(() => {
        ART.step(1/60,1);ART.grab();
        const signs=scene.getObjectByName('fx:shadow/smoke-signs');
        return {icon:signs.visible?signs.count:0, rim:scene.getObjectByName('fx:shadow/smoke-rim').visible,
          legacy:smokeM.visible, blind:enemies.slice(0,2).map(e=>e.blind>0), blocked:forbidden};
      });
      assert.deepEqual(result,{icon:Number(enabled),rim:enabled,legacy:!enabled,blind:[true,false],blocked:[]});
    }
    await check(initial==='1');
    for(const value of [initial==='1'?'0':'1',initial]){
      await page.locator('#smokeFx').click();
      await page.selectOption('#smokeFx',value);
      await check(value==='1');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'view');
    }
    if(!query){
      await page.evaluate(require('./smoke-icon-probe.cjs'));
      const movement=await page.evaluate(()=>{
        ART.reset({px:0,pz:0,enemies:Array.from({length:4},(_,i)=>({x:0,z:0,hp:200,elite:i===3}))});
        const pack=enemies.slice(0,4);
        for(const e of pack)Object.assign(e,{mark:3,markT:10,stun:10});
        skillDown(1);
        const icons=scene.getObjectByName('fx:shadow/smoke-signs');
        const worst={barPixels:0,jewelPixels:0,iconPixels:0};
        let missing=0;
        for(let f=0;f<240;f++){
          for(const [i,e] of pack.entries()){
            const phase=f/17+i*Math.PI/2,envelope=Math.sin(f/39);
            e.x=5.1*Math.sin(f/44)+envelope*Math.cos(phase)*1.8;
            e.z=2.2*Math.cos(f/37)+envelope*Math.sin(phase)*1.25;
          }
          ART.step(1/60,1);scene.updateMatrixWorld(true);
          const {row}=window.auditBlindIcons(-1,icons);
          if(row.rects.length!==4)missing++;
          for(const key of Object.keys(worst))worst[key]=Math.max(worst[key],row[key]);
        }
        return {...worst,missing};
      });
      assert.deepEqual(movement,{barPixels:0,jewelPixels:0,iconPixels:0,missing:0});
      console.log('moving crowd, 240 frames',movement);
    }
    assert.equal(await page.evaluate(()=>document.activeElement.id),'view');
    assert.deepEqual(errors,[]);
    console.log(query || '(default)', '舊煙與定稿實切通過');
  } finally { await page.close(); }
}

(async () => {
  const browser=await chromium.launch({channel:'chromium'});
  try {
    await test(browser,'','1');
    await test(browser,'smoke=0','0');
    await test(browser,'smoke=0&blindmark=none&smokehero=2','0');
    for(const mark of ['icon','ink','none'])for(const hero of ['0','1','2'])
      await test(browser,'blindmark='+mark+'&smokehero='+hero,'1');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
