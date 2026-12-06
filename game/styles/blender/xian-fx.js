// Xian-only presentation. The shared simulation remains the authority for contacts.
(function(root){
  const sat=x=>Math.max(0,Math.min(1,x)), mix=(a,b,t)=>a+(b-a)*t;
  function noise(n){const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);}
  function width(t,power=1.32){return Math.pow(1-sat(t),power)*(.86+.13*Math.sin(t*19)+.035*Math.sin(t*57))*(.62+.38*sat(t/.055));}
  function arc(t){const a=.10+3.04*sat(t);return [1.55+1.37*Math.sin(a),2.4*Math.cos(a)];}
  function rainSeed(n){return {height:2.25+noise(n+11)*1.7,dx:(noise(n+29)-.5)*1.7,
    dz:(noise(n+47)-.5)*1.3,lean:(noise(n+53)-.5)*.55,phase:noise(n+71)};}
  function ghostIndex(aim){return ((Math.round((aim-Math.PI/2)/(Math.PI/4))%8)+8)%8;}
  const math={sat,mix,noise,width,arc,rainSeed,ghostIndex};
  root.XianFxMath=math;if(typeof module!=='undefined')module.exports=math;
})(globalThis);

async function installXianFx(){
  const legacy=new URLSearchParams(location.search).get('xianfx')==='0';
  if(legacy)return {mode:'legacy',bodyPresence:()=>1,reset(){},afterPose(){},suppress:fn=>fn(),onMerge(){},onRainCue(){},onRain(){},
    state:()=>({mode:'legacy',drawCalls:0,triangles:0,textures:0})};
  const image=new Image();image.src='assets/xian_fx.png';await image.decode();
  // Three creates random UUIDs. Construction must not shift the combat RNG.
  const saved=Math.random;Math.random=rng(0x781a);
  try{return bindXianFx(image);}finally{Math.random=saved;}
}

