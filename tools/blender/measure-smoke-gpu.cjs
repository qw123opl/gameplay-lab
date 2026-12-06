// Run the real offline page in installed Chrome. Refuse software fallback.
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--disable-software-rasterizer']});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:1280,height:720},deviceScaleFactor:1});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../../docs/assassin-art/styles/blender/play-standalone.html')).href);
    await page.waitForSelector('#cast-smoke');
    const device=await page.evaluate(()=>{
      const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
      return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,size:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
    });
    assert.ok(device.gpu && !/software|swiftshader|llvmpipe/i.test(device.gpu),JSON.stringify(device));
    await page.evaluate(()=>{window.smokeTimes=[];let last=0,start=null;
      function measure(ts){
        if(start===null && SMOKE.on)start=ts-(4.5-SMOKE.t)*1000;
        if(last && start!==null)smokeTimes.push([(ts-start)/1000,ts-last]);
        last=ts;requestAnimationFrame(measure);
      }
      requestAnimationFrame(measure);
    });
    await page.focus('#view');await page.keyboard.down('KeyQ');await page.waitForTimeout(130);await page.keyboard.up('KeyQ');
    await page.waitForFunction(()=>smokeTimes.some(([age])=>age>5.3),{},{timeout:25000});
    const stats=await page.evaluate(()=>{const times=smokeTimes.filter(([age])=>age>=.3&&age<5.3).map(v=>v[1]).sort((a,b)=>a-b);
      return {frames:times.length,median:times[Math.floor(times.length*.5)],p95:times[Math.floor(times.length*.95)],max:times.at(-1),over25ms:times.filter(ms=>ms>25).length};});
    console.log(JSON.stringify({...device,...stats}));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
