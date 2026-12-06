// Focused browser checks. Start a repo HTTP server before running.
// node tools/blender/check-shadow-tjs.cjs <fresh output> <origin> <fresh standalone>
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('./verify/node_modules/playwright');
const out=path.resolve(process.argv[2]),origin=process.argv[3],standalone=process.argv[4];
fs.mkdirSync(out);const report={checks:[],errors:[]};
const check=(id,pass,detail)=>{report.checks.push({id,pass:!!pass,detail});assert.ok(pass,id+': '+JSON.stringify(detail));};
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try {
    for(const low of [false,true]) {
      const page=await browser.newPage({viewport:{width:1280,height:900}});
      page.on('pageerror',e=>report.errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
      await page.goto(origin+'/game/styles/blender/index.html?shadowfx=tjs&verify=1&nocd=shadow&low='+Number(low));
      await page.waitForFunction(()=>window.TESTKIT?.ready);await page.evaluate(()=>{TESTKIT.prepare();enemies[0].hp=1e6;enemies[0].maxHp=1e6;});await page.focus('#view');
      let warm,final;
      for(let i=0;i<50;i++) {
        await page.keyboard.down('KeyE');await page.evaluate(()=>TESTKIT.step(5));await page.keyboard.up('KeyE');
        if(i===0){
          const r=await page.evaluate(()=>({stats:SHADOW_TJS.stats(),hp:enemies[0].hp,
            finite:scene.children.filter(o=>o.name.startsWith('fx:tjs-shadow/')).every(o=>o.geometry.attributes.position.array.every(Number.isFinite)),
            shaders:renderer.info.programs.filter(p=>p.diagnostics&&!p.diagnostics.runnable).length}));
          check('active-'+low,r.stats.activeDraws>0&&r.hp<1e6&&r.finite&&r.shaders===0,r);
          await page.screenshot({path:path.join(out,'impact-'+(low?'low':'normal')+'.png'),clip:{x:0,y:0,width:960,height:600}});
        }
        await page.evaluate(()=>TESTKIT.step(40));
        final=await page.evaluate(()=>({...renderer.info.memory,stats:SHADOW_TJS.stats()}));if(i===9)warm=final;
      }
      check('pool-stability-'+low,final.geometries===warm.geometries&&final.textures===warm.textures&&final.stats.activeDraws===0,{warm,final,casts:50});
      const reset=await page.evaluate(()=>{SHADOW_TJS.setReducedMotion(true);STYLE_API.resetFx();TESTKIT.step(2);return SHADOW_TJS.stats();});
      check('reset-reduced-'+low,reset.activeDraws===0&&reset.reducedMotion,reset);
      const disposal=await page.evaluate(()=>{const before={...renderer.info.memory};SHADOW_TJS.dispose();STYLE_API.render();return {before,after:{...renderer.info.memory},stats:SHADOW_TJS.stats()};});
      check('dispose-'+low,disposal.after.geometries===disposal.before.geometries-4&&disposal.after.textures===disposal.before.textures-1,disposal);
      await page.close();
    }
    const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    mobile.on('pageerror',e=>report.errors.push(e.message));
    await mobile.goto(origin+'/game/styles/blender/index.html?shadowfx=tjs&nocd=shadow&low=1');await mobile.waitForFunction(()=>window.TESTKIT?.ready);
    await mobile.evaluate(()=>{soundOn=false;window.__castCount=0;const cast=SHADOW_TJS.trigger;SHADOW_TJS.trigger=function(){window.__castCount++;return cast.apply(this,arguments);};});
    await mobile.locator('#cast-shadow').tap();await mobile.waitForFunction(()=>window.__castCount===1);
    check('mobile-touch',await mobile.evaluate(()=>window.__manual!==true&&SHADOW_TJS.stats().geometries===4),'390x844 Chromium touch emulation, actual tap');
    await mobile.screenshot({path:path.join(out,'mobile.png')});await mobile.close();
    const page=await browser.newPage({offline:true,viewport:{width:1280,height:900}});
    page.on('pageerror',e=>report.errors.push(e.message));
    await page.addInitScript(()=>{window.fetch=()=>{throw Error('Unexpected offline fetch');};});
    await page.goto(pathToFileURL(path.resolve(standalone)).href+'?shadowfx=tjs&verify=1');await page.waitForFunction(()=>window.TESTKIT?.ready);
    await page.evaluate(()=>TESTKIT.prepare());await page.focus('#view');await page.keyboard.down('KeyE');await page.evaluate(()=>TESTKIT.step(5));await page.keyboard.up('KeyE');
    const offline=await page.evaluate(()=>({model:ASSASSIN_MODEL,stats:SHADOW_TJS.stats(),hp:enemies[0].hp}));
    check('standalone-offline',offline.stats.activeDraws>0&&offline.hp<3200,offline);
    await page.screenshot({path:path.join(out,'offline.png'),clip:{x:0,y:0,width:960,height:600}});await page.close();
    check('no-errors',report.errors.length===0,report.errors);
  }finally{await browser.close();}
})().catch(e=>{report.errors.push(e.stack);process.exitCode=1;}).finally(()=>{
  report.passed=report.errors.length===0&&report.checks.every(c=>c.pass);
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(report.passed?'PASS':'FAIL',report);
});
