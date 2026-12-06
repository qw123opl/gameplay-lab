// Execute with ego-browser nodejs, after setting globalThis.principlesCapture.
// All frames come from the real game's update/render path at a fixed 60 Hz.
const fs = await import('node:fs/promises');
const path = await import('node:path');
const {spaceId, baseUrl, out, variants=['original','v2','v3'], cuts=['light','light2','finisher']} = globalThis.principlesCapture;
const task = await taskSpace(spaceId), page = task.page('p1');
await page.cdp('Page.addScriptToEvaluateOnNewDocument', {source:'window.__manual=true;'});
for (const variant of variants) {
  await page.goto(baseUrl+'/game/styles/blender/index.html?model='+variant);
  await page.waitForFunction(()=>window.STYLE_API?.anim?.model && document.querySelector('#heroChoices button'));
  await page.evaluate(async()=>{ (0,eval)(await (await fetch('../../artcheck/page-lib.js')).text()); ART.init(); });
  for (const cut of cuts) {
    const folder=path.join(out,variant,cut); await fs.mkdir(folder,{recursive:true});
    await page.evaluate(cut=>{
      ART.reset({aim:0});
      window.principlesTrial=f=>{
        if(f===12) { P.combo={light:0,light2:1,finisher:3}[cut]; attackDown(0); }
        if(f===20) attackUp(); // genuine held-button sequence, including the approved FX03 path
        ART.step(1/60,1); ART.grab();
        const body=H.root.getObjectByName('Body'), sk=body.skeleton;
        const joints=Object.fromEntries(sk.bones.filter(b=>/hips|spine|head|upper_arm|forearm|hand|thigh|shin|foot/.test(b.name))
          .map(b=>[b.name,b.getWorldPosition(new T.Vector3()).toArray()]));
        const row={f,time:P.time,px:P.x,pz:P.z,action:P.atk?.name||'idle',phase:P.atk?atkP(P.atk):null,
          tip:STYLE_API.weaponTip(),joints,follow:STYLE_API.followBones.state(),
          center:STYLE_API.toScreen(P.x,1,P.z).map((v,i)=>v*[960,600][i]),
          image:ART.cv.toDataURL('image/png').split(',')[1]};
        ART.S.hide('fx'); ART.grab(); row.clean=ART.cv.toDataURL('image/png').split(',')[1]; ART.S.restore();
        return row;
      };
    },cut);
    const rows=[];
    for(let f=0;f<72;f++) {
      const row=await page.evaluate(f=>principlesTrial(f),f);
      for(const key of ['image','clean']) { await fs.writeFile(path.join(folder,`${key}-${String(f).padStart(3,'0')}.png`),Buffer.from(row[key],'base64')); delete row[key]; }
      rows.push(row);
    }
    const meta=await page.evaluate(()=>({errors:ART.errors,anim:STYLE_API.anim,gpu:renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
    await fs.writeFile(path.join(folder,'frames.json'),JSON.stringify({variant,cut,...meta,rows}));
    console.log({variant,cut,frames:rows.length,errors:meta.errors,gpu:meta.gpu});
  }
}
