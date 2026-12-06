// Run from the repository root. All game resources are served from disk by Playwright.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(process.env.BASELINE_ROOT || path.resolve(__dirname, '../..'));
const crypto = require('node:crypto');
const [scratch, mode = 'capture', ...selection] = process.argv.slice(2);
if (!scratch || !['capture','repeat','pixels','tips','parts','record-time'].includes(mode)) throw Error('Usage: node tools/blender/basic-baseline.cjs SCRATCH capture|repeat|pixels|tips|parts|record-time [scene ...]');
const lengths = {'light-hit':212,'light-whiff':165,'flurry-hit':208,'flurry-half':135,'flurry-charge':146,'flurry-full':165,'flurry-group':165,'flurry-ten':1329,smoke:310,'ref-shadow-kill':90,'ref-ult':166,roll:70,dashstab:95,'light-group':185,'light-twenty':735,'light-versus':225,'light-rage':16,'light-night':16,'light-held':212,'smoke-range':285,'smoke-stabs':145,'smoke-repeat':1190,'smoke-walk':280,'smoke-boundary':239,'smoke-hud':269,'smoke-inside':277,'smoke-motion':318,'smoke-exterior':158,'smoke-combo-centre':181,'smoke-combo-outer':181,'smoke-centre':181,'smoke-outer':181,'smoke-height':60,'smoke-enemies':170,'smoke-cluster':314,'smoke-sand':314,'smoke-stack':100};

for(const view of ['front','side','back'])for(const cancel of ['roll','hurt'])lengths['flurry-'+view+'-'+cancel]=110;
for(const view of ['front','side','back','oblique'])for(const tier of ['half','full'])lengths['flurry-'+view+'-'+tier]=tier==='half'?34:94;