function bindXianFx(image){
  const F=XianFxMath, ink=[.055,.125,.137], wash=[.09,.25,.25], jade=[.49,.84,.77];
  const capacity=1536,geometry=new T.BufferGeometry();
  const attr=n=>new T.BufferAttribute(new Float32Array(capacity*4*n),n).setUsage(T.DynamicDrawUsage);
  const pos=attr(3),uv=attr(2),tint=attr(4),indices=[];
  geometry.setAttribute('position',pos);geometry.setAttribute('uv',uv);geometry.setAttribute('tint',tint);
  for(let i=0;i<capacity*4;i+=4)indices.push(i,i+1,i+2,i+2,i+1,i+3);
  geometry.setIndex(indices);geometry.setDrawRange(0,0);
  const atlas=new T.Texture(image);atlas.needsUpdate=true;atlas.generateMipmaps=false;atlas.minFilter=T.LinearFilter;
  const material=new T.ShaderMaterial({uniforms:{atlas:{value:atlas}},transparent:true,
    side:T.DoubleSide,depthWrite:false,depthTest:true,
    vertexShader:`attribute vec4 tint; varying vec4 dye; varying vec2 st;
      void main(){dye=tint;st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D atlas;varying vec4 dye;varying vec2 st;
      void main(){float a=texture2D(atlas,st).a*dye.a;if(a<.003)discard;gl_FragColor=vec4(dye.rgb,a);}`});
  const mesh=new T.Mesh(geometry,material);mesh.name='Xian ink brush batch';mesh.frustumCulled=false;mesh.renderOrder=32;scene.add(mesh);
  const tile=(x,y,w,h)=>[(x+.5)/1024,1-(y+h-.5)/1024,(w-1)/1024,(h-1)/1024];
  const brush=tile(0,512,1024,128),ringBrush=tile(0,896,1024,128),blade=tile(0,640,128,256),bloom=tile(128,640,256,256),dot=tile(384,640,128,128);
  const ghosts=Array.from({length:8},(_,i)=>tile(i%4*256,Math.floor(i/4)*256,256,256));
  const impacts=Array.from({length:24},()=>({on:false}));
  const paths=Array.from({length:4},()=>({on:false}));
  const falls=RAIN.drops.map(()=>({on:false,was:false,t:0}));
  const right=new T.Vector3(),up=new T.Vector3(),swordPoint=new T.Vector3();
  let clock=0,frame=0,quads=0,overflow=0,peakQuads=0,stampId=0,dropId=0,mask=0;
  let rainStart=-99,rainCue=-99,mergeAt=-99,rainOrigin=[0,0],attackDraw=null,visible=true,lastHero=heroKey;
  const events=[],flashes=new Map();
  // Match FX05: one full exposure, then 53% on the cut-facing half only.
  // These clones replace an existing body draw, adding no texture or draw call.
  const flashSkins=new Map(enemies.map(enemy=>{
    const body=enemy.body.children.find(o=>o.visible&&o.isMesh&&o.geometry.attributes.color);
    const material=body.material.clone(),plane={value:new T.Vector3()};
    material.userData.xianHalfFlash=true;
    material.onBeforeCompile=shader=>{
      shader.uniforms.xianCutPlane=plane;
      shader.vertexShader='varying vec2 xianCutView;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nxianCutView=mvPosition.xy;');
      shader.fragmentShader='varying vec2 xianCutView;uniform vec3 xianCutPlane;\n'+shader.fragmentShader.replace('#include <dithering_fragment>',
        '#include <dithering_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.),.53*smoothstep(-.12,.10,dot(xianCutPlane.xy,xianCutView)+xianCutPlane.z));');
    };
    material.customProgramCacheKey=()=> 'xian-half-flash';
    return [enemy,{body,material,plane}];
  }));
  const flashAnchor=new T.Vector3(),flashDirection=new T.Vector3();
  function restoreSkin(enemy){setMat(enemy,enemy.matKey==='flash'?null:M[enemy.matKey]||null);}
  function paintFlashes(){
    for(const [enemy,f]of flashes){
      if(f.first===null)f.first=frame;
      const age=frame-f.first;restoreSkin(enemy);
      if(age===0)setMat(enemy,M.flash);
      else if(age===1){
        const skin=flashSkins.get(enemy);
        flashDirection.set(Math.cos(f.angle),0,Math.sin(f.angle)).transformDirection(cam.matrixWorldInverse);
        const len=Math.hypot(flashDirection.x,flashDirection.y)||1,dx=flashDirection.x/len,dy=flashDirection.y/len;
        flashAnchor.set(enemy.x,enemy.y+.78,enemy.z).applyMatrix4(cam.matrixWorldInverse);
        skin.plane.value.set(dx,dy,-dx*flashAnchor.x-dy*flashAnchor.y);skin.body.material=skin.material;
      }
      if(age>=8&&enemy.flash<=0)flashes.delete(enemy);
    }
  }
  function event(type,detail){events.push({type,time:clock,actorTime:P.time,...detail});if(events.length>400)events.shift();}
  function suppress(fn){mask++;try{return fn();}finally{mask--;}}
  const enabled=()=>heroKey==='xian';
  // Invoke the original emitters, including their RNG, then suppress only those
  // emissions replaced by this kit. Other heroes and enemy warning rings survive.
  const oldRing=ring,oldSpark=spark;
  ring=function(...args){const i=rI;const value=oldRing(...args);if(enabled()&&mask)rings[i%rings.length].m.visible=false;return value;};
  spark=function(...args){const i=sI;const value=oldSpark(...args);if(enabled()&&mask)sparks[i%sparks.length].m.visible=false;return value;};
  function impact(x,z,size,kind){
    const item=impacts.find(p=>!p.on)||impacts.reduce((a,b)=>a.at<b.at?a:b);
    Object.assign(item,{on:true,x,z,size,kind,at:clock,seed:++stampId});
    event('impact',{x,z,size,kind});
  }
  const oldHit=hitEnemy;
  hitEnemy=function(e,a,ang){
    if(!enabled())return oldHit(e,a,ang);
    const result=suppress(()=>oldHit(e,a,ang)),previous=flashes.get(e);
    // A burst cannot restart an active exposure. Six clear frames separate
    // flashes on the same target, even when rain and another skill overlap.
    if(!previous||frame-(previous.first??previous.requested)>=8)
      flashes.set(e,{first:null,requested:frame,angle:ang});
    if(!['rain','rainEnd'].includes(a.m.name))impact(e.x,e.z,a.m.name==='merge'?1.6:a.m.heavy?2.8:2.4,a.m.name||a.name||'sword');
    return result;
  };
  const oldCircle=hitCircle;
  hitCircle=function(x,z,r,st,o){
    const n=oldCircle(x,z,r,st,o);
    if(enabled()&&['rain','rainEnd'].includes(st.name)){
      impact(x,z,st.name==='rainEnd'?5.5:1.45,st.name);
      event('contact',{kind:st.name,x,z,r,hits:n});
    }
    return n;
  };
  const oldHits=doHits;
  doHits=function(a){
    if(!enabled())return oldHits(a);
    if(a.name!=='wave'){
      const remote=a.name.startsWith('cmd')||a.name==='swArray';
      attackDraw={name:a.name,kind:XianMotion.attackClip(a.name),at:clock,aim:P.aim,
        x:remote?SW.x:P.x,z:remote?SW.z:P.z,remote,seed:++stampId};
      event('stroke',{kind:attackDraw.kind,name:a.name,x:attackDraw.x,z:attackDraw.z,contact:a.t});
    }
    return suppress(()=>oldHits(a));
  };
  const oldKits=updateKits;
  updateKits=function(dt){
    if(!enabled()){oldKits(dt);return;}
    clock+=dt;frame++;
    if(RAIN.t>0||falls.some(f=>f.was))suppress(()=>oldKits(dt));else oldKits(dt);
    for(let i=0;i<falls.length;i++){
      const d=RAIN.drops[i],f=falls[i];
      if(d.on&&(!f.was||d.t<f.t)){
        Object.assign(f,{on:true,at:clock-d.t,x:d.x,z:d.z,seed:F.rainSeed(++dropId),id:dropId});
        event('drop',{x:d.x,z:d.z,...f.seed,id:dropId});
      }
      f.was=d.on;f.t=d.t;if(!d.on)f.on=false;
      d.m.visible=false;
    }
  };
  function quad(corners,cell,color,alpha,u0=0,u1=1){
    if(alpha<=.002)return;
    if(quads>=capacity){overflow++;return;}
    const i=quads++*4;
    for(let j=0;j<4;j++){
      pos.setXYZ(i+j,...corners[j]);tint.setXYZW(i+j,...color,alpha);
      uv.setXY(i+j,cell[0]+cell[2]*(j%2?u1:u0),cell[1]+cell[3]*(j>=2?1:0));
    }
  }
  function stamp(cell,c,w,h,color,alpha,angle=0,ground=false){
    const cs=Math.cos(angle),sn=Math.sin(angle);
    const r=ground?[cs,0,sn]:[right.x*cs+up.x*sn,right.y*cs+up.y*sn,right.z*cs+up.z*sn];
    const u=ground?[-sn,0,cs]:[up.x*cs-right.x*sn,up.y*cs-right.y*sn,up.z*cs-right.z*sn];
    quad([[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>c.map((v,k)=>v+r[k]*a*w*.5+u[k]*b*h*.5)),cell,color,alpha);
  }
  // Ribbon UVs travel along the brush. Ink's irregular breadth is geometry,
  // and dry white channels are alpha holes; the jade spine is a separate thin pass.
  function ribbon(points,width,color,alpha,spine=false,cell=brush,power=1.32){
    const n=points.length-1;
    for(let i=0;i<n;i++){
      const a=points[i],b=points[i+1],dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1;
      const wa=width*(spine?F.width(i/n,power)*.65+.15:F.width(i/n,power))*.5;
      const wb=width*(spine?F.width((i+1)/n,power)*.65+.15:F.width((i+1)/n,power))*.5;
      quad([[a[0]-dz/l*wa,a[1],a[2]+dx/l*wa],[b[0]-dz/l*wb,b[1],b[2]+dx/l*wb],
        [a[0]+dz/l*wa,a[1],a[2]-dx/l*wa],[b[0]+dz/l*wb,b[1],b[2]-dx/l*wb]],cell,color,alpha,i/n,(i+1)/n);
    }
  }
  function stroke(points,width,alpha){ribbon(points,width,ink,alpha);ribbon(points.map(p=>[p[0],p[1]+.018,p[2]]),.052,jade,alpha*.95,true);}
  function dots(points,seed,alpha,width){
    const n=LOWQ?8:18;
    for(let i=0;i<n;i++){
      const t=F.noise(seed*91+i*3),j=Math.min(points.length-1,Math.floor(t*points.length)),p=points[j];
      const dx=(F.noise(seed+i*7)-.5)*width*1.8,dz=(F.noise(seed+i*13)-.5)*width*1.8;
      const s=.045+F.noise(seed+i*17)*.10;
      stamp(dot,[p[0]+dx,p[1]-.02,p[2]+dz],s,s,ink,alpha*(.4+.6*t),i);
    }
  }
  function linePoints(a,b,n){return Array.from({length:n+1},(_,i)=>a.map((v,k)=>F.mix(v,b[k],i/n)));}
  function world(x,z,aim,forward,side,y){return [x+Math.cos(aim)*forward-Math.sin(aim)*side,y,z+Math.sin(aim)*forward+Math.cos(aim)*side];}
  function arcPoints(x,z,aim,remote,u=1){const n=LOWQ?18:32,scale=remote?.75:1;
    return Array.from({length:n+1},(_,i)=>{const p=F.arc(i/n*u);return world(x,z,aim,(p[0]-(remote?1.55:0))*scale,p[1]*scale,1.05);});}
  function brokenRing(x,z,r,alpha,width=.085){
    const n=LOWQ?32:56,pts=[];
    for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;pts.push([x+Math.cos(a)*r,.07,z+Math.sin(a)*r]);}
    for(let i=0;i<4;i++)ribbon(pts.slice(Math.floor(i*n/4),Math.floor((i+.82)*n/4)+1),width,wash,alpha,false,ringBrush,.72);
  }
  function swordGlyph(tip,seed,alpha){
    const axis=[seed.dx*.32+.12,1,seed.dz*.25],l=Math.hypot(...axis);for(let k=0;k<3;k++)axis[k]/=l;
    const w=[right.x,right.y,right.z],c=tip.map((v,k)=>v+axis[k]*.58);
    quad([[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>c.map((v,k)=>v+w[k]*a*.23+axis[k]*b*.62)),blade,ink,alpha);
    const top=tip.map((v,k)=>v+axis[k]*1.05),bot=tip.map((v,k)=>v+axis[k]*.09);
    const narrow=.018;
    quad([bot.map((v,k)=>v-w[k]*narrow),bot.map((v,k)=>v+w[k]*narrow),top.map((v,k)=>v-w[k]*narrow),top.map((v,k)=>v+w[k]*narrow)],brush,jade,alpha*.85);
  }
  function drawRain(){
    if(RAIN.t<=0&&clock-rainCue<.55){
      const u=F.sat((clock-rainCue)/.53);
      brokenRing(rainOrigin[0],rainOrigin[1],5.5*(.84+.16*u),.08+.13*u,.065);
    }
    if(RAIN.t>0){
      const age=clock-rainStart,targets=enemies.filter(e=>!e.dead&&Math.hypot(e.x-P.x,e.z-P.z)<10);
      brokenRing(P.x,P.z,5.5,.17,.06);
      // Eight staggered, spatially distributed reserves. Only simulation drops
      // descend and hit; these are gathering sword shadows, not extra damage.
      for(let i=0;i<8;i++){
        const s=F.rainSeed(i+101),e=targets[i%targets.length];
        const a=i*2.4,x=(e?e.x:rainOrigin[0]+Math.cos(a)*3)+s.dx,z=(e?e.z:rainOrigin[1]+Math.sin(a)*2)+s.dz;
        const drift=(age*.85+s.phase)%1;
        const fade=F.sat((age-s.phase*.28)/.22)*F.sat(RAIN.t/.25)*(.65+.22*Math.sin(drift*Math.PI)**2);
        swordGlyph([x+s.dx*drift*.18,s.height-drift*.7,z+s.dz*drift*.18],s,fade);
      }
    }
    for(const f of falls)if(f.on){
      const t=F.sat((clock-f.at)/.14),s=f.seed,tip=[f.x+s.dx*(1-t),F.mix(s.height,.15,t),f.z+s.dz*(1-t)];
      brokenRing(f.x,f.z,1.3,.22,.045);
      // The trailing brush has varied length and angle; no common top baseline.
      const tail=[tip[0]+s.dx*.38,tip[1]+.65+s.phase*.55,tip[2]+s.dz*.38];
      const r=[right.x*.10,right.y*.10,right.z*.10];
      quad([tip.map((p,k)=>p-r[k]),tail.map((p,k)=>p-r[k]*.2),tip.map((p,k)=>p+r[k]),tail.map((p,k)=>p+r[k]*.2)],brush,wash,.25);
      swordGlyph(tip,s,.95);
    }
  }
  function drawImpacts(){
    for(const p of impacts)if(p.on){
      const age=clock-p.at,life=p.kind==='rainEnd'?.7:.52;
      if(age>life){p.on=false;continue;}
      const fade=F.sat((life-age)/.3),grow=.65+.35*F.sat(age/.09);
      if(p.kind==='rainEnd'){
        brokenRing(p.x,p.z,p.size*(.82+.18*F.sat(age/.12)),fade*.65,.22);
        continue;
      }
      stamp(bloom,[p.x,.065,p.z],p.size*1.45*grow,p.size*1.45*grow,ink,.72*fade,p.seed,true);
      if(p.kind==='rain')brokenRing(p.x,p.z,Math.min(1.3,age*11+.4),fade*.36,.09);
      stamp(bloom,[p.x,.9,p.z+.65],p.size*grow,p.size*.72*grow,ink,.8*fade,p.seed*.73);
      for(let i=0;i<(LOWQ?5:11);i++){
        const a=F.noise(p.seed*7+i)*Math.PI*2,r=(.25+age*2.4)*(.5+F.noise(p.seed+i*3));
        const size=.045+F.noise(p.seed+i*11)*.085;
        stamp(dot,[p.x+Math.cos(a)*r,.8+age*1.2-age*age*4,p.z+Math.sin(a)*r],size,size,ink,fade*.8,a);
      }
    }
  }
  function drawPaths(){
    for(const p of paths)if(p.on){
      const age=clock-p.at;if(age>.48){p.on=false;continue;}
      const fade=F.sat((.48-age)/.32),pts=linePoints([p.x,.85,p.z],[p.ex,.85,p.ez],LOWQ?16:28);
      stroke(pts,1.12,fade*.88);dots(pts,p.seed,fade,1.12);
      stamp(ghosts[F.ghostIndex(p.aim)],[p.x,1,p.z],3,3,wash,.52*F.sat((.35-age)/.35));
    }
  }
  function drawAttack(){
    const a=attackDraw;if(!a)return;
    const age=clock-a.at;if(age>.28){attackDraw=null;return;}
    const fade=F.sat((.28-age)/.18),u=F.sat(.36+age/.09);let pts;
    if(a.kind==='sweep')pts=arcPoints(a.x,a.z,a.aim,a.remote,u);
    else{
      const start=a.remote?-.9:.78,end=a.remote?1.8:a.name==='finisher'?3.4:3.1;
      pts=linePoints(world(a.x,a.z,a.aim,start,0,1.15),world(a.x,a.z,a.aim,F.mix(start,end,u),0,1.15),LOWQ?12:22);
    }
    stroke(pts,a.kind==='sweep'?.94:.72,fade*.94);dots(pts,a.seed,fade,a.kind==='sweep'?.8:.62);
    const tip=pts[pts.length-1];swordPoint.set(...tip);
    return {point:swordPoint,weight:F.sat((.24-age)/.08),aim:a.aim};
  }
  function drawProjectiles(){
    for(const p of PJ)if(p.on){
      const pts=linePoints([p.x-p.dx*1.9,1.02,p.z-p.dz*1.9],[p.x+p.dx*.35,1.02,p.z+p.dz*.35],LOWQ?10:16);
      if(p.kind==='wave'){
        // The charged projectile retains its original trajectory/collision width.
        const a=Math.atan2(p.dz,p.dx),arc=[];
        for(let i=0;i<=20;i++){const t=i/20,side=F.mix(-1.6,1.6,t);arc.push(world(p.x,p.z,a,.5*(1-(side/1.6)**2),side,1.02));}
        stroke(arc,.38,.83);dots(arc,57,.65,.3);
      }else stroke(pts,.23,.8);
    }
  }
  const api={mode:'ink',events,mesh,
    bodyPresence:()=>.12+.88*F.sat((clock-mergeAt)/.12),
    get visible(){return visible;},set visible(value){visible=!!value;mesh.visible=visible&&enabled()&&quads>0;},
    suppress,
    onMerge(origin,end,aim){
      const p=paths.find(p=>!p.on)||paths[0];
      Object.assign(p,{on:true,at:clock,x:origin.x,z:origin.z,ex:end.x,ez:end.z,aim,seed:++stampId});
      mergeAt=clock;attackDraw=null;event('merge',{origin,end,aim});
    },
    onRainCue(){rainCue=clock;rainOrigin=[P.x,P.z];event('rain-cue',{});},
    onRain(){rainStart=clock;rainOrigin=[P.x,P.z];event('rain-start',{});},
    reset(){
      for(const enemy of flashes.keys())setMat(enemy,M[enemy.matKey]||null);
      for(const p of [...impacts,...paths,...falls])p.on=false;
      for(const f of falls){f.was=false;f.t=0;}
      attackDraw=null;rainStart=rainCue=mergeAt=-99;clock=frame=0;stampId=dropId=0;quads=peakQuads=overflow=0;events.length=0;flashes.clear();mesh.visible=false;
      geometry.setDrawRange(0,0);
    },
    afterPose(){
      if(!enabled()){if(lastHero==='xian')api.reset();lastHero=heroKey;mesh.visible=false;return;}
      lastHero=heroKey;quads=0;
      cam.updateMatrixWorld();right.setFromMatrixColumn(cam.matrixWorld,0);up.setFromMatrixColumn(cam.matrixWorld,1);
      paintFlashes();
      drawImpacts();drawRain();drawPaths();drawProjectiles();const sword=drawAttack();
      peakQuads=Math.max(peakQuads,quads);geometry.setDrawRange(0,quads*6);
      for(const a of [pos,uv,tint]){a.updateRange.offset=0;a.updateRange.count=quads*4*a.itemSize;a.needsUpdate=true;}
      mesh.visible=visible&&quads>0;return sword;
    },
    state:()=>({mode:'ink',clock,quads,triangles:quads*2,peakTriangles:peakQuads*2,
      drawCalls:mesh.visible?1:0,textures:1,textureSize:[1024,1024],geometryCapacity:capacity*2,
      impacts:impacts.filter(p=>p.on).length,paths:paths.filter(p=>p.on).length,
      falling:falls.filter(f=>f.on).length,reserves:RAIN.t>0?8:0,overflow,
      pools:{impacts:24,paths:4,falls:8},stroke:attackDraw?.kind||null})
  };
  return api;
}
