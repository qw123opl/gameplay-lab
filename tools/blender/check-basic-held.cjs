// Run against the bundled page. Pass an optional PNG path to save all four live swings.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const url = pathToFileURL(path.resolve(__dirname, '../../docs/assassin-art/styles/blender/play-standalone.html'));

async function check() {
  const browser = await chromium.launch({channel:'chromium'});
  try {
    const page = await browser.newPage({offline:true, viewport:{width:1280,height:720}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url.href);
    await page.waitForSelector('#cast-ult');
    // Unlock Web Audio with a real gesture before timing J, then restore the default sound setting.
    await page.click('#sndBtn');
    await page.click('#sndBtn');
    await page.focus('#view');
    // Give the live render loop a few frames to finish its initial material uploads.
    await page.evaluate(() => new Promise(resolve => {
      let remaining = 12;
      function warm() { if (--remaining) requestAnimationFrame(warm); else resolve(); }
      requestAnimationFrame(warm);
    }));
    await page.evaluate(() => {
      if (window.__manual || document.querySelector('#basicFx').value !== '1') throw Error('需要預設即時試玩頁');
      const moves = [], presses = [], cuts = document.createElement('canvas');
      cuts.width=960; cuts.height=584;
      const ctx=cuts.getContext('2d'), blade=scene.getObjectByName('fx:shadow/basic-blade');
      const start=beginMove, render=composer.render;
      beginMove=function(name,...args) {
        moves.push({name,seen:false,held:false,fan:false,score:Infinity});
        return start.call(this,name,...args);
      };
      for (const type of ['keydown','keyup']) addEventListener(type,e=>{
        if (e.code==='KeyJ' && e.isTrusted) presses.push({type,time:e.timeStamp});
      });
      composer.render=function(...args) {
        render.apply(this,args);
        const cut=moves.at(-1);
        if (!cut || !P.atk || cut.name!==P.atk.name) return;
        cut.fan ||= TR.mesh.visible && TR.mesh.layers.test(cam.layers);
        if (!blade.visible || !blade.geometry.drawRange.count) return;
        cut.seen=true;
        cut.held ||= P.holding;
        const phase=atkP(P.atk), score=Math.abs(phase-.40)+(P.holding?0:1);
        if (score>=cut.score) return;
        cut.score=score;
        const cv=renderer.domElement, [sx,sy]=STYLE_API.toScreen(P.x,1,P.z);
        const w=cv.width/2,h=w*260/480;
        const x=Math.max(0,Math.min(cv.width-w,sx*cv.width-w/2));
        const y=Math.max(0,Math.min(cv.height-h,sy*cv.height-h/2));
        const col=(moves.length-1)%2*480, row=Math.floor((moves.length-1)/2)*292;
        ctx.drawImage(cv,x,y,w,h,col,row,480,260);
        ctx.fillStyle='#232626';ctx.fillRect(col,row+260,480,32);
        ctx.fillStyle='#fff';ctx.font='16px sans-serif';
        ctx.fillText('第 '+moves.length+' 刀　'+cut.name+'　'+(P.holding?'J 按住':'J 已放開'),col+12,row+282);
      };
      window.heldCheck={moves,presses,cuts};
    });
    for (let n=1;n<=4;n++) {
      await page.keyboard.down('KeyJ');
      await page.waitForTimeout(130);
      await page.keyboard.up('KeyJ');
      await page.waitForFunction(n=>heldCheck.moves.length===n && heldCheck.moves[n-1].seen && canAttack(), n);
    }
    const result=await page.evaluate(()=>({
      moves:heldCheck.moves, presses:heldCheck.presses, png:heldCheck.cuts.toDataURL('image/png').split(',')[1]
    }));
    assert.deepEqual(result.moves.map(m=>m.name),['light','light2','light','finisher']);
    assert.deepEqual(result.presses.map(e=>e.type),Array.from({length:4},()=>['keydown','keyup']).flat());
    assert.ok(result.moves.every(m=>m.seen && !m.fan));
    assert.ok(result.moves[0].held,'第一刀必須在放鍵前畫出半月');
    assert.deepEqual(errors,[]);
    const ms=result.presses.filter((_,i)=>i%2).map((e,i)=>Math.round(e.time-result.presses[2*i].time));
    console.log('按住毫秒',ms,'四段出刀',result.moves);
    if(process.argv[2]) fs.writeFileSync(process.argv[2],Buffer.from(result.png,'base64'));
  } finally {await browser.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
