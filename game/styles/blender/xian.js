// Loaded only for ?hero=xian. Reviewed cloth motion is baked in the asset.
function installXian(gltf,bytes,fx){
  const hero=HEROES.xian,model=gltf.scene,style=hero.style;
  hero.body.visible=false;hero.root.add(model);model.rotation.y=Math.PI/2;
  const sword=model.getObjectByName('FlyingSword'),meshes=[];
  const presence={value:1};
  model.traverse(o=>{if(o.isMesh){o.frustumCulled=false;meshes.push(o);}});
  // Match bindFerryman: encode glTF linear lighting into the ink stage's paper
  // palette before its common grade. Without this, warm skin turns orange.
  for(const mat of new Set(meshes.map(m=>m.material))){
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      shader.uniforms.xianPresence=presence;
      shader.fragmentShader='uniform float xianPresence;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <encodings_fragment>',
        `if(xianPresence<1. && fract(sin(dot(floor(gl_FragCoord.xy/2.),vec2(12.9898,78.233)))*43758.5453)>xianPresence)discard;
         gl_FragColor = LinearTosRGB(gl_FragColor);`);
    };
    mat.customProgramCacheKey=()=>key+':xian-paper-srgb-merge';
    mat.needsUpdate=true;
  }
  // A feathered halo follows the authored sword, replacing the legacy solid box.
  const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=64;
  const glowContext=glowCanvas.getContext('2d'),gradient=glowContext.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'rgba(145,221,209,.42)');
  gradient.addColorStop(.35,'rgba(145,221,209,.13)');
  gradient.addColorStop(1,'rgba(145,221,209,0)');
  glowContext.fillStyle=gradient;glowContext.fillRect(0,0,64,64);
  const halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(glowCanvas),
    transparent:true,opacity:.3,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
  halo.name='Xian sword soft halo';halo.scale.set(.7,.7,1);
  const swordBox=new T.Box3();sword.traverse(o=>{if(o.isMesh){o.geometry.computeBoundingBox();swordBox.union(o.geometry.boundingBox);}});
  swordBox.getCenter(halo.position);sword.add(halo);
  const mixer=new T.AnimationMixer(model),actions=new Map(gltf.animations.map(clip=>{
    const a=mixer.clipAction(clip);a.play();a.paused=true;a.enabled=false;return[clip.name,a];
  }));
  const speed=XianMotion.speedFrom(new URLSearchParams(location.search).get('xianspeed'));
  style.speed=speed;
  // Only Xian's contact clocks change; damage, range, Q and K displacement stay intact.
  for(const name of ['light','finisher','cmd1','cmd3','wave','swArray'])
    style.mv[name]={...style.mv[name],su:.4,ac:.06,rc:.34,chain:.68,maxL:0,noTrail:1};
  for(const name of ['light2','cmd2'])
    style.mv[name]={...style.mv[name],su:.43,ac:.13,rc:.44,chain:.85,maxL:0,noTrail:1};
  let cue=null,serial=0,pending=[],phase=0,lastTime=P.time,lastX=P.x,lastZ=P.z;
  let active=null,activeTime=0,blendAge=0,outgoing=[],wasMode='';
  let chargeStarted=null,walkMode=speed<=.7?'distance':'glide';
  const durations=Object.fromEntries(gltf.animations.map(c=>[c.name,c.duration]));
  const events=[];
  function record(type,detail={}){events.push({type,time:P.time,...detail});if(events.length>200)events.shift();}
  function start(name,extra={}){cue={name,start:P.time,id:++serial,...extra};record('animation',{name});}
  function schedule(delay,fn){pending.push({at:P.time+delay,fn});}
  const api=STYLE_API.xian={
    model:'xian_x1_v3',bytes,clips:[...actions.keys()],durations,fx,presence,
    bones:meshes.find(m=>m.isSkinnedMesh).skeleton.bones.length,
    triangles:meshes.reduce((n,m)=>n+(m.geometry.index||m.geometry.attributes.position).count/3,0),
    drawCalls:meshes.length,effectDrawCalls:fx.mode==='ink'?2:1,runtimeSprings:false,speed,preview:null,events,
    state:()=>({clip:active,time:activeTime,walkPhase:phase,walkMode,speed,hover:model.position.y,
      sword:sword.getWorldPosition(new T.Vector3()).toArray(),swordCount:model.visible&&sword.visible?1:0,
      pending:pending.length,cue:cue?.name,holding:P.holding,rain:RAIN.t,out:SW.out,mode:SW.mode,fx:fx.state()}),
    reset(){cue=null;pending=[];phase=0;chargeStarted=null;active=null;outgoing=[];
      lastTime=P.time;lastX=P.x;lastZ=P.z;wasMode=SW.mode;
      for(const a of actions.values()){a.enabled=false;a.weight=0;}events.length=0;fx.reset();}
  };
  const oldReset=STYLE_API.resetFx;
  STYLE_API.resetFx=function(){oldReset();api.reset();};
  const oldTick=style.tick;
  style.tick=function(dt){
    if(oldTick)oldTick(dt);
    const due=pending.filter(p=>p.at<=P.time+1e-7);pending=pending.filter(p=>p.at>P.time+1e-7);
    for(const p of due)p.fn();
  };
  const oldDown=attackDown,oldUp=attackUp,oldBegin=beginMove,oldDodge=startDodge;
  attackDown=function(aim){
    if(heroKey!=='xian')return oldDown(aim);
    ensureAudio();P.holding=true;P.holdT=0;P.chargeCue=0;bufAim=aim==null?null:aim;
    // Tap is resolved on key-up; holding does not fire an unsolicited first attack.
  };
  attackUp=function(){
    if(heroKey!=='xian')return oldUp();
    if(!P.holding)return;
    const held=P.holdT;P.holding=false;P.holdT=0;chargeLight.intensity=0;chargeStarted=null;
    if(held>=.4){
      const tier=held>=.9?2:1;start('charge_exit');P.lock=Math.max(P.lock,.3);
      schedule(.3,()=>{if(heroKey==='xian')beginMove(SW.out?'swArray':'wave',tier);});
    }else{buffer=.32;bufKind='combo';}
  };
  beginMove=function(name,tier){
    oldBegin(name,tier);
    if(heroKey==='xian'){
      const clip=XianMotion.attackClip(name),timing=XianMotion.timings[clip],a=P.atk;
      a.su=timing.contact;a.ac=clip==='sweep'?.13:.06;a.rc=timing.end-a.su-a.ac;
      a.dur=timing.end;a.chainT=clip==='sweep'?.85:.68;P.comboT=a.dur+.55;
      chargeStarted=null;start(clip,{attack:a});
    }
  };
  startDodge=function(){
    oldDodge();if(heroKey==='xian'&&P.dodge){chargeStarted=null;start('brush');record('blink',{x:P.x,z:P.z});}
  };
  const oldSword=style.skills[0].use,oldRain=style.ult.use,oldMerge=style.skills[1].use;
  style.skills[1].use=function(){
    if(fx.mode==='legacy')return oldMerge();
    const origin={x:P.x,z:P.z},aim=P.aim;
    const result=fx.suppress(()=>oldMerge());
    // Q's displacement and damage have already happened in this same call.
    // Its anticipation survives at the origin as the brow-finger silhouette;
    // the destination starts at the transform key, without delaying controls.
    chargeStarted=null;start('merge',{offset:.22});
    fx.onMerge(origin,{x:P.x,z:P.z},aim);
    record('merge',{origin,end:{x:P.x,z:P.z},offset:.22});return result;
  };
  style.skills[0].use=function(){
    if(!SW.out){
      start('point',{launch:true});P.lock=Math.max(P.lock,.4);
      schedule(.4,()=>{if(heroKey==='xian'&&!SW.out){oldSword();record('sword-launch');}});
    }else if(SW.mode!=='ret'){
      const remoteStart=sword.getWorldPosition(new T.Vector3());oldSword();start('recall',{remoteStart});
    }
  };
  style.ult.use=function(){
    start('rain');fx.onRainCue();P.lock=Math.max(P.lock,.53);const started=P.time;
    schedule(.53,()=>{if(heroKey==='xian'){oldRain();fx.onRain();record('rain-start',{clipTime:P.time-started});}});
  };
  function sample(name,time,dt){
    if(name!==active){
      outgoing=[...actions.values()].filter(a=>a.enabled&&a.weight>0).map(a=>[a,a.weight]);
      active=name;blendAge=0;actions.get(name).enabled=true;
    }
    blendAge+=dt;const w=outgoing.length?Math.min(1,blendAge/.09):1;
    for(const [a,weight] of outgoing){if(a!==actions.get(name)){a.weight=weight*(1-w);a.enabled=w<1;}}
    if(w===1)outgoing=[];
    const a=actions.get(name);a.enabled=true;a.weight=w;activeTime=Math.max(0,Math.min(time,durations[name]));a.time=activeTime;
    mixer.update(0);
  }
  const paint=pose;
  pose=function(dt){
    paint(dt);
    if(heroKey!=='xian'){model.visible=false;api.reset();fx.afterPose();return;}
    model.visible=true;hero.body.visible=false;SC.mesh.visible=false;CP.mesh.visible=false;SW.mesh.visible=false;TR.mesh.visible=false;
    presence.value=fx.bodyPresence();
    // Keep projectile lifetimes/hit sets; only the old fly/wave boxes are hidden.
    for(const p of PJ)p.mesh.visible=false;
    let step=Math.max(0,Math.min(.05,P.time-lastTime));
    const distance=Math.hypot(P.x-lastX,P.z-lastZ),teleport=distance>2||P.time<lastTime;
    if(teleport){phase=0;step=0;}
    if(SW.out&&SW.mode==='ret'&&wasMode!=='ret'&&cue?.name!=='recall')
      start('recall',{remoteStart:sword.getWorldPosition(new T.Vector3())});
    if(P.holding&&P.holdT>=.25&&!P.atk&&!P.dodge&&P.lock<=0&&chargeStarted===null){chargeStarted=P.time;cue=null;}
    let name='idle',time=P.time%durations.idle;
    if(chargeStarted!==null&&P.holding){
      const t=P.time-chargeStarted;name=t<.3?'charge_enter':'charge_loop';time=t<.3?t:(t-.3)%2;
    }else if(cue){
      const t=P.time-cue.start+(cue.offset||0),end=XianMotion.timings[cue.name]?.end??durations[cue.name];
      if(t>=durations[cue.name]||(P.moving>.05&&t>=end)){cue=null;}
      else{name=cue.name;time=t;}
    }
    if(!cue&&chargeStarted===null&&P.moving>.05&&!P.dodge){
      const walk=XianMotion.locomotion(phase,teleport?0:distance,step,speed);phase=walk.phase;walkMode=walk.mode;name=walk.clip;time=phase*1.4;
    }
    if(api.preview){name=api.preview.clip;time=(api.preview.phase??0)*durations[name];}
    sample(name,time,step);
    model.position.y=walkMode==='glide'&&name==='walk_glide'?.04:0;
    model.updateMatrixWorld(true);
    const authored=sword.getWorldPosition(new T.Vector3());let world=authored;
    const t=cue?P.time-cue.start:0;
    if(cue?.name==='recall'&&cue.remoteStart){
      const u=Math.min(1,t/.48),e=u*u*(3-2*u);world=cue.remoteStart.clone().lerp(authored,e);
    }else if(SW.out&&name!=='rain'&&!name.startsWith('charge')){
      const remote=new T.Vector3(SW.x,1.15,SW.z);
      const blend=cue?.launch?Math.max(0,Math.min(1,(t-.4)/.15)):1;
      world=authored.clone().lerp(remote,blend);
    }
    const stroke=fx.afterPose();
    if(stroke&&name!=='rain'&&name!=='merge')world=world.clone().lerp(stroke.point,stroke.weight);
    sword.position.copy(sword.parent.worldToLocal(world));sword.visible=true;
    model.updateMatrixWorld(true);
    for(const m of meshes)if(m.skeleton)m.skeleton.update();
    lastTime=P.time;lastX=P.x;lastZ=P.z;wasMode=SW.mode;
  };
}
