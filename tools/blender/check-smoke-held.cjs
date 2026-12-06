// Exercise the offline bundle's live game loop and optionally save a key-down frame.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function check() {
  const browser = await chromium.launch({channel:'chromium'});
  try {
    const page = await browser.newPage({offline:true,viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror', e=>errors.push(e.message));
    const bundle=path.resolve(__dirname,'../../docs/assassin-art/styles/blender/play-standalone.html');
    await page.goto(pathToFileURL(bundle).href);
    await page.waitForSelector('#cast-smoke');
    await page.click('#sndBtn');await page.click('#sndBtn');
    await page.focus('#view');
    await page.evaluate(()=>{
      if(window.__manual || document.querySelector('#smokeFx').value!=='1')throw Error('需要即時新版');
      const wash=scene.getObjectByName('fx:shadow/smoke-wash');
      const picture=document.createElement('canvas');
      picture.width=960;picture.height=600;
      const ctx=picture.getContext('2d'), render=composer.render;
      const proof=window.smokeProof={picture,heldFrames:0,events:[],age:0,hemisphere:false};
      for(const type of ['keydown','keyup'])addEventListener(type,e=>{
        if(e.isTrusted && e.code==='KeyQ')proof.events.push([type,e.timeStamp]);
      });
      composer.render=function(...args){
        render.apply(this,args);
        if(!keys.KeyQ || !SMOKE.on || !wash.visible)return;
        proof.heldFrames++;proof.age=4.5-SMOKE.t;
        proof.hemisphere ||= smokeM.visible;
        ctx.drawImage(renderer.domElement,0,0,picture.width,picture.height);
      };
    });
    await page.evaluate(()=>new Promise(resolve=>{
      let frames=12;
      function ready(){if(--frames)requestAnimationFrame(ready);else resolve();}
      requestAnimationFrame(ready);
    }));
    // A second output path also tests the same page after its natural cooldown.
    for(let attempt=0;attempt<(process.argv[3]?2:1);attempt++){
      if(attempt){
        await page.waitForFunction(()=>!SMOKE.on && P.cd[1]<=0 && P.lock<=0);
        await page.evaluate(()=>Object.assign(smokeProof,{heldFrames:0,events:[],age:0,hemisphere:false}));
      }
      await page.keyboard.down('KeyQ');
      await page.waitForTimeout(130);
      await page.keyboard.up('KeyQ');
      const result=await page.evaluate(()=>{
        const {picture,heldFrames,events,age,hemisphere}=smokeProof;
        return {heldFrames,events,age,hemisphere,png:picture.toDataURL('image/png').split(',')[1]};
      });
      assert.deepEqual(result.events.map(e=>e[0]),['keydown','keyup']);
      assert.ok(result.heldFrames>0 && !result.hemisphere);
      assert.deepEqual(errors,[]);
      console.log('實際按住毫秒',Math.round(result.events[1][1]-result.events[0][1]),
        '放鍵前有墨霧的畫格',result.heldFrames,'截圖時煙齡（秒）',result.age.toFixed(3));
      if(process.argv[2+attempt])fs.writeFileSync(process.argv[2+attempt],Buffer.from(result.png,'base64'));
    }
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
