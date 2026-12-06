// Exercise the shipped offline page with real keyboard/touch input and model reloads.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]);
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:900},offline:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      for(const [owner,key]of [[window,'fetch'],[XMLHttpRequest.prototype,'open'],[URL,'createObjectURL']])
        owner[key]=()=>{throw Error(key+' is blocked in the offline test');};
      window.createImageBitmap=undefined;
    });
    const url=pathToFileURL(path.join(root,'docs/assassin-art/styles/blender/play-standalone.html')).href;
    await page.goto(url);
    await page.waitForFunction(()=>window.TESTKIT?.ready);
    assert.equal(await page.evaluate(()=>ASSASSIN_MODEL),'inkhat');
    assert.equal(await page.evaluate(()=>STYLE_API.shading.state().active),false);
    assert.equal(await page.locator('#modelInkhat').getAttribute('aria-current'),'page');
    await page.screenshot({path:path.join(out,'offline-default.png')});
    await page.goto(url+'?nocd=smoke&low=1');
    const rows=[];
    for(const variant of ['inkhat','original','v2','v3','baked']){
      const id={inkhat:'modelInkhat',original:'modelOriginal',v2:'modelV2',v3:'modelV3',baked:'modelBaked'}[variant];
      if(variant!=='inkhat')await page.click('#'+id);
      await page.waitForFunction(v=>window.TESTKIT?.ready && window.STYLE_API?.model.variant===v,variant);
      assert.equal(await page.locator('#'+id).getAttribute('aria-current'),'page');
      assert.equal(await page.locator('script[id="assassin-glb-tripo"]').count(),0);
      assert.equal(await page.evaluate(()=>STYLE_API.followBones.enabled),['v2','v3','inkhat'].includes(variant));
      assert.equal(new URL(page.url()).searchParams.get('nocd'),'smoke');
      assert.equal(new URL(page.url()).searchParams.get('low'),'1');
      await page.addScriptTag({path:path.join(root,'game/artcheck/page-lib.js')});
      // Keep the normal page layout so the actual model links remain clickable.
      await page.evaluate(()=>{ART.S=STYLE_API;ART.reseed=()=>{};ART.reset();window.__manual=true;});
      await page.focus('#view');await page.keyboard.down('KeyD');
      await page.evaluate(()=>ART.step(1/60,12));await page.keyboard.up('KeyD');
      const x=await page.evaluate(()=>P.x);assert.ok(x>0);
      await page.keyboard.press('KeyQ');await page.evaluate(()=>ART.step(1/60,1));
      assert.equal(await page.evaluate(()=>SMOKE.on),true);
      const materials=await page.evaluate(()=>{
        const result=[];HEROES.nin.root.traverse(o=>{if(o.isMesh&&o.isSkinnedMesh)result.push(o.material.type);});return result;
      });
      assert.ok(materials.every(t=>t===(variant==='baked'?'MeshBasicMaterial':'MeshStandardMaterial')));
      rows.push({variant,x,smoke:true,materials,offline:true});
      await page.screenshot({path:path.join(out,'offline-'+variant+'.png')});
    }
    await page.goto(url+'?shading=toon');
    await page.waitForFunction(()=>window.TESTKIT?.ready);
    assert.equal(await page.evaluate(()=>ASSASSIN_MODEL),'inkhat');
    assert.equal(await page.evaluate(()=>STYLE_API.shading.state().active),true);
    assert.equal(await page.evaluate(()=>renderer.info.programs.filter(p=>p.diagnostics&&!p.diagnostics.runnable).length),0);
    await page.close();
    const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,offline:true});
    mobile.on('pageerror',e=>errors.push(e.message));
    await mobile.goto(pathToFileURL(path.join(root,'docs/assassin-art/styles/blender/play-standalone.html')).href+'?model=baked');
    await mobile.waitForFunction(()=>window.TESTKIT?.ready && window.STYLE_API?.model);
    await mobile.addScriptTag({path:path.join(root,'game/artcheck/page-lib.js')});
    await mobile.evaluate(()=>{ART.S=STYLE_API;ART.reseed=()=>{};ART.reset();window.__manual=true;});
    await mobile.locator('#bAtk').tap();
    await mobile.evaluate(()=>ART.step(1/60,2));
    assert.ok(await mobile.evaluate(()=>!!P.atk || P.holding));
    await mobile.screenshot({path:path.join(out,'mobile-baked.png')});
    assert.deepEqual(errors,[]);await mobile.close();
    const retired=await browser.newPage({offline:true});
    const rejected=[];retired.on('pageerror',e=>rejected.push(e.message));
    await retired.goto(url+'?model=tripo');
    await retired.waitForFunction(()=>document.querySelector('#view').textContent.includes('載入失敗'));
    assert.ok(rejected.some(message=>message.includes('未知模型：tripo')));
    await retired.close();
    fs.writeFileSync(path.join(out,'offline-input.json'),JSON.stringify({default:{model:'inkhat',shading:'standard',query:''},toonDefault:true,rows,retiredModelRejected:true,mobile:{viewport:[390,844],touchAttack:true},errors},null,2));
    console.log('PASS: inkhat/standard default, toon opt-in, five offline variants, rejected unknown model, query-preserving links, real keyboard movement/smoke, touch attack');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