function setup(name) {
  ART.init();
  const light=name.startsWith('light'), flurry=name==='flurry-hit', smoke=name.startsWith('smoke');
  const range=['smoke-range','smoke-height','smoke-enemies'].includes(name), stabs=name==='smoke-stabs', inside=name==='smoke-inside';
  const shadow=name==='ref-shadow-kill', ult=name==='ref-ult';
  const combo=name.startsWith('smoke-combo-'), outer=name.endsWith('-outer');
  const heroAudit=combo || name==='smoke-centre'||name==='smoke-outer';
  const group=['light-group','light-twenty'].includes(name);
  const coords=name==='flurry-group'?[[.5,0],[.10,.60],[.10,-.60]]:name==='smoke-sand'?[[-5.85,-.65]]:name==='smoke-stack'?[[0,0],[0,0],[0,0],[0,0]]:name==='smoke-cluster' ? [[-1.28,-.86],[-.10,-1.55],[1.08,-.90],[1.95,-1.65],[-6.4,-4.8]] : combo ? (outer?[[5.2,.4],[5.1,-1.1]]:[[.4,0],[-1.1,-.1]]) : heroAudit ? [[name==='smoke-outer'?4.9:1.6,-1.8]] : group ? [[.45,0],[1.4,1.2],[1.5,-1.18]] : ult ? [[-2.7,.7],[2.7,-2.7],[-2.3,-3.9],[3.7,2.3]] :
    (name==='smoke-boundary'||name==='smoke-motion') ? [] : range ? [[-2.4,1.8],[3,-4],[4.8,3.6],[-6.4,-4.8]] : inside ? [[-3.90,2.25],[3.8,2.45]] : stabs ? [[-2.65,.2],[3.9,-.6]] :
    smoke ? [[2.9,0],[-2.4,-1.5],[1.2,-2.8],[-1.5,2.2]] :
    shadow ? [[-1,0]] : ['light-whiff','light-night','light-rage'].includes(name) ? [] : [[.5,0]];
  const chargeView=/^flurry-(front|side|back|oblique)-(half|full|roll|hurt)$/.exec(name);
  const aim=chargeView?{front:Math.PI/2,side:0,back:-Math.PI/2,oblique:Math.PI/6}[chargeView[1]]:0;
  if(chargeView)coords[0]=[-1.2+6*Math.cos(aim),6*Math.sin(aim)];
  const foes=coords.map(([x,z])=>({x,z,face:Math.PI,hp:shadow||stabs||inside?16:name==='light-versus'?88:name==='flurry-ten'||group?1800:400}));
  if(name==='light-night')setLook(4);
  ART.reset({rage:name==='light-rage',px:ult||shadow?-5.6:smoke?0:-1.2,pz:ult||shadow?.7:0,qi:100,enemies:foes});
  foes.forEach((d,i)=>Object.assign(enemies[i],d,{maxHp:d.hp,stun:name==='smoke'?0:group?2:12,vx:0,vz:0}));
  if(name==='smoke-cluster')foes.forEach((_,i)=>{enemies[i].face=[.22,.65,2.75,2.18,0][i];});
  if(['smoke-hud','smoke-enemies','smoke-cluster','smoke-sand','smoke-stack'].includes(name))for(const e of enemies){e.mark=3;e.markT=8;}
  P.qi=100;if(chargeView)P.aim=aim;
  let f=-18;
  const casts=[],hits=[],judgments=[];
  const move=beginMove, strike=doHits, applyHit=hitEnemy;
  beginMove=function(n,...args){move.call(this,n,...args);casts.push({f,n});};
  doHits=function(a){judgments.push(f);return strike.call(this,a);};
  hitEnemy=function(e,a,...args){
    const start=sI, hp=e.hp;
    const result=applyHit.call(this,e,a,...args);
    hits.push({f,id:enemies.indexOf(e),n:a.name,hp:hp-e.hp,start,end:sI});
    return result;
  };
  const blindLayer=()=>scene.getObjectByName('fx:shadow/smoke-signs');
  const bodies=foes.map((_,i)=>enemies[i].body.children.find(m=>m.visible && m.isMesh && m.geometry.attributes.color));
  const allBlades=[TR.mesh,...scene.children.filter(m=>m.name==='fx:styles/slash')];
  if(shadow||ult) for(const key of ['ink','light','live-edge','rage-core','radiance'])
    allBlades.push(scene.getObjectByName('fx:shadow/'+key));
  const basicBlade=scene.getObjectByName('fx:shadow/basic-blade');
  if(basicBlade)allBlades.push(basicBlade);
  const changed=(a,b,i)=>Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>24;
  function without(nodes) {
    const saved=nodes.map(m=>[m,m.visible]);
    try {for(const [m] of saved)m.visible=false;return ART.grab().data;}
    finally {for(const [m,v] of saved)m.visible=v;}
  }
  function luminance(a,i){
    const lin=c=>{c/=255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);};
    return .2126*lin(a[i])+.7152*lin(a[i+1])+.0722*lin(a[i+2]);
  }
  const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  // Compare the boundary of each visible moon against its own skinned tip.
  const left=HEROES.nin.root.getObjectByName('BladeL'), leftRest=left.userData.tipRest;
  const leftPoint=new T.Vector3(leftRest[0],leftRest[2],-leftRest[1]);
  let leftIndex=0, nearest=Infinity;
  for(let i=0;i<left.geometry.attributes.position.count;i++){
    const v=new T.Vector3().fromBufferAttribute(left.geometry.attributes.position,i);
    const d=v.distanceToSquared(leftPoint);if(d<nearest){nearest=d;leftIndex=i;}
  }
  function moonGaps(){
    if(!basicBlade?.visible)return [];
    const geo=basicBlade.geometry,count=geo.drawRange.count;
    const bg=without([basicBlade]), leftTip=left.localToWorld(left.boneTransform(leftIndex,new T.Vector3())).toArray();
    const gaps=[];
    try{
      for(const [i,world] of [STYLE_API.weaponTip(),leftTip].entries()){
        const xy=ART.S.toScreen(...world).map((v,i)=>v*(i?600:960));
        geo.setDrawRange(i*count/2,count/2);
        const image=ART.grab().data;
        let nearest=Infinity;
        for(let j=0;j<image.length;j+=4)if(changed(bg,image,j)){
          if(j>=3840 && j<image.length-3840 && j%3840>0 && j%3840<3836 &&
            changed(bg,image,j-4) && changed(bg,image,j+4) &&
            changed(bg,image,j-3840) && changed(bg,image,j+3840))continue;
          const dx=j/4%960+.5-xy[0],dy=Math.floor(j/3840)+.5-xy[1];
          nearest=Math.min(nearest,dx*dx+dy*dy);
        }
        gaps.push(Number.isFinite(nearest)?Math.sqrt(nearest):null);
      }
    }finally{geo.setDrawRange(0,count);}
    return gaps;
  }
  function oldParts(){
    const strokes=allBlades.slice(1,4);
    const groups={complete:[],flash:[],geometry:strokes, base:[strokes[0]], vermilion:[strokes[1]],
      edge:[strokes[2]], backarc:enemies.map(e=>e.bk), fan:[TR.mesh], sparks:sparks.map(q=>q.m), rings:rings.filter(q=>q.m.position.y<.1).map(q=>q.m),
      contact:rings.filter(q=>q.m.position.y>=.1).map(q=>q.m),
      dust:dusts.map(q=>q.m)};
    const result={};
    const flashed=[];
    for(const e of enemies)e.root.traverse(m=>{
      if(m.isMesh && m.material===M.flash && m.userData.mat)flashed.push(m);
    });
    for(const [key,objects] of Object.entries(groups)){
      const isolate=key!=='complete' && key!=='flash';
      if(isolate)for(const m of flashed)m.material=m.userData.mat;
      const active=objects.filter(m=>m.visible && m.layers.mask);
      if(key!=='complete'){
        ART.S.hide('fx,backarc');
        for(const m of active)m.visible=true;
      }
      try{ART.grab();result[key]=ART.cv.toDataURL('image/png').split(',')[1];}
      finally{if(key!=='complete')ART.S.restore();if(isolate)for(const m of flashed)m.material=M.flash;}
    }
    return result;
  }
  // Count actual smoke meshes (including merged character surfaces) and the
  // offscreen warning stencil. Other simultaneously active attacks stay separate.
  let smokeDraws=0;
  if(heroAudit){
    const volume=scene.getObjectByName('fx:shadow/smoke-volume');
    const render=renderer.renderBufferDirect;
    renderer.renderBufferDirect=function(camera,sceneArg,geometry,material,object,group){
      const target=renderer.getRenderTarget();
      if(target?.texture===volume.material.uniforms.smokeMask.value ||
         object.name.startsWith('fx:shadow/smoke-') || object.parent?.name==='fx:shadow/smoke-rim')smokeDraws++;
      return render.apply(this,arguments);
    };
  }
  let heldSince=-99, warningMeasured=false;
  window.sample=(frame, saveImage, pixels, tips, parts, timing)=>{
    f=frame; window.fixedTime=(frame+80)*1000/60;
    // The enemy at eight metres approaches after the cast and starts its own charge.
    if(range && f===61){enemies[3].stun=0;enemies[3].cd=0;}
    if(name==='smoke-repeat' && (f===300||f===600||f===900))P.cd[1]=0;
    if(name==='smoke-walk' && f===35)keys.KeyD=1;
    if(name==='smoke-walk' && f===118){keys.KeyD=0;keys.KeyA=1;}
    if(name==='smoke-walk' && f===212)keys.KeyA=0;
    if(name==='smoke' && f===-15){
      const e=enemies[0];Object.assign(e,{state:'windup',stT:.55,la:Math.PI,face:Math.PI});attacker=e;
    }
    // light-held：模擬真人按鍵，按下後第 8 格才放開（其餘場景同一格放開）。
    if(name==='light-held' && P.holding && f>=heldSince+8)attackUp();
    if(light && f>=0 && casts.length<(name==='light-twenty'?20:4) && (!casts.length||!P.atk) && !P.holding){attackDown(null);if(name==='light-held')heldSince=f;else attackUp();}
    if(name==='flurry-ten' && f>=0 && f%134===0){
      // Alternate the target's approach so ten full knockbacks fit the arena.
      const side=(f/134)%2===0?1:-1,enemy=enemies[0];
      const hp=enemy.hp;
      resetEnemy(enemy,P.x+side*1.7,P.z,false);
      Object.assign(enemy,{hp,maxHp:1800,face:side>0?Math.PI:0,stun:12,cd:99});
      P.aim=side>0?0:Math.PI;
    }
    const cancel=chargeView && ['hurt','roll'].includes(chargeView[2]) && f===60;
    if(cancel){
      if(!P.holding || P.chargeCue!==2 || !scene.getObjectByName('fx:flurry/charge-glow').visible)throw Error('取消前未滿蓄');
      if(chargeView[2]==='roll')dodgeDown();
      else contact(enemies[0]);
    }
    if(flurry && f===0)attackDown(null);
    if(flurry && f===75)attackUp();
    if(name==='light-versus' && f===153)skillDown(0);
    if((name==='roll' || name==='dashstab') && f===0)dodgeDown();
    if(name==='dashstab' && f===17){attackDown(null);attackUp();}


    if(heroAudit && f===1 && outer)P.x=5.2;
    // Cross during an active swing to exercise the independent fade of the body rim.
    if(name==='smoke-exterior' && f===65)P.x=12;
    const frozen=P.freeze>0;
    smokeDraws=0;renderer.info.autoReset=false;renderer.info.reset();
    ART.step(1/60,1);
    if(cancel && (!(chargeView[2]==='roll'?P.dodge:P.hurtT>0) || scene.getObjectByName('fx:flurry/charge-glow').visible))throw Error('取消未生效');
    const skip=window.sampleFrames && !window.sampleFrames.has(f);
    if(skip && !pixels){renderer.info.autoReset=true;return {row:null};}
    if(parts){renderer.info.autoReset=true;return {row:{f},panels:frame===105?oldParts():null};}
    if(tips && chargeView){
      renderer.info.autoReset=true;
      const offhand=left.localToWorld(left.boneTransform(leftIndex,new T.Vector3()));
      const blades=[STYLE_API.weaponTip(),offhand.toArray()].map(t=>ART.screenOf(...t));
      return {row:{f,blades}};
    }
    const full=ART.grab().data, calls=renderer.info.render.calls,smokeSubmissions=smokeDraws;
    renderer.info.autoReset=true;
    // Even an unrecorded pixel frame must advance the same render history.
    if(skip)return {row:null};
    if(window.sampleSmokeAction)return window.sampleSmokeAction(f,full);
    if(tips)return {row:{f,gaps:moonGaps()}};
    const img=saveImage ? ART.cv.toDataURL('image/jpeg',.95).split(',')[1] : null;
    if(pixels){
      const png=ART.cv.toDataURL('image/png').split(',')[1];
      const e=enemies[0];
      return {png,img,row:saveImage?{f,center:ART.screenOf(P.x,1,P.z),enemyScreen:ART.screenOf(e.x,e.y+.85,e.z)}:null};
    }
    if(window.chargeOnly && chargeView){
      const row={f,center:ART.screenOf(P.x,1,P.z),charge:P.chargeCue,holding:P.holding};
      if(f>=0 && name.endsWith('-full'))row.pulse=window.sampleBladePulse(!!window.measureChargeFringe);
      return {row,img};
    }
    if(['smoke-cluster','smoke-sand','smoke-stack'].includes(name)){
      if(window.motionSample)return {...window.motionSample(f),img};
      const signs=blindLayer();
      const row={f,foes:foes.map((_,i)=>{
        const head=bodies[i].localToWorld(new T.Vector3(.616,.76,.239));
        return {eye:ART.screenOf(head.x,head.y,head.z),blind:enemies[i].blind};
      })};
      let panels;
      if(window.auditBlindIcons && signs.geometry.type==='PlaneGeometry'){
        const iconProof=window.auditBlindIcons(f,signs,full);
        row.icons=iconProof.row;panels=iconProof.panels;
      }
      if(signs.isInstancedMesh)row.marked=signs.visible?signs.count:0;
      if(f===60 && window.blindAudit && signs.isInstancedMesh){
        // Rasterize each real body separately to locate pixels shared by two
        // silhouettes. Compare the composed scene with just the shell indices off.
        const target=new T.WebGLRenderTarget(960,600);
        const mask=new Uint8Array(960*600),rgba=new Uint8Array(960*600*4);
        const flat=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide});
        const copy=new T.Mesh(bodies[0].geometry,flat);
        copy.matrixAutoUpdate=false;copy.frustumCulled=false;
        const previous=renderer.getRenderTarget(),colour=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
        try{
          renderer.setRenderTarget(target);renderer.setClearColor(0,0);
          for(const body of bodies){
            copy.matrixWorld.copy(body.matrixWorld);
            renderer.clear();renderer.render(copy,cam);renderer.readRenderTargetPixels(target,0,0,960,600,rgba);
            for(let j=0;j<mask.length;j++)if(rgba[j*4+3]>240)mask[(599-Math.floor(j/960))*960+j%960]++;
          }
        }finally{
          renderer.setRenderTarget(previous);renderer.setClearColor(colour,alpha);
          target.dispose();flat.dispose();
        }
        const geo=scene.getObjectByName('fx:shadow/smoke-beasts').geometry;
        const range={...geo.drawRange};
        try{
          geo.setDrawRange(0,geo.index.count/2);
          const off=ART.grab().data;
          let interior=0,painted=0;
          for(let j=961;j<mask.length-961;j++){
            if([0,1,-1,960,-960].some(d=>mask[j+d]<2))continue;
            interior++;if(changed(full,off,4*j))painted++;
          }
          row.overlap={interior,painted};
        }finally{geo.setDrawRange(range.start,range.count);}
      }
      if(f===60 && signs.visible){
        const old=signs.visible;
        try{signs.visible=false;ART.grab();panels={...panels,unmarked:ART.cv.toDataURL('image/png').split(',')[1]};}
        finally{signs.visible=old;}
      }
      return {row,img,panels};
    }
    if(timing)return {row:{f,calls,smokeDraws:smokeSubmissions},img};
    if(name==='smoke-motion')return {...window.motionSample(f),img};
    if(name==='smoke-exterior'){
      const light=basicBlade.material.uniforms.smokeLight,actual=light.value;
      const outside=Math.hypot(P.x-SMOKE.x,P.z-SMOKE.z)>=6.5;
      let altered=0;
      if(outside && basicBlade.visible){
        try{
          light.value=0;const clearEdge=ART.grab().data;
          for(let i=0;i<full.length;i++)if(full[i]!==clearEdge[i])altered++;
        }finally{light.value=actual;}
      }
      return {row:{f,outside,active:basicBlade.visible,strength:actual,altered}};
    }
    const tip=STYLE_API.weaponTip(), screen=ART.S.toScreen(...tip).map((v,i)=>v*(i?600:960));
    const blades=allBlades.filter(m=>m.visible && m.layers.mask && m.material.opacity!==0);
    const noBlade=blades.length ? without(blades) : full;

    // Same pose, material, camera and D scene dimming. Remove transient attack objects
    // and the actual white hit skin for the reference render. Preserve HUD and warnings.
    const skins=[];
    for(const e of enemies)e.root.traverse(m=>{
      if(m.isMesh && (m.material===M.flash || m.material.userData.flurrySweep) && m.userData.mat){
        skins.push([m,m.material]);m.material=m.userData.mat;
      }
    });
    const originals=[];
    if(window.baseDaggers)for(const [m,mat] of window.baseDaggers){originals.push([m,m.material]);m.material=mat;}
    ART.S.hide('fx');const bare=ART.grab().data;ART.S.restore();
    ART.S.hide('fx,hero');const noHero=ART.grab().data;ART.S.restore();
    for(const [m,mat] of [...skins,...originals])m.material=mat;
    let area=0,body=0,over=0,white=0,knife=0,dist2=Infinity;
    const mask=noBlade!==full ? new Uint8Array(960*600) : null;
    for(let i=0;i<full.length;i+=4){
      const fx=changed(full,bare,i),hero=changed(bare,noHero,i);
      area+=Number(fx);body+=Number(hero);over+=Number(fx&&hero);
      white+=Number(full[i]>235 && full[i+1]>235 && full[i+2]>235);
      if(noBlade!==full && changed(full,noBlade,i)){
        mask[i/4]=1;knife++;
      }
    }
    // Four-neighbour boundary of the visible pixels, in display-pixel coordinates.
    if(knife)for(let j=0;j<mask.length;j++){
      if(!mask[j] || (mask[j-1] && mask[j+1] && mask[j-960] && mask[j+960] && j%960!==0 && j%960!==959))continue;
      const dx=j%960+.5-screen[0],dy=Math.floor(j/960)+.5-screen[1];
      dist2=Math.min(dist2,dx*dx+dy*dy);
    }
    const e=enemies[0],a=P.atk, heroTip=[tip[0]-P.x,tip[1],tip[2]-P.z];
    const row={f,center:ART.screenOf(P.x,1.0,P.z),resources:[renderer.info.memory.geometries,renderer.info.memory.textures],area,body,over,white,calls,knife,dist:knife?Math.sqrt(dist2):null,
      tip:heroTip,screen,phase:a?atkP(a):null,move:a?.name||null,cast:casts.length,
      slashLayers:allBlades.slice(1,4).filter(m=>m.visible && m.material.opacity>0).length,legacyTrail:TR.mesh.visible,
      frozen,whiteBodies:bodies.map((b,i)=>enemies[i].root.visible && b.material===M.flash),
      sparks:hits.map(h=>{let n=0;for(let j=h.start;j<h.end;j++)if(j>=sI-sparks.length&&sparks[j%sparks.length].m.visible)n++;return n;}),
      target:[e.x,e.y,e.z],blind:e.blind,tele:e.tele.visible,charge:P.chargeCue,
      smoke:smokeM.visible?smokeM.material.opacity:0,dim:GRADE.uniforms.ultDim.value};
    if(name.startsWith('flurry-')){
      row.face=P.aim;
      if(window.sampleBladePulse && chargeView && f>=0)row.pulse=window.sampleBladePulse(!!window.measureChargeFringe);
      row.holding=P.holding;row.tier=a?.tier;row.hitN=a?.hitN;
      row.enemyScreen=ART.screenOf(e.x,e.y+.85,e.z);
      const mesh=k=>scene.getObjectByName('fx:shadow/'+k);
      row.halfBodies=bodies.map(b=>Boolean(b.material.userData.flurrySweep));
      row.moon=a?.name==='flurry' && Boolean(basicBlade?.visible);
      const impacts=mesh('flurry-impacts');
      row.impacts=impacts?.geometry.drawRange.count||0;
      if(window.auditFlurryInk && a?.name==='flurry'){
        const right=HEROES.nin.root.getObjectByName('BladeR');
        ART.S.hide('fx');
        try{
          const steel=ART.grab().data,empty=without([right]);
          let pixels=0;
          for(let y=Math.max(0,Math.floor(screen[1]-40));y<Math.min(600,screen[1]+40);y++)
            for(let x=Math.max(0,Math.floor(screen[0]-40));x<Math.min(960,screen[0]+40);x++)
              pixels+=Number(changed(steel,empty,4*(960*y+x)));
          row.weaponPixels=pixels;
        }finally{ART.S.restore();}
      }
      if(window.auditFlurryInk && impacts?.visible){
        const hidden=without([impacts]);let pixels=0,peak=0;
        for(let i=0;i<full.length;i+=4){
          pixels+=Number(changed(full,hidden,i));
          peak=Math.max(peak,Math.abs(full[i]-hidden[i])+Math.abs(full[i+1]-hidden[i+1])+Math.abs(full[i+2]-hidden[i+2]));
        }
        if(!window.scarProbe && hits.at(-1)?.f===f && document.querySelector('#flurryFx').value==='1'){
          const geo=impacts.geometry,count=geo.drawRange.count;
          const project=i=>ART.S.toScreen(...new T.Vector3().fromBufferAttribute(geo.attributes.position,i).toArray()).map((v,k)=>v*(k?600:960));
          const [x0,y0]=project(0),[x1,y1]=project(1);
          const angle=Math.atan2(y1-y0,x1-x0),c=Math.cos(angle),s=Math.sin(angle);
          let min=Infinity,max=-Infinity,lo=Infinity,hi=-Infinity;
          try{
            geo.setDrawRange(0,12);const stroke=ART.grab().data;
            for(let i=0;i<stroke.length;i+=4)if(changed(stroke,hidden,i)){
              const x=i/4%960,y=Math.floor(i/3840),u=x*c+y*s,v=y*c-x*s;
              min=Math.min(min,u);max=Math.max(max,u);lo=Math.min(lo,v);hi=Math.max(hi,v);
            }
          }finally{geo.setDrawRange(0,count);}
          // Recolour the visible body without moving it or removing its ground shadow.
          // Low-luminance ID colours also avoid bloom expanding the silhouette.
          const body=bodies[0],saved=body.material;
          const beforeRandom=Math.random;
          let flat;
          try{Math.random=rng(507);flat=new T.MeshBasicMaterial({color:0x000000});}
          finally{Math.random=beforeRandom;}
          let left=960,right=0;
          ART.S.hide('fx');
          try{
            body.material=flat;const dark=ART.grab().data;
            flat.color.setHex(0x507050);const light=ART.grab().data;
            for(let i=0;i<dark.length;i+=4)if(changed(dark,light,i)){
              const x=i/4%960;left=Math.min(left,x);right=Math.max(right,x);
            }
          }finally{body.material=saved;ART.S.restore();flat.dispose();}
          row.stroke={length:max-min+1,width:hi-lo+1,enemyWidth:right-left+1,angle:angle*180/Math.PI};
        }
        if(window.scarProbe)row.scars=window.scarProbe(hits.at(-1)?.f===f || hits.at(-1)?.f===f-2,bodies[0],window.auditFlurryInk==='visible');
        row.impactPixels=pixels;row.impactPeakDelta=peak;
      }
      row.opacity=Array.from({length:row.impacts/6},(_,i)=>impacts.geometry.attributes.tint.getW(i*4));
      row.sparkAlpha=hits.map(h=>{
        let alpha=0;
        for(let j=Math.max(h.start,sI-sparks.length);j<h.end;j++){
          const m=sparks[j%sparks.length].m;
          if(m.visible && m.layers.test(cam.layers))alpha=Math.max(alpha,m.material.opacity);
        }
        return alpha;
      });
      row.ground=mesh('flurry-ground')?.geometry.drawRange.count||0;
      row.floorRing=rings.some(q=>q.m.visible && q.m.layers.mask && q.size===1.2 && q.m.position.y===.06);
    }
    if(smoke){
      row.foes=foes.map((_,i)=>{const enemy=enemies[i];return {x:enemy.x,z:enemy.z,blind:enemy.blind,state:enemy.state,
        warn:enemy.matKey==='warn',dead:!!enemy.dead,screen:ART.screenOf(enemy.x,1,enemy.z)};});
      row.ground=[[0,0],[1,0],[0,1]].map(([x,z])=>ART.S.toScreen(SMOKE.x+x,.03,SMOKE.z+z).map((v,i)=>v*(i?600:960)));
      const signs=blindLayer();
      if(signs?.isInstancedMesh)row.markedBodies=signs.visible?signs.count:0;
      else row.signQuads=signs?.visible?signs.geometry.drawRange.count/6:0;
      row.back=NIN.back;row.smokeTime=SMOKE.t;row.player=[P.x,P.z];
      if(stabs || inside || name==='smoke-walk'){
        const smokeOnly=['smoke-wash','smoke-signs','smoke-puffs','smoke-volume','smoke-rim','smoke-beasts'].map(k=>scene.getObjectByName('fx:shadow/'+k)).filter(m=>m?.visible);
        const cleared=smokeOnly.length?without(smokeOnly):full;
        let changedBody=0;
        row.smokeArea=0;
        if(smokeOnly.length)for(let i=0;i<full.length;i+=4){
          if(!changed(full,cleared,i))continue;
          row.smokeArea++;
          if(changed(bare,noHero,i))changedBody++;
        }
        row.smokeHero=changedBody/body;
      }
    }
    if(heroAudit && f===59){
      const shape=new Uint8Array(960*600),panels={};
      const parts=[];
      HEROES.nin.root.traverse(node=>{if(node.isSkinnedMesh)parts.push(node);});
      ART.S.hide('fx');
      let skinOff;
      try{skinOff=without(parts);}finally{ART.S.restore();}
      for(let j=0;j<shape.length;j++)shape[j]=Number(changed(bare,skinOff,4*j));
      const [cx,cy]=row.center;
      const shot=ART.grab().data,ratios=[];
      for(let y=Math.max(5,cy-100);y<Math.min(595,cy+75);y++)for(let x=Math.max(5,cx-100);x<Math.min(955,cx+100);x++){
        const j=y*960+x;
        if(!shape[j])continue;
        for(const step of [-1,1,-960,960]){
          if(shape[j+step]||!shape[j-3*step]||shape[j+3*step])continue;
          ratios.push(contrast(luminance(shot,4*(j-3*step)),luminance(shot,4*(j+3*step))));
        }
      }
      ratios.sort((a,b)=>a-b);
      row.heroContrast=ratios[Math.floor(ratios.length/2)];
      panels.hero=ART.cv.toDataURL('image/png').split(',')[1];
      return {row,img,panels};
    }
    if(name==='smoke' && f>=0 && f<=23){
      const puff=scene.getObjectByName('fx:shadow/smoke-puffs');
      if(puff?.visible){
        const geo=puff.geometry, count=geo.drawRange.count;
        const tint=geo.getAttribute('tint');
        let plumeStart=count/6;
        while(plumeStart>0 && tint.getX((plumeStart-1)*4)===1)plumeStart--;
        row.interruptQuads=count/6-plumeStart;
        if(row.interruptQuads){
          // Remove just the interrupted charge's plumes, retaining the ordinary cast.
          let clear;
          try{geo.setDrawRange(0,count-row.interruptQuads*6);clear=ART.grab().data;}
          finally{geo.setDrawRange(0,count);}
          let top=600,bottom=-1,head=600,foot=-1;
          for(let i=0;i<full.length;i+=4){
            const y=Math.floor(i/3840);
            if(changed(full,clear,i)){top=Math.min(top,y);bottom=Math.max(bottom,y);}
            if(changed(bare,noHero,i)){head=Math.min(head,y);foot=Math.max(foot,y);}
          }
          row.interruptHeight=[Math.max(0,bottom-top+1),foot-head+1];
        }
      }
    }
    if(smoke){
      const rim=scene.getObjectByName('fx:shadow/smoke-rim');
      row.rim=Boolean(rim?.visible);
      if(inside || heroAudit)row.clearance=rim?.visible ? rim.userData.strength ?? rim.children[0].material.opacity/.94 : 0;
      if(heroAudit){row.rolling=Boolean(P.dodge);row.smokeDraws=smokeSubmissions;}
      if(inside || heroAudit)row.hands=['L','R'].map(side=>{
        const bone=HEROES.nin.root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName('DEF-hand.'+side));
        const pos=bone.getWorldPosition(new THREE.Vector3());
        return ART.screenOf(pos.x,pos.y,pos.z);
      });
    }
    // One terminal calibration frame. Isolate each puff at its actual pose
    // against the same scene, then read its opacity from an ungraded buffer.
    if(name==='smoke-height' && f===60){
      const wall=scene.getObjectByName('fx:shadow/smoke-volume');
      const puff=wall || scene.getObjectByName('fx:shadow/smoke-puffs');
      const geo=puff.geometry, count=geo.drawRange.count;
      const bg=without([puff]), size={w:960,h:600};
      const target=new THREE.WebGLRenderTarget(size.w,size.h);
      const saveTarget=renderer.getRenderTarget(), colour=renderer.getClearColor(new THREE.Color()), alpha=renderer.getClearAlpha();
      const rgba=new Uint8Array(size.w*size.h*4);
      const heightBox=(on)=>{
        let l=size.w,r=-1,t=size.h,b=-1,n=0;
        for(let i=0;i<full.length;i+=4)if(on(i)){
          const x=(i/4)%size.w,y=Math.floor(i/(size.w*4));
          l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);n++;
        }
        return {l,r,t,b,n,height:n?b-t+1:0};
      };
      row.heroBox=heightBox(i=>changed(bare,noHero,i));
      row.columns=[];
      try{
        const quadsPerColumn=wall ? (wall.userData.quadsPerColumn || (LOWQ?1:2)) : 1;
        for(let i=0;i<count/6;i+=quadsPerColumn){
          geo.setDrawRange(6*i,6*quadsPerColumn);
          const shot=ART.grab().data;
          const box=heightBox(j=>changed(shot,bg,j));
          renderer.setRenderTarget(target);renderer.setClearColor(0,0);
          renderer.clear();renderer.render(puff,cam);
          renderer.readRenderTargetPixels(target,0,0,size.w,size.h,rgba);
          let peak=0;
          for(let j=3;j<rgba.length;j+=4)peak=Math.max(peak,rgba[j]);
          renderer.setRenderTarget(saveTarget);renderer.setClearColor(colour,alpha);
          row.columns.push({...box,index:i,outer:wall?geo.getAttribute('tint').getZ(i*4)>.5:i%4===3,thread:wall && geo.getAttribute('tint').getZ(i*4)<0,peak:peak/255});
        }
      }finally{
        geo.setDrawRange(0,count);renderer.setRenderTarget(saveTarget);
        renderer.setClearColor(colour,alpha);target.dispose();
      }
    }
    if(range && f===60){
      const arc=enemies[0].bk;
      const hidden=without([arc]);
      ART.S.hide('fx');const base=without([arc]);ART.S.restore();
      let clean=0,retained=0;
      for(let i=0;i<full.length;i+=4)if(changed(bare,base,i)){
        clean++;retained+=Number(changed(full,hidden,i));
      }
      row.backArc={gold:arc.material===BK_MAT[1],pixels:clean,retained};
    }
    if(name==='smoke-enemies' && f===60){
      const clouds=['smoke-wash','smoke-puffs','smoke-volume','smoke-rim','smoke-beasts']
        .map(k=>scene.getObjectByName('fx:shadow/'+k)).filter(m=>m?.visible);
      const signs=blindLayer();
      const clean=without(clouds), noSigns=without([...clouds,signs]);
      row.readability=[];
      for(const [id,foe] of row.foes.entries()){
        const e=enemies[id],historical=without([...clouds,e.body]);
        // Removing a mesh also removes its cast shadow. Freeze the real shadow map
        // for the second pair so the outline contains the boar itself only.
        const cleanBody=without(clouds), update=renderer.shadowMap.autoUpdate;
        let noBody;
        try{renderer.shadowMap.autoUpdate=false;noBody=without([...clouds,e.body]);}
        finally{renderer.shadowMap.autoUpdate=update;}
        const noBars=without([...clouds,e.bars]),noJewels=without([...clouds,...e.mk]);
        const [cx,cy]=foe.screen, shape=new Uint8Array(960*600);
        const marks=[0,0],bars=[0,0],jewels=[0,0],exactChanges=[0,0,0];
        for(let y=Math.max(0,cy-127);y<Math.min(600,cy+75);y++){
          for(let x=Math.max(0,cx-99);x<Math.min(960,cx+100);x++){
            const j=y*960+x,i=j*4;
            shape[j]=Number(changed(cleanBody,noBody,i))+2*Number(changed(clean,historical,i));
            const altered=Number(changed(full,clean,i));
            const exact=Number(full[i]!==clean[i] || full[i+1]!==clean[i+1] || full[i+2]!==clean[i+2]);
            for(const [off,sum,slot] of [[noSigns,marks,0],[noBars,bars,1],[noJewels,jewels,2]]){
              if(changed(clean,off,i)){sum[0]+=altered;sum[1]++;exactChanges[slot]+=exact;}
            }
          }
        }
        // Contrast across the actual body outline: sample 3 px to each side
        // of the edge to avoid anti-aliasing. Exclude overlapping HUD strokes.
        const contour=bit=>{
          const values=[];
          for(let y=Math.max(5,cy-74);y<Math.min(595,cy+67);y++)for(let x=Math.max(5,cx-83);x<Math.min(955,cx+84);x++){
            const j=y*960+x;
            if(!(shape[j]&bit))continue;
            for(const step of [-1,1,-960,960]){
              if((shape[j+step]&bit)||!(shape[j-3*step]&bit)||(shape[j+3*step]&bit))continue;
              const i=4*(j-3*step),o=4*(j+3*step);
              if(changed(clean,noSigns,o)||changed(clean,noBars,o))continue;
              values.push(contrast(luminance(full,i),luminance(full,o)));
            }
          }
          values.sort((a,b)=>a-b);
          return {n:values.length,median:values[Math.floor(values.length/2)]};
        };
        const bodyEdge=contour(1), withShadow=contour(2);
        row.readability.push({id,blind:foe.blind>0,edges:bodyEdge.n,contrast:bodyEdge.median,
          withGroundShadow:withShadow.median,marks,bars,jewels,exactChanges});
      }
    }
    if(name==='smoke-hud' && f>=0){
      const signs=blindLayer(), noSigns=without([signs]);
      const bars=foes.map((_,i)=>enemies[i].bars);
      const jewels=foes.flatMap((_,i)=>enemies[i].mk);
      for(const [label,objects] of [['allHud',bars],['diamonds',jewels]]){
        const noHud=without(objects);
        let total=0,coloured=0;
        for(let i=0;i<full.length;i+=4)if(changed(full,noHud,i)){
          total++;coloured+=Number(changed(full,noSigns,i));
        }
        row[label]=[coloured,total];
      }
    }
    if((range && [15,60,180].includes(f)) || (name==='smoke-boundary' && f>=15)){
      const wash=scene.getObjectByName('fx:shadow/smoke-wash');
      if(wash?.visible){
        const puff=scene.getObjectByName('fx:shadow/smoke-puffs');
        const volume=scene.getObjectByName('fx:shadow/smoke-volume');
        const withoutWash=without([wash,puff,volume].filter(m=>m?.visible)), bins=Array(36).fill(0);
        const [o,x,z]=row.ground;
        const ux=x[0]-o[0],uy=x[1]-o[1],vx=z[0]-o[0],vy=z[1]-o[1],det=ux*vy-uy*vx;
        const sampleInterior=name==='smoke-boundary' && (f===60 || f===200);
        let rgb=0,visible=0,inside=0;
        const noColumns=sampleInterior && volume?.visible ? without([volume]) : null;
        const wallSamples=Array.from({length:36},()=>({total:0,smoke:0,columns:0}));
        for(let j=0;j<full.length;j+=4){
          const coloured=changed(full,withoutWash,j);
          if(!coloured && !sampleInterior)continue;
          const sx=(j/4)%960+.5-o[0],sy=Math.floor(j/3840)+.5-o[1];
          const wx=(sx*vy-sy*vx)/det,wz=(sy*ux-sx*uy)/det;
          const radius=Math.hypot(wx,wz);
          if(sampleInterior && radius>=1.5 && radius<=5.5){
            inside++;visible+=Number(coloured);
            rgb+=Math.abs(full[j]-withoutWash[j])+Math.abs(full[j+1]-withoutWash[j+1])+Math.abs(full[j+2]-withoutWash[j+2]);
          }
          const bin=Math.min(35,Math.floor((Math.atan2(wz,wx)+Math.PI)*36/(2*Math.PI)));
          if(sampleInterior && radius>=5.5 && radius<=6){
            const sector=wallSamples[bin];
            sector.total++;sector.smoke+=Number(coloured);
            if(noColumns && changed(full,noColumns,j))sector.columns++;
          }
          if(coloured)bins[bin]=Math.max(bins[bin],radius);
        }
        row.edgeBins=bins;
        if(sampleInterior)row.interior={pixels:inside,coloured:visible,meanRGB:rgb/inside,
          wallCoverage:wallSamples.map(v=>v.smoke/v.total),columnCoverage:wallSamples.map(v=>v.columns/v.total)};
      }
    }
    if(range && !warningMeasured && f>=170 && enemies[3].state==='windup' && enemies[3].matKey==='warn' && enemies[3].tele.material.opacity>.27){
      warningMeasured=true;
      // Paired pixels on the actual warning and red skin. Compare each with the
      // same background pixel, then repeat with FX hidden to quantify lost contrast.
      const attacker=enemies[3];
      let unprotected=null;
      if(name==='smoke-enemies'){
        const materials=['smoke-volume','smoke-wash','smoke-puffs'].map(n=>scene.getObjectByName('fx:shadow/'+n).material);
        const neutral=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
        const masks=materials.map(m=>m.uniforms.smokeMask.value);
        neutral.needsUpdate=true;
        try{
          materials.forEach(m=>m.uniforms.smokeMask.value=neutral);
          unprotected=ART.grab().data;
        }finally{
          materials.forEach((m,i)=>m.uniforms.smokeMask.value=masks[i]);neutral.dispose();
        }
      }
      for(const [key,node] of [['bar',attacker.tele],['skin',attacker.root]]){
        const off=without([node]);ART.S.hide('fx');const cleanOff=without([node]);ART.S.restore();
        let count=0,withInk=0,clean=0,delta=0,unguarded=0;
        for(let i=0;i<full.length;i+=4){
          if(!changed(bare,cleanOff,i) || (key==='skin' && bare[i]<bare[i+1]*1.35))continue;

          withInk+=contrast(luminance(full,i),luminance(off,i));
          clean+=contrast(luminance(bare,i),luminance(cleanOff,i));
          count++;delta+=Number(changed(full,bare,i));
          if(unprotected)unguarded+=Number(changed(unprotected,bare,i));
        }
        row[key+'Contrast']={count,withInk:withInk/count,clean:clean/count,changed:delta};
        if(unprotected)row[key+'Contrast'].unguarded=unguarded;
      }
    }
    if(smoke && [-1,0,24,120,250].includes(f)){
      for(const [key,nodes] of [['enemy',foes.map((_,i)=>enemies[i].root)],['bars',foes.map((_,i)=>enemies[i].bars)],['warning',[e.tele]]]){
        ART.S.hide('fx');const removed=without(nodes);ART.S.restore();
        let total=0,affected=0;
        for(let i=0;i<full.length;i+=4)if(changed(bare,removed,i)){total++;affected+=Number(changed(full,bare,i));}
        row[key]=[affected,total];
      }
    }
    return {row,img};
  };
  window.events=()=>({casts,hits,judgments});
}

