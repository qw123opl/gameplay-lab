// Run through ego-browser nodejs; configure globalThis.principlesV4 first.
// Every image is the actual game's render after one 1/60 s simulation step.
const fs = await import('node:fs/promises');
const path = await import('node:path');
const {spaceId, baseUrl, out, variants=['inkhat','inkhat_v4'], cuts=['run','dodge','flurry','light2'], aim=0, assetUrl=null} = globalThis.principlesV4;
const task = await taskSpace(spaceId), page = task.page('p1');
// Candidate builds live in fresh scratch directories; never overwrite any GLB.
const override = assetUrl ? await page.cdp('Page.addScriptToEvaluateOnNewDocument', {source:
  `const originalFetch=window.fetch; window.fetch=(input,options)=>originalFetch(typeof input==='string'&&input==='assets/assassin_inkhat_v4.glb'?${JSON.stringify(assetUrl)}:input,options);`}) : null;
for (const variant of variants) for (const cut of cuts) {
  const folder=path.join(out,variant,cut); await fs.mkdir(folder,{recursive:true});
  await page.goto(baseUrl+'/game/styles/blender/index.html?verify=1&seed=12345&model='+variant);
  await page.waitForFunction(()=>window.TESTKIT?.ready);
  await page.evaluate(async()=>{ (0,eval)(await (await fetch('../../artcheck/page-lib.js')).text()); ART.init(); });
  await page.evaluate(({cut,aim})=>{
    ART.reset({aim,px:cut==='run'?-7:0}); // Full run fits inside the arena, including braking.
    window.principlesTrial=f=>{
      if(cut==='run') { if(f===12) ART.keys({KeyD:true}); if(f===108) ART.keys({KeyD:false}); }
      if(cut==='dodge' && f===12) dodgeDown();
      if(cut==='light2') { if(f===12) { P.combo=1; attackDown(aim); } if(f===20) attackUp(); }
      if(cut==='flurry') { if(f===12) attackDown(aim); if(f===72) attackUp(); }
      ART.step(1/60,1); ART.grab();
      const sk=H.root.getObjectByName('Body').skeleton;
      const joints=Object.fromEntries(sk.bones.filter(b=>/hips|spine|head|upper_arm|forearm|hand|thigh|shin|foot/.test(b.name))
        .map(b=>[b.name,b.getWorldPosition(new T.Vector3()).toArray()]));
      const row={f,time:P.time,px:P.x,pz:P.z,walk:P.walk,moving:P.moving,
        action:P.dodge?'dodge':P.atk?.name||(P.moving>.055?'run':'idle'),
        phase:P.atk?atkP(P.atk):null,attack:P.atk?{t:P.atk.t,dur:P.atk.dur,su:P.atk.su,gap:P.atk.gap,hitN:P.atk.hitN,tier:P.atk.tier}:null,
        dodge:P.dodge?{t:P.dodge.t,dur:P.dodge.dur}:null,sinceDodge:P.sinceDodge,
        tip:STYLE_API.weaponTip(),joints,follow:STYLE_API.followBones.state(),
        center:STYLE_API.toScreen(P.x,1,P.z).map((v,i)=>v*[960,600][i]),
        image:ART.cv.toDataURL('image/png').split(',')[1]};
      ART.S.hide('fx'); ART.grab(); row.clean=ART.cv.toDataURL('image/png').split(',')[1]; ART.S.restore();
      return row;
    };
  },{cut,aim});
  const rows=[], count=['run','flurry'].includes(cut)?144:72;
  for(let f=0;f<count;f++) {
    const row=await page.evaluate(f=>principlesTrial(f),f);
    for(const key of ['image','clean']) {
      await fs.writeFile(path.join(folder,`${key}-${String(f).padStart(3,'0')}.png`),Buffer.from(row[key],'base64')); delete row[key];
    }
    rows.push(row);
  }
  const meta=await page.evaluate(()=>({errors:ART.errors,anim:STYLE_API.anim,gpu:renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
  await fs.writeFile(path.join(folder,'frames.json'),JSON.stringify({variant,cut,aim,assetUrl,...meta,rows}));
  console.log({variant,cut,frames:rows.length,errors:meta.errors,gpu:meta.gpu});
}
if(override) await page.cdp('Page.removeScriptToEvaluateOnNewDocument',{identifier:override.identifier});
