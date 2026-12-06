// Run through ego-browser nodejs (the taskSpace/page API), after serving this repo.
// Example runner is recorded in docs/.../follow-bones/README.md.
const fs = await import('node:fs/promises');
const path = await import('node:path');
const {spaceId, baseUrl, out} = globalThis.followCapture;
const task = await taskSpace(spaceId);
const page = task.page('p1');
await page.cdp('Page.addScriptToEvaluateOnNewDocument', {source: 'window.__manual=true;'});
for (const variant of ['original', 'v2']) {
  await page.goto(baseUrl+'/game/styles/blender/index.html?model='+variant);
  await page.waitForFunction(() => window.STYLE_API?.anim?.model && document.querySelector('#heroChoices button'));
  await page.evaluate(async () => {
    (0,eval)(await (await fetch('../../artcheck/page-lib.js')).text());
    ART.init();
  });
  for (const cut of ['run', 'dodge', 'flurry']) {
    const folder = path.join(out, variant, cut);
    await fs.mkdir(folder, {recursive:true});
    await page.evaluate(cut => {
      ART.reset({px:cut==='run'?-3:0, aim:0});
      window.followTrial = f => {
        if(cut==='run') {
          ART.keys({KeyD:f>=15&&f<75, KeyW:f>=75&&f<105});
        } else if(cut==='dodge') {
          if(f===12) ART.keys({KeyD:true});
          if(f===18) dodgeDown();
          if(f===36) ART.keys({KeyD:false});
        } else {
          if(f===15) attackDown(0);
          if(f===75) attackUp();
        }
        ART.step(1/60,1);
        ART.grab();
        const body=H.root.getObjectByName('Body'), sk=body.skeleton;
        const delta=name=>{
          const i=sk.bones.findIndex(b=>b.name===name);
          if(i<0)return null;
          return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().multiplyMatrices(sk.bones[i].matrixWorld,sk.boneInverses[i])).toArray();
        };
        return {f, time:P.time, px:P.x, pz:P.z, aim:P.aim, action:P.atk?.name|| (P.dodge?'dodge':P.moving>.055?'run':'idle'),
          phase:P.atk?atkP(P.atk):P.dodge?.t/P.dodge?.dur, tip:STYLE_API.weaponTip(),
          center:STYLE_API.toScreen(P.x,1,P.z).map((v,i)=>v*[960,600][i]),
          head:delta('DEF-head'), hat:delta('HatFollow'),
          follow:STYLE_API.followBones.state(),
          bodyBones:sk.bones.slice(0,57).map(b=>[...b.position.toArray(),...b.quaternion.toArray()]),
          image:ART.cv.toDataURL('image/png').split(',')[1]};
      };
    }, cut);
    const rows=[];
    const length=cut==='dodge'?90:150;
    for(let f=0;f<length;f++) {
      const row=await page.evaluate(f=>followTrial(f),f);
      await fs.writeFile(path.join(folder, `f${String(f).padStart(3,'0')}.png`),Buffer.from(row.image,'base64'));
      delete row.image;rows.push(row);
    }
    const errors=await page.evaluate(()=>ART.errors);
    await fs.writeFile(path.join(folder,'frames.json'),JSON.stringify({variant,cut,errors,rows}));
    console.log({variant,cut,frames:rows.length,errors});
  }
}