(async()=>{
  const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try{
    for(const name of selection.length ? selection : Object.keys(lengths).slice(0,6)){
      assert(Object.hasOwn(lengths,name));const dir=path.resolve(scratch,name);
      fs.mkdirSync(dir,{recursive:true});
      const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
      await page.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.origin!=='http://baseline.test')return route.abort();
        const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
        if(!file.startsWith(path.join(root,'game')+path.sep))return route.abort();
        return route.fulfill({path:file});
      });
      await page.addInitScript(()=>{
        window.__manual=true;window.fixedTime=0;performance.now=()=>window.fixedTime;
        let seed=13042;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      });
      await page.goto('http://baseline.test/game/styles/blender/index.html'+(process.env.BASELINE_QUERY||''));
      await page.waitForSelector('#cast-ult');await page.addScriptTag({path:path.join(root,'game/artcheck/page-lib.js')});
      await page.evaluate(setup,name);
      await page.evaluate(()=>{window.baseDaggers=['BladeR','BladeL'].map(n=>{const m=HEROES.nin.root.getObjectByName(n);return [m,m.material];});});
      if(/^flurry-(front|side|back|oblique)-/.test(name) && await page.evaluate(()=>!!baseDaggers[0][0].geometry.attributes.bladeBevel))
        await page.evaluate(require('./flurry-blade-probe.cjs'));
      if((name==='smoke-motion' || process.env.BASELINE_SMOKE_FIELD) && (mode==='capture'||mode==='repeat'))await page.evaluate(require('./smoke-motion-probe.cjs'),Number(process.env.BASELINE_SMOKE_OVERSCAN || 1));
      if(['smoke-cluster','smoke-sand','smoke-stack'].includes(name))await page.evaluate(require('./smoke-icon-probe.cjs'));
      if(process.env.BASELINE_FLURRY_INK){
        await page.evaluate(setting=>window.auditFlurryInk=setting,process.env.BASELINE_FLURRY_INK);
        if(await page.evaluate(()=>!!baseDaggers[0][0].geometry.attributes.bladeBevel))
          await page.evaluate(require('./flurry-scars-probe.cjs'));
      }
      if(process.env.BASELINE_BLIND_AUDIT)await page.evaluate(()=>window.blindAudit=true);
      if(process.env.BASELINE_SMOKE_ACTION)await page.evaluate(require('./smoke-action-probe.cjs'),process.env.BASELINE_SMOKE_ACTION==='clear');
      if(process.env.BASELINE_AUDIT_RNG){
        await page.evaluate(()=>{
          const original=Math.random, sample=window.sample;
          const frames=[];
          let calls=0, digest=0;
          Math.random=function(){
            const value=original();calls++;digest=Math.imul(digest^(value*4294967296),16777619);
            return value;
          };
          window.sample=(...args)=>{
            calls=0;digest=0;const result=sample(...args);frames.push([args[0],calls,digest]);return result;
          };
          window.randomFrames=frames;
        });
      }
      if(process.env.BASELINE_CHARGE_ONLY)await page.evaluate(()=>window.chargeOnly=true);
      if(process.env.BASELINE_CHARGE_FRINGE)await page.evaluate(()=>window.measureChargeFringe=true);
      if(process.env.BASELINE_FRAMES)await page.evaluate(fs=>window.sampleFrames=new Set(fs),process.env.BASELINE_FRAMES.split(',').map(Number));
      const skillKey=name.startsWith('smoke')?'KeyQ':name==='ref-shadow-kill'?'KeyE':name==='ref-ult'?'KeyR':null;
      const rows=[],hashes=[];
      const pixelFilm=mode==='pixels' && !!process.env.BASELINE_PIXEL_FILM;
      for(let f=-18;f<=(mode==='parts'?105:lengths[name]);f++){
        if(name.startsWith('flurry-') && name!=='flurry-hit' && f>=0){
          const keyFrame=name==='flurry-ten'?f%134:f;
          if(keyFrame===0)await page.keyboard.down('KeyJ');
          if(keyFrame===(name.endsWith('-half')?30:name==='flurry-charge'?120:/^flurry-(front|side|back|oblique)-/.test(name)?90:60))await page.keyboard.up('KeyJ');
        }
        const recast=name==='smoke-repeat' && f>=300;
        const keyFrame=recast ? f%300 : f;
        if(name==='smoke-stabs' && [39,85].includes(f))await page.keyboard.down('KeyE');
        if(name==='smoke-stabs' && [47,93].includes(f))await page.keyboard.up('KeyE');
        if(skillKey && keyFrame===0)await page.keyboard.down(skillKey);
        if(skillKey && keyFrame===8)await page.keyboard.up(skillKey);
        if(name.endsWith('-centre')||name.endsWith('-outer')||name==='smoke-exterior'){
          for(const [key,start,end] of [['KeyJ',60,68],['KeyJ',86,94],['KeyJ',113,121],['KeyK',142,148],['KeyE',165,173]]){
            if(f===end)await page.keyboard.up(key);
            if(f===start)await page.keyboard.down(key);
          }
        }
        if(name==='smoke-inside'){
          for(const [key,start,end] of [['KeyW',4,20],['KeyJ',22,30],['KeyJ',43,51],['KeyJ',64,72],['KeyJ',85,93],
            ['KeyE',120,128],['KeyE',154,162],['KeyD',181,215],['KeyA',215,255]]){
            if(f===end)await page.keyboard.up(key);
            if(f===start)await page.keyboard.down(key);
          }
        }
        const timing=mode==='record-time', start=timing ? performance.now() : 0;
        const {row,img,png,panels}=await page.evaluate(args=>sample(...args),[f,mode==='capture'||timing||pixelFilm,mode==='pixels',mode==='tips',mode==='parts',timing]);
        if(panels)for(const [key,data] of Object.entries(panels))fs.writeFileSync(path.join(dir,key+'.png'),Buffer.from(data,'base64'));
        if(png)hashes.push(crypto.createHash('sha256').update(Buffer.from(png,'base64')).digest('hex'));
        if(row)rows.push(row);
        if(img)fs.writeFileSync(path.join(dir,'f'+String(f+18).padStart(4,'0')+'.jpg'),Buffer.from(img,'base64'));
        if(timing && row)row.captureMs=performance.now()-start;
        assert.deepEqual(errors,[]);
      }
      assert.deepEqual(errors,[]);
      const events=await page.evaluate(()=>events());
      if(process.env.BASELINE_AUDIT_RNG)fs.writeFileSync(path.join(dir,'rng.json'),JSON.stringify(await page.evaluate(()=>randomFrames)));
      if(pixelFilm)fs.writeFileSync(path.join(dir,'film.json'),JSON.stringify({...events,rows}));
      const record={...events,rows:mode==='pixels'?hashes:rows}, output=path.join(dir,mode==='pixels'?'pixels.json':mode==='tips'?'tips.json':'metrics.json');
      if(mode==='repeat'){
        const baseline=JSON.parse(fs.readFileSync(output));
        for(const key of ['center','resources'])if(!(key in baseline.rows[0]))for(const r of rows)delete r[key];
        assert.deepEqual(record,baseline);
      }
      else fs.writeFileSync(output,JSON.stringify(record));
      console.log(mode,name,events.casts,events.hits.map(h=>h.f),'last FX',rows.filter(r=>r.area>0).at(-1)?.f);
      await page.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
