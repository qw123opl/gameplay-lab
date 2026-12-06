// Same game camera / frame / seed before and after the PR #49 material correction.
const fs=await import('node:fs/promises');
const {spaceId,out,baseUrl}=globalThis.xianVisual,page=(await taskSpace(spaceId)).page('p1');
await fs.mkdir(out,{recursive:true});
await page.goto(baseUrl+'/game/styles/blender/index.html?hero=xian');
await page.waitForFunction(()=>window.STYLE_API?.xian&&TESTKIT.ready);
const result=await page.evaluate(async()=>{
 window.__manual=true;(0,eval)(await(await fetch('../../artcheck/page-lib.js')).text());ART.init();
 const reset=()=>{ART.reset({qi:100});setHero('xian');STYLE_API.xian.reset();for(const e of enemies){e.dead=1;e.respawn=999;}};
 const cv=document.createElement('canvas');cv.width=960;cv.height=600;const cx=cv.getContext('2d',{willReadFrequently:true});
 const grab=()=>{composer.render();cx.drawImage(renderer.domElement,0,0,960,600);return cv.toDataURL('image/png').split(',')[1];};
 const shots={},checks={},detail={};
 reset();attackDown(0);ART.step(1/30,60);shots.charge=grab();attackUp();ART.step(1/30,23);shots.release=grab();
 detail.projectiles=PJ.filter(p=>p.on).map(p=>({kind:p.kind,visible:p.mesh.visible}));
 checks.noWhiteRectangle=detail.projectiles.length>0&&detail.projectiles.every(p=>!p.visible);
 const halo=HEROES.xian.root.getObjectByName('Xian sword soft halo'),hm=halo?.material;
 if(hm){const image=hm.map.image,data=image.getContext('2d').getImageData(0,0,64,64).data;detail.halo={edgeAlpha:data[3],centerAlpha:data[(32*64+32)*4+3],opacity:hm.opacity};}
 checks.softHalo=!!hm&&hm.transparent&&!hm.depthWrite&&hm.blending===T.AdditiveBlending&&detail.halo.edgeAlpha===0&&detail.halo.centerAlpha>0&&hm.opacity<=.3;
 reset();P.aim=Math.atan2(cam.position.z,cam.position.x);STYLE_API.xian.preview={clip:'point',phase:.2};P.time+=.2;pose(.2);P.time+=.2;pose(.2);shots.front=grab();
 const actual=cx.getImageData(0,0,960,600).data,changed=[],skin=[];
 const white=new T.MeshBasicMaterial({color:0xffffff,skinning:true,side:T.DoubleSide,fog:false,toneMapped:false});
 scene.traverseVisible(o=>{if(o.isMesh||o.isSprite){changed.push([o,o.visible,o.material]);if(/露出前臂膚色|Hand diffuse/.test(o.material?.name)){skin.push(o);o.material=white;}else o.visible=false;}});
 const bg=scene.background;scene.background=new T.Color(0);renderer.render(scene,cam);cx.drawImage(renderer.domElement,0,0,960,600);const mask=cx.getImageData(0,0,960,600).data;
 const saturation=[],rgb=[];
 for(let i=0;i<mask.length;i+=4)if(mask[i]>240&&mask[i+1]>240&&mask[i+2]>240){const c=[actual[i],actual[i+1],actual[i+2]],hi=Math.max(...c),lo=Math.min(...c);if(hi>40){saturation.push((hi-lo)/hi);rgb.push(c);}}
 for(const [o,v,m] of changed){o.visible=v;o.material=m;}scene.background=bg;white.dispose();
 saturation.sort((a,b)=>a-b);detail.skinPixels=rgb.length;detail.skinSaturationMedian=saturation[Math.floor(saturation.length/2)];detail.skinSaturationP90=saturation[Math.floor(saturation.length*.9)];
 checks.naturalSkin=rgb.length>10&&detail.skinSaturationMedian<.45;
 detail.skinMaterials=skin.map(o=>({name:o.material.name,color:o.material.color.toArray(),encoding:o.material.onBeforeCompile.toString()}));
 STYLE_API.xian.preview={clip:'idle',phase:.2};P.time+=.2;pose(.2);P.time+=.2;pose(.2);shots['white-robe-front']=grab();
 return {shots,checks,detail,errors:ART.errors};
});
for(const [name,data] of Object.entries(result.shots))await fs.writeFile(out+'/'+name+'.png',Buffer.from(data,'base64'));delete result.shots;
result.status=Object.values(result.checks).every(Boolean)&&!result.errors.length?'passed':'failed';
await fs.writeFile(out+'/checks.json',JSON.stringify(result,null,2));console.log(result);
if(result.status!=='passed')throw new Error('Xian visual regression: '+JSON.stringify(result.checks));
