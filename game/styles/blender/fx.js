// Element switches affect rendering only. The cast, hit and pose clocks keep running.
const shadowElements = [
  ['echoes','① 殘影'], ['cuts','② 殘影補刀斬線'], ['trail','③ 刀尖軌跡'],
  ['cross','④ 十字斬殺'], ['mist','⑤ 血霧'], ['veil','⑥ 暗場'], ['rim','⑦ 暗場白亮邊']
];
const shadowParts = (() => {
  const ids = (QP.get('fxparts') ?? '1,2,3,4').split(',');
  const parts = Object.fromEntries(shadowElements.map(([key], i) =>
    [key, ids.includes(String(i+1)) || QP.get('fxparts') === 'all']));
  parts.kill = QP.get('fxkill') === 'white' ? 'white' : 'red';
  parts.length = QP.get('fxlen') === 'short' ? 'short' : 'long';
  return parts;
})();

// Keep D's published element IDs in shared play URLs.
const ultElements = [
  ['veil','暗場',6], ['crowd','額外殘影',15], ['attackPoses','殘影出刀動作',16],
  ['tips','刀尖軌跡',17], ['blood','噴血',18], ['salvo','終結重現',19]
];
const ultDefault=ultElements.map(([, ,id])=>id).join(',');
const requestedParts=QP.get('ultparts') ?? ultDefault;
const ultParts=Object.fromEntries(ultElements.map(([key, ,id])=>
  [key,requestedParts==='all' || requestedParts.split(',').includes(String(id))]));
ultParts.gold=requestedParts==='all' || requestedParts.split(',').includes('8');
let crowdLimit=[2,3,4].includes(Number(QP.get('ultshadows'))) ? Number(QP.get('ultshadows')) : 3;
let crowdEnding=QP.get('ultend')==='slash' ? 'slash' : 'flash';
// UVs are bottom-left origin. Replacing the smoke sheet only needs this table.
const smokePuffSheet = {file:'smoke_puffs.webp', cells:[
  [0,.5,.5,.5], [.5,.5,.5,.5], [0,0,.5,.5], [.5,0,.5,.5]
]};
// Shadow Strike is presented after the shared simulation and the GLB pose have run.
async function installShadowFx(poseOutline, gltf) {
  const names = ['trace_02', 'trace_06', 'dirt_01', 'scratch_01', 'slash_03', 'dirt_03', 'slash_02', 'trace_01', 'spark_07', 'spark_02', 'star_04', 'scorch_02', 'frost_arc', 'shard', 'bloom_ink', 'dry_brush'];
  const packed = JSON.parse(document.getElementById('shadow-images')?.textContent || '{}');
  const files = [...names.map(name => name + '.png'), 'smoke_flow.webp', smokePuffSheet.file];
  const images = await Promise.all(files.map(async file => {
    const img = new Image();
    img.src = packed[file] || 'assets/fx/' + file;
    await img.decode();
    return img;
  }));
  // Three r128 assigns random UUIDs. Keep synchronous construction off the combat RNG.
  const saved = Math.random;
  Math.random = rng(0x5101);
  try { bindShadowFx(names, images, poseOutline, gltf); } finally { Math.random = saved; }
}

function bindShadowFx(names, images, poseOutline, gltf) {
  // Allocate the optional experiment only after the existing pools are built.
  let tjsShadow = null;
  // Pack the decoded stamps onto a single GPU texture. A transparent gutter
  // separates cells. No strokes are drawn into this canvas.
  const sheet = document.createElement('canvas');
  sheet.width = 1024; sheet.height = 1024;
  const ctx = sheet.getContext('2d'), tiles = {};
  names.forEach((name, i) => {
    const x = i % 4 * 256 + 2, y = Math.floor(i / 4) * 256 + 2;
    ctx.drawImage(images[i], x, y, 252, 252);
    tiles[name] = [x / 1024, 1 - (y + 252) / 1024, 252 / 1024, 252 / 1024];
  });
  const inkCell=tiles.bloom_ink;
  for(let i=0;i<4;i++)tiles['wash'+i]=[
    inkCell[0]+(i%2)*inkCell[2]/2,inkCell[1]+(1-(i>>1))*inkCell[3]/2,inkCell[2]/2,inkCell[3]/2
  ];
  const brushCell=tiles.dry_brush;
  tiles.droplet=[brushCell[0],brushCell[1],brushCell[2],brushCell[3]/2];
  const atlas = new T.CanvasTexture(sheet);
  atlas.generateMipmaps = false; atlas.minFilter = T.LinearFilter;
  // Preserve the original ink UVs and texture dimensions down to the texel.
  const inkSheet=document.createElement('canvas');
  inkSheet.width=1024; inkSheet.height=512;
  const inkContext=inkSheet.getContext('2d');
  images.slice(0,8).forEach((im,i)=>inkContext.drawImage(im,(i%4)*256+2,Math.floor(i/4)*256+2,252,252));
  const inkAtlas=new T.CanvasTexture(inkSheet);
  inkAtlas.generateMipmaps=false; inkAtlas.minFilter=T.LinearFilter;
  const ink = new T.Color(0x181a20), red = new T.Color(0x7a2a33);
  const white = new T.Color(0xffffff), moon = new T.Color(0xaab4d8);
  const gold = new T.Color(0xffedc4), edge = red.clone();
  const tiers = [1, 1.55, 2.2];
  const reds = [red, red.clone().multiplyScalar(1.52), red.clone().multiplyScalar(2.05)];
  const handBones = ['DEF-hand.L','DEF-hand.R'].map(name =>
    HEROES.nin.root.getObjectByName(T.PropertyBinding.sanitizeNodeName(name)));
  const torso = HEROES.nin.root.getObjectByName(T.PropertyBinding.sanitizeNodeName('DEF-spine.003'));
  const chest = new T.Vector3(), bladeApex = new T.Vector3();
  const hands = [new T.Vector3(), new T.Vector3()];

  const warnings=enemies.map(()=>new T.Vector4());
  // In projection the warning rectangle lies on the ground at y=.06.
  const warningShader=`uniform vec4 ultWarnings[${warnings.length}];
    float ultWarning(vec2 g){
      float field=1.;
      for(int i=0;i<${warnings.length};i++){
        vec4 w=ultWarnings[i]; vec2 d=g-w.xy; float along=dot(d,w.zw);
        field*=smoothstep(0.,.20,max(max(-.15-along,along-5.4),abs(dot(d,vec2(-w.w,w.z)))-1.));
      }return field;
    }`;
  const visibleMarks=new Float32Array(enemies.length);
  const barGround=enemies.map(()=>new T.Vector2());
  let ultMarks=false, strokeKind=0; // 0 shadow, 1 ultimate, 2 ultimate in the rage palette
  // Batch simultaneous targets and overlapping ground marks in draw order.
  // All meshes have fixed backing buffers and share the same atlas.
  function batch(name, blending, order, capacity, depthTest = true, legacyUV = true) {
    const geometry = new T.BufferGeometry(), index = [];
    function attribute(size) {
      return new T.BufferAttribute(new Float32Array(capacity * 4 * size), size).setUsage(T.DynamicDrawUsage);
    }
    const pos = attribute(3), uv = attribute(2), rgba = attribute(4), kind=attribute(1);
    geometry.setAttribute('strokeKind',kind);
    geometry.setAttribute('position', pos); geometry.setAttribute('uv', uv); geometry.setAttribute('tint', rgba);
    for (let i = 0; i < capacity * 4; i += 4) index.push(i,i+1,i+2, i+2,i+1,i+3);
    geometry.setIndex(index);
    const material = new T.ShaderMaterial({
      uniforms: { visibleMarks:{value:visibleMarks},barGround:{value:barGround},ultWarnings:{value:warnings}, inkUV:{value:false}, inkStamps:{value:inkAtlas}, iceMask:{value:0}, stamps: { value: atlas }, hands: { value: hands }, chest: { value: chest }, bladeApex: { value: bladeApex } }, transparent: true, blending,
      side: T.DoubleSide, depthWrite: false, depthTest,
      vertexShader: `
        attribute vec4 tint; attribute float strokeKind; varying float ultKind; varying vec2 ultGround;
        uniform vec3 hands[2], chest, bladeApex;
        varying vec4 dye, toHands;
        varying vec2 st, toChest, toApex;
        void main(){
          dye=tint; st=uv;
          vec4 world=modelMatrix*vec4(position,1.);
          ultKind=strokeKind;ultGround=world.xz-vec2(0.,world.y-.06);
          toApex=(mat3(viewMatrix)*(world.xyz-bladeApex)).xy;
          toChest=(mat3(viewMatrix)*(world.xyz-chest)).xy;
          toHands=vec4((mat3(viewMatrix)*(world.xyz-hands[0])).xy,
                       (mat3(viewMatrix)*(world.xyz-hands[1])).xy);
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader: `
        ${warningShader}
        varying float ultKind; varying vec2 ultGround;
        uniform float visibleMarks[${warnings.length}];
        uniform vec2 barGround[${warnings.length}];
        uniform sampler2D stamps, inkStamps; uniform bool inkUV;
        uniform float iceMask;
        uniform sampler2D silhouette; uniform vec2 pixelSize;
        varying vec4 dye, toHands;
        varying vec2 st, toChest, toApex;
        void main(){
          float shape=inkUV ? texture2D(inkStamps,st).a : texture2D(stamps,st).a;
          float alpha=dye.a*shape;
          vec3 rgb=dye.rgb;
          // The red channel contains the scanned light ridges of the lightning stamps.
          if(!inkUV && st.y>.25 && st.y<.5 && st.x<.5) {
            float grain=texture2D(stamps,st).r;
            rgb=mix(rgb*.77,rgb,grain);
          }
          if(!inkUV && st.y<.25 && st.x>.5 && st.x<.75){
            vec2 pigment=texture2D(stamps,st).rg;
            rgb=dye.rgb*mix(1.46,.38,smoothstep(.12,.90,pigment.r))*(1.-.31*pigment.g);
          }
          bool crescent=!inkUV && st.y<.25 && st.x<.25;
          if(crescent) rgb=mix(dye.rgb,vec3(1.),texture2D(stamps,st).r);
          // Soften the path and impact stamps across the projected silhouette.
          // Keep the original blade bevel at full strength.
          if(st.x<.25 || st.x>.5 || st.y<(inkUV ? .5 : .75)){
            float clear=smoothstep(.72,1.08,length(toChest/vec2(.64,.90)))
                       *smoothstep(.14,.43,min(length(toHands.xy),length(toHands.zw)));
            if(iceMask>.5) clear=1.-smoothstep(.04,.12,texture2D(silhouette,gl_FragCoord.xy*pixelSize).r);
            // Keep the crescent horn attached even when the wrist crosses the torso.
            if(crescent)
              clear=mix(1.,clear,smoothstep(.035,.15,length(toApex)));
            alpha*=clear;
          }
          if(ultKind>.5){
            alpha*=ultWarning(ultGround);
            alpha*=smoothstep(.86,1.14,length(toChest/vec2(.69,.96)));
            for(int i=0;i<${warnings.length};i++){
              vec2 d=abs((ultGround-barGround[i])*vec2(1.,.7071));
              alpha*=smoothstep(0.,.016,max(d.x-.53,d.y-.12));
              vec2 hud=(ultGround-barGround[i])*vec2(1.,-.70710678);
              alpha*=smoothstep(.055,.08,max(abs(hud.x)-.53,abs(hud.y-.01)-.117));
              for(int j=0;j<3;j++){
                if(float(j)>=visibleMarks[i])break;
                vec2 jewel=abs(hud-vec2((float(j)-1.)*.2,.24));
                alpha*=smoothstep(.15,.18,jewel.x+jewel.y);
              }
            }
          }
          gl_FragColor=vec4(rgb,alpha);
        }`
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.name = 'fx:shadow/' + name; mesh.frustumCulled = false;
    mesh.renderOrder = order; mesh.visible = false; scene.add(mesh);
    let n = 0;
    return {
      mesh,
      begin() { n = 0; },
      vertex(point, tile, u, v, colour, alpha) {
        pos.setXYZ(n, point.x, point.y, point.z);
        const ty=legacyUV && style.id==='a' ? (tile[1]-.5)*2+tile[3]*2*v : tile[1]+tile[3]*v;
        uv.setXY(n, tile[0]+tile[2]*u, ty);
        kind.setX(n,strokeKind); rgba.setXYZW(n++, colour.r, colour.g, colour.b, alpha);
      },
      end() {
        mesh.visible = n > 0; geometry.setDrawRange(0, n / 4 * 6);
        if (n) pos.needsUpdate = uv.needsUpdate = rgba.needsUpdate = kind.needsUpdate = true;
      }
    };
  }
  // Up to 24 simultaneous impact records, plus four strips per pose interval.
  const pigment = batch('ink', T.NormalBlending, 2, 576);
  const gleam = batch('light', T.AdditiveBlending, 3, 224);
  // The historical sweep is depth-tested. Its latest bevel stays readable over the hand.
  const front = batch('live-edge', T.NormalBlending, 4, 12, false);
  // Composite the ink highlight and high-contrast cuts after the scene grade.
  const warm = batch('rage-core', T.NormalBlending, 5, 448, false);
  warm.mesh.layers.set(1);
  const radiance=batch('radiance',T.AdditiveBlending,6,64,false);
  radiance.mesh.layers.set(1);
  const marks=batch('echo-cuts-and-mist',T.NormalBlending,4,4096,false);
  marks.mesh.layers.set(1);
  const gradeRender = GRADE.render;
  GRADE.render = function(renderer, ...args) {
    updateChargeMask(renderer);
    updateVeil(renderer);
    updateUltMask(renderer);
    gradeRender.call(this,renderer,...args);
    const liveBlade=(path.rage || style.id==='b' || (style.id==='e' && darkness>0)) && front.mesh.visible;
    const basicOverlay=basicBlade.mesh.visible && basicBlade.mesh.layers.mask===2;
    const shadowOverlay=enabled && (marks.mesh.visible || warm.mesh.visible || radiance.mesh.visible || liveBlade);
    if (!shadowOverlay && !basicOverlay) return;
    const mask=cam.layers.mask, clear=renderer.autoClear;
    try {
      renderer.autoClear=false;
      cam.layers.set(1);
      if (basicOverlay) renderer.render(basicBlade.mesh,cam);
      if (!shadowOverlay) return;
      if (marks.mesh.visible) renderer.render(marks.mesh,cam);
      if (warm.mesh.visible) renderer.render(warm.mesh,cam);
      if (radiance.mesh.visible) renderer.render(radiance.mesh,cam);
      if (liveBlade) {
        if(style.id!=='b') cam.layers.mask=mask;
        renderer.render(front.mesh,cam);
      }
    } finally { cam.layers.mask=mask; renderer.autoClear=clear; }
  };
  const corner = new T.Vector3();
  function stamp(layer, name, x, y, z, length, width, angle, upright, colour, alpha, u0=0, u1=1, shear=0, verticalScale=1) {
    if(strokeKind && layer===marks)ultMarks=true;
    const c = Math.cos(angle), s = Math.sin(angle);
    for (let i = 0; i < 4; i++) {
      const u = i % 2, v = i >> 1, l = (u-.5+(v-.5)*shear)*length, w = (v-.5)*width;
      const dx = c*l-s*w, dy = (s*l+c*w)*verticalScale;
      corner.set(x+dx, y+(upright ? dy*Math.SQRT1_2 : 0), z+(upright ? -dy*Math.SQRT1_2 : dy));
      layer.vertex(corner, tiles[name], u0+u*(u1-u0), v, colour, alpha);
    }
  }

  const blade = HEROES.nin.root.getObjectByName('BladeR');
  const vector = a => new T.Vector3(a[0], a[2], -a[1]);
  const guardRest = vector(blade.userData.gripRest).addScaledVector(vector(blade.userData.edgeAxis), .093);
  const joint = blade.geometry.attributes.skinIndex.getX(0);
  const skin = new T.Matrix4(), guard = new T.Vector3();
  function guardPoint() {
    skin.fromArray(blade.skeleton.boneMatrices, 16*joint);
    guard.copy(guardRest).applyMatrix4(blade.bindMatrix).applyMatrix4(skin).applyMatrix4(blade.bindMatrixInverse);
    return blade.localToWorld(guard);
  }
  function bladeHistory() {
    return {rows:Array.from({length:32}, () => ({tip:new T.Vector3(),root:new T.Vector3(),time:0,phase:0})),head:0,count:0};
  }
  const shadowHistory=bladeHistory();
  let trail=shadowHistory, clock=0;
  function sampleBlade() {
    const row = trail.rows[trail.head];
    row.tip.fromArray(STYLE_API.weaponTip()); row.root.copy(guardPoint()); row.time = clock; row.phase=atkP(P.atk);
    trail.head=(trail.head+1)%trail.rows.length; trail.count=Math.min(trail.rows.length,trail.count+1);
  }
  const eye = new T.Vector3(0,Math.SQRT1_2,Math.SQRT1_2);
  const normal = new T.Vector3(), along = new T.Vector3();
  const at = age => trail.rows[(trail.head-1-age+trail.rows.length*2)%trail.rows.length];
  function drawFront(row, heel, point, rim, opacity=1) {
    along.subVectors(row.tip,row.root).addScaledVector(eye,-along.dot(eye));
    if (along.lengthSq()<1e-8) along.set(1,0,0);
    along.normalize(); normal.crossVectors(along,eye);
    // Three stations across the bevel give the middle width and taper both ends.
    for (const core of [false,true]) {
      for (let segment=0; segment<2; segment++) {
        for (let end=0; end<2; end++) for (const side of [-1,1]) {
          const station=segment+end, t=[0,.68,1][station];
          const width=[.027,.125,.033][station]*(core ? .52 : 1);
          corner.copy(row.root).lerp(row.tip,t).addScaledVector(normal,side*width)
            .addScaledVector(along,station===2 ? .032 : 0);
          const tint=core ? (station===0 ? heel : point) : rim;
          front.vertex(corner,tiles.trace_06,side<0 ? .27 : .73,.30+.23*t,tint,opacity*(core && station===0 ? .25 : 1));
        }
      }
    }
  }

  const rootA=new T.Vector3(), tipA=new T.Vector3(), rootB=new T.Vector3(), tipB=new T.Vector3();
  const tangentA=new T.Vector3(), tangentB=new T.Vector3();
  // Bounded Hermite tangents keep a held pose stationary during hit-stop.
  function interpolate(out,p0,p1,p2,p3,t) {
    const chord=p1.distanceTo(p2), t2=t*t, t3=t2*t;
    tangentA.subVectors(p2,p0).multiplyScalar(.5).clampLength(0,chord);
    tangentB.subVectors(p3,p1).multiplyScalar(.5).clampLength(0,chord);
    return out.copy(p1).multiplyScalar(2*t3-3*t2+1)
      .addScaledVector(tangentA,t3-2*t2+t).addScaledVector(p2,3*t2-2*t3)
      .addScaledVector(tangentB,t3-t2);
  }
  const sweepSide=new T.Vector3(), shiftedTip=new T.Vector3(), shiftedRoot=new T.Vector3();
  function crossSection(root,tip,age,ultGold) {
    const crowdTip=ultGold!=null;
    const strength=clamp(1-age/(crowdTip ? 5.5/60 : .10),0,1), u=.47+.23*(1-strength);
    // The old strip contracts toward its tip. Tint the two lengthwise bands
    // separately so the blade carries an ink heel and a bright cutting edge.
    along.subVectors(tip,root); normal.crossVectors(along,eye).normalize();
    const motion=sweepSide.subVectors(tip,at(0).tip).dot(normal);
    const flare=.46*Math.sin(Math.PI*strength)*clamp(motion/.22,-1,1);
    shiftedTip.copy(tip).addScaledVector(normal,flare);
    shiftedRoot.copy(root).addScaledVector(normal,flare*.45);
    corner.copy(shiftedTip).lerp(shiftedRoot,(.20+.80*strength));
    pigment.vertex(corner,tiles.trace_06,u,.29,edge,strength*.80);
    const finalKill=ultGold==null && style.id==='e' && path.killed;
    const whiteKill=finalKill && shadowParts.kill==='white';
    const rage=ultGold ?? (path.rage && !finalKill);
    const highlight=rage ? gold : white;
    const litRibbon=ultGold!=null && ultParts.veil;
    const rim=litRibbon ? edge : whiteKill ? white : ultGold ? amber : rage ? ink : red;
    pigment.vertex(shiftedTip,tiles.trace_06,u,.64,rim,strength);
    if(litRibbon){
      // Recolour the interior of the sampled ribbon after the grade. Its two outside edges stay put.
      corner.lerp(shiftedTip,.24);
      warm.vertex(corner,tiles.trace_06,u,.33,highlight,strength);
      corner.lerp(shiftedTip,.66);
      warm.vertex(corner,tiles.trace_06,u,.66,highlight,strength);
    }else{
      corner.lerp(shiftedTip,.44);
      gleam.vertex(corner,tiles.trace_06,u,.33,whiteKill ? white : rage ? gold : red,strength*.64);
      gleam.vertex(shiftedTip,tiles.trace_06,u,.66,highlight,strength);
    }
    if(whiteKill){
      warm.vertex(corner,tiles.trace_06,u,.33,white,strength*.95);
      warm.vertex(shiftedTip,tiles.trace_06,u,.66,white,strength);
      // A narrow post-grade highlight keeps the cutting edge luminous through the veil.
      corner.lerp(shiftedTip,.24);
      radiance.vertex(corner,tiles.trace_06,u,.38,white,strength*.85);
      radiance.vertex(shiftedTip,tiles.trace_06,u,.66,white,strength);
    }
  }
  // At phase .28 the posed tip has left the raised position and is swinging down.
  const downswing=.28;
  function drawBlade(whip=false,ultGold=null,now=clock) {
    // Record the lift while hidden. On the downswing reveal its complete history.
    if(whip && (!trail.count || at(0).phase<downswing)) return;
    for (let age=1; age<trail.count && age<=5; age++) {
      const a=at(age), b=at(age-1);
      if (now-a.time>(ultGold!=null ? 5.5/60 : .10)) break;
      const prev=at(Math.min(trail.count-1,age+1));
      const next=at(Math.max(0,age-2));
      const fast=Math.max(a.tip.distanceToSquared(b.tip),a.root.distanceToSquared(b.root))>.0144;
      const steps=fast ? (LOWQ ? 3 : 4) : 1;
      rootA.copy(a.root); tipA.copy(a.tip);
      for (let j=1;j<=steps;j++) {
        const t=j/steps;
        if(whip){
          rootB.copy(a.root).lerp(b.root,t);
          tipB.copy(a.tip).lerp(b.tip,t);
        }else{
          interpolate(rootB,prev.root,a.root,b.root,next.root,t);
          interpolate(tipB,prev.tip,a.tip,b.tip,next.tip,t);
        }
        crossSection(rootA,tipA,now-lerp(a.time,b.time,(j-1)/steps),ultGold);
        crossSection(rootB,tipB,now-lerp(a.time,b.time,t),ultGold);
        rootA.copy(rootB); tipA.copy(tipB);
      }
    }
  }

  const impacts = Array.from({length:24}, () => ({time:-Infinity}));
  let killSerial = 0, impactIndex = 0, lastKill = -Infinity, previousKill = -Infinity;
  const chainLevel = () => 1 + Number(clock-lastKill<=2) + Number(clock-previousKill<=2);
  const path = { time:-Infinity }, flashes = new Map();
  const styles = [
    { id:'0', name:'舊版' },
    { id:'e', name:QP.get('shadowfx')==='tjs' ? 'TJS 墨刃實驗' : '戊　定案候選', path:drawFinalEchoes, blade:drawFinalBlade, impact:drawFinalImpact },
    { id:'a', name:'甲　水墨', path:drawPath, blade:drawInkBlade, impact:drawImpact },
    { id:'b', name:'乙　寒光劍氣', path:drawIcePath, blade:drawIceBlade, impact:drawIceImpact },
    { id:'c', name:'丙　殘像連斬', path:drawEchoPath, blade:drawScarletBlade, impact:drawEchoImpact },
    { id:'d', name:'丁　暗場一閃', path:drawFlashPath, blade:drawScarletBlade, impact:drawFlashImpact }
  ];
  let visualClock=0, darkness=0;
  let veilHit=-Infinity, veilRelease=-Infinity, veilTier=0, veilRage=false;
  let veilFrom=0, veilDepth=0, veilRise=.1, nightTint=0;
  // At 60 Hz the original mist was visible for eleven frames.
  const crossLife=()=>(shadowParts.length==='short' ? 3 : 5)/60;
  const mistLife=()=>(shadowParts.length==='short' ? 11 : 22)/60;
  const naturalRelease=()=>veilHit+1/60+crossLife()+mistLife()/2;
  const releaseTime=()=>Math.max(veilRelease,naturalRelease());
  // Linear middle with eased ends. A new hit always starts at the sampled level.
  function veilEase(progress){
    const p=clamp(progress,0,1), end=.12;
    if(p<end) return p*p/(2*end*(1-end));
    if(p>1-end) return 1-(1-p)*(1-p)/(2*end*(1-end));
    return (p-end/2)/(1-end);
  }
  function finalDarkness(){
    const rise=veilEase((visualClock-veilHit)/veilRise);
    const fall=veilEase((visualClock-releaseTime())/(mistLife()/2));
    return lerp(veilFrom,veilDepth,rise)*(1-fall);
  }
  function holdFinalVeil(until){
    if(visualClock>=releaseTime()){
      const level=finalDarkness();
      if(level<=0) return;
      veilFrom=veilDepth=level;
    }
    veilRelease=Math.max(veilRelease,until);
  }
  const requested=QP.get('fx');
  let style=styles.find(s=>s.id===requested) || styles[1], shadowAttack=null;
  let enabled=style.id!=='0';
  const mode=document.getElementById('shadow-fx-mode'), toast=document.getElementById('shadow-fx-toast');
  let notice;
  function showMode(announce) {
    mode.value=style.name;
    mode.dataset.fx=style.id;
    mode.dispatchEvent(new Event('change'));
    if (announce) {
      toast.textContent='影襲特效：'+style.name;
      if (notice) notice.cancel();
      notice=toast.animate([{opacity:1},{opacity:1,offset:.72},{opacity:0}],1100);
    }
  }
  showMode(false);
  const slashes = scene.children.filter(m => m.name === 'fx:styles/slash');
  const wakes = scene.children.filter(m => m.name === 'fx:styles/wake');
  // The ink boar has one vertex-coloured body. Its quills rise above y=1
  // in mesh space, so the back can catch the flash without bleaching the flank.
  const boars = new Map(enemies.map(e => [e, e.body.children.find(mesh =>
    mesh.visible && mesh.isMesh && mesh.geometry.attributes.color)]));
  const quillFlash = boars.get(enemies[0]).material.clone();
  quillFlash.onBeforeCompile = shader => {
    shader.vertexShader = 'varying float quillHeight;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nquillHeight=position.y;');
    shader.fragmentShader = 'varying float quillHeight;\n' + shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      '#include <dithering_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.),smoothstep(1.02,1.17,quillHeight));');
  };
  const prints = new Map(), shadowPrints = new Set(), legacy = new Map();
  const ultLegacy=new Set();
  function tag(mesh,ultimate=false) {
    if (!legacy.has(mesh)) legacy.set(mesh, mesh.layers.mask);
    if(ultimate) ultLegacy.add(mesh); else ultLegacy.delete(mesh);
    mesh.layers.mask = (ultimate ? style.id==='e' : enabled) ? 0 : legacy.get(mesh);
  }
  function release(mesh) {
    ultLegacy.delete(mesh);
    if (legacy.has(mesh)) { mesh.layers.mask = legacy.get(mesh); legacy.delete(mesh); }
  }
  // Preserve the old objects and their clocks for an F-key change mid-strike.
  const emitRing=ring, emitDust=dust, emitSpark=spark;
  ring=function(...args){
    const mesh=rings[rI%rings.length].m;
    forgetSmoke(mesh);basicRelease(mesh);freeFlurry(mesh);release(mesh);
    const result=emitRing(...args);
    if(heroKey==='nin' && P.holding && P.chargeCue===2 && args.length===3 && args[2]===1.2 && args[0]===P.x && args[1]===P.z)maskFlurry(mesh);
    return result;
  };
  dust=function(x,z,dx,dz) {
    const mesh=dusts[dI%dusts.length].m;
    forgetSmoke(mesh); basicRelease(mesh); freeFlurry(mesh); release(mesh);
    const result=emitDust(x,z,dx,dz);
    // The shared smoke emitter sends a radial velocity of exactly 0.4.
    if(SMOKE.on && Math.abs(dx*dx+dz*dz-.16)<1e-9 &&
       Math.abs((x-SMOKE.x)*dz-(z-SMOKE.z)*dx)<1e-8)tagSmoke(mesh);
    return result;
  };
  spark=function(...args) { freeFlurry(sparks[sI%sparks.length].m); basicRelease(sparks[sI%sparks.length].m); release(sparks[sI%sparks.length].m); return emitSpark(...args); };
  let flashIntensity=0;

  for (const g of GH) {
    const mat = new T.ShaderMaterial({
      uniforms:{ progress:{value:0}, ink:{value:ink} }, depthWrite:false, transparent:true, side:T.DoubleSide,
      vertexShader:'varying float h; void main(){h=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform float progress;uniform vec3 ink;varying float h;void main(){float a=smoothstep(progress*1.72-.48,progress*1.72-.22,h);gl_FragColor=vec4(ink,a*.68*(1.-progress));}'
    });
    prints.set(g, mat);
  }
  function clear() {
    tjsShadow?.reset();
    resetBasic();
    resetFlurry();
    resetSmoke();
    veilHit=veilRelease=-Infinity; veilFrom=veilDepth=nightTint=0; veilTier=0; veilRage=false;
    marks.begin(); marks.end();
    resetUltimate(); darkness=0; sourceGhost=null; floor.begin(); floor.end(); radiance.begin(); radiance.end(); groundGlow.visible=false;
    for (const m of silhouettes) m.visible=false;
    shadowHistory.count=0; killSerial=0; shadowAttack=null; path.time=lastKill=previousKill=-Infinity;
    for (const hit of impacts) hit.time=-Infinity;
    for (const e of flashes.keys()) setMat(e, M[e.matKey] || null);
    flashes.clear();
    for (const mesh of legacy.keys()) release(mesh);
    for (const g of shadowPrints) {
      g.g.children[0].visible=true; g.g.children[0].material=g.mat;
    }
    shadowPrints.clear();
    pigment.begin(); pigment.end(); gleam.begin(); gleam.end(); front.begin(); front.end(); warm.begin(); warm.end();
  }
  const reset = STYLE_API.resetFx;
  STYLE_API.resetFx = () => { clear(); reset(); };
  function selectStyle(id) {
    const selected = styles.find(option => option.id === id);
    if (!selected || selected === style) return;
    style = selected;
    enabled=style.id!=='0'; showMode(true);
    for (const [mesh, mask] of legacy) mesh.layers.mask=(ultLegacy.has(mesh) ? style.id==='e' : enabled) ? 0 : mask;
    for (const enemy of flashes.keys()) if (enemy.matKey==='flash') setMat(enemy,M.flash);
    for (const enemy of ultVictims) if (enemy.matKey==='flash') setMat(enemy,style.id==='e' ? null : M.flash);
  }
  window.selectShadowStyle = selectStyle;
  addEventListener('keydown', e => {
    if (e.code === 'KeyF' && !e.repeat) selectStyle(styles[(styles.indexOf(style)+1)%styles.length].id);
  });

  // Keep all original emitters (including their RNG consumption). Mask only
  // pool slots emitted inside this cast/contact, immediately after emission.
  function tagNew(pool, start, end, ultimate=false) {
    for (let i=start; i<end; i++) tag(pool[i%pool.length].m,ultimate);
  }
  const skill = HEROES.nin.style.skills[0], cast = skill.use;
  skill.use = function() {
    const x=P.x, z=P.z, ringsAt=rI, dustAt=dI, ghostsAt=ghI;
    const result = cast.apply(this, arguments);
    tagNew(rings,ringsAt,rI); tagNew(dusts,dustAt,dI);
    sourceGhost=null;
    if (ghI !== ghostsAt) {
      sourceGhost=GH[ghostsAt%GH.length];
      shadowPrints.add(sourceGhost);
    }
    Object.assign(path,{x,z,dx:P.x-x,dz:P.z-z,time:clock,visualTime:visualClock,level:chainLevel(),rage:NIN.edge>0,killed:false,contact:-Infinity});
    if (style.id==='e') tjsShadow?.trigger(path);
    if(style.id==='e' && visualClock-veilHit<2) holdFinalVeil(visualClock+.09);
    shadowHistory.count=0; shadowAttack=P.atk;
    return result;
  };
  const echo = ghost;
  ghost = function(life) {
    const g=GH[ghI%GH.length];
    release(g.g.children[0]);
    g.shadowGeneration=(g.shadowGeneration || 0)+1;
    if (sourceGhost===g) sourceGhost=null;
    shadowPrints.delete(g); g.g.children[0].material=g.mat; g.g.children[0].visible=true;
    return echo(life);
  };
  // Normal attacks use the two actual skinned bevels. A real key press is still
  // held when the first swing lands, so the held state must not select the old
  // rendering; the opener of a charge is an ordinary swing too.
  const basicControl=document.getElementById('basicFx');
  let basicMode=QP.get('basic')==='0' ? '0' : '1';
  const basicNames=new Set(['light','light2','finisher']);
  const basicSwing=a=>basicMode!=='0' && heroKey==='nin' && basicNames.has(a?.name);
  const basicBlade=batch('basic-blade',T.NormalBlending,8,256,false,false);
  const basicMarks=batch('basic-ink',T.NormalBlending,3,768,true,false);
  // u runs tail to tip, v runs inward from the real cutting edge.
  const moonMat=basicBlade.mesh.material;
  const liveKnives=[new T.Vector4(),new T.Vector4()], projected=new T.Vector3(), viewBasis=new T.Matrix3();
  Object.assign(moonMat.uniforms,{knives:{value:liveKnives},heavyCut:{value:false},simpleCut:{value:false}});
  moonMat.fragmentShader=`
    uniform bool heavyCut,simpleCut;uniform float smokeLight;
    uniform vec4 knives[2];
    varying vec2 st,toChest;
    varying vec4 dye,toHands;
    void main(){
      float u=st.x,v=st.y, alpha=dye.a;
      vec3 colour=dye.rgb;
      if(simpleCut && heavyCut && u<=1.){
        colour=mix(colour,vec3(.627,.212,.157),1.-smoothstep(.09,.14,v));
      }
      float clear=smoothstep(.54,.96,length(toChest/vec2(.72,.99)));
      float wrist=smoothstep(.13,.36,min(length(toHands.xy),length(toHands.zw)));
      alpha*=mix(clear*wrist,1.,smoothstep(.94,1.,u));
      if(u<=1.){
        // Let the live steel cut across either historical sweep at a crossing.
        for(int i=0;i<2;i++){
          vec2 start=knives[i].xy, axis=knives[i].zw-start;
          float t=clamp(dot(toChest-start,axis)/max(.00001,dot(axis,axis)),0.,1.);
          alpha*=smoothstep(.022,.062,length(toChest-start-t*axis));
        }
      }
      if(smokeLight>0. && u<=1.)colour=mix(colour,vec3(.91,.95,.94),smokeLight*(1.-smoothstep(.025,.073,v)));
      gl_FragColor=vec4(colour,alpha);
    }`;
  const basicUV=[0,0,1,1];
  const left=HEROES.nin.root.getObjectByName('BladeL');
  const leftTip=vector(left.userData.tipRest), leftGrip=vector(left.userData.gripRest).addScaledVector(vector(left.userData.edgeAxis),.093);
  const leftJoint=left.geometry.attributes.skinIndex.getX(0);
  function sampleLeft(rest,out){
    skin.fromArray(left.skeleton.boneMatrices,leftJoint*16);
    out.copy(rest).applyMatrix4(left.bindMatrix).applyMatrix4(skin).applyMatrix4(left.bindMatrixInverse);
    left.localToWorld(out);
  }
  const edges=[bladeHistory(),bladeHistory()];
  let basicAttack=null, lastPhase=-1, lastCut=-Infinity;
  const basicVictims=new Map(), lifted=new Set(), basicLegacy=new Map();
  const spots=Array.from({length:32},()=>({time:-Infinity}));
  let nextSpot=0;
  function basicMask(mesh){
    if(!basicLegacy.has(mesh))basicLegacy.set(mesh,mesh.layers.mask);
    mesh.layers.mask=0;
  }
  function basicRelease(mesh){
    if(basicLegacy.has(mesh)){mesh.layers.mask=basicLegacy.get(mesh);basicLegacy.delete(mesh);}
  }
  function maskSlots(pool,start,end){
    for(let i=start;i<end;i++)basicMask(pool[i%pool.length].m);
  }
  function resetBasic(){
    for(const mesh of basicLegacy.keys())basicRelease(mesh);
    for(const e of basicVictims.keys())if(e.matKey==='flash')setMat(e,M.flash);
    basicVictims.clear();lifted.clear();basicAttack=null;lastCut=-Infinity;
    for(const s of spots)s.time=-Infinity;
    basicBlade.begin();basicBlade.end();basicMarks.begin();basicMarks.end();
  }
  basicControl.value=basicMode;
  basicControl.onchange=()=>{resetBasic();basicMode=basicControl.value;document.getElementById('view').focus({preventScroll:true});};
  function recordBasicHit(e,a){
    basicVictims.set(e,a.name==='finisher'?2:1);
    if(e.vy>0)lifted.add(e);
    if(LOWQ)return;
    const s=spots[nextSpot++%spots.length];
    Object.assign(s,{time:visualClock,x:e.x,y:e.y+.78,z:e.z,angle:P.aim,heavy:a.name==='finisher',reverse:a.name==='light2'});
  }
  function paintBasicMarks(){
    for(const s of spots){
      const age=visualClock-s.time;
      if(age>=.4)continue;
      const dx=Math.cos(s.angle),dz=Math.sin(s.angle);
      if(s.heavy)stamp(basicMarks,'scratch_01',s.x+dx*.38,.035,s.z+dz*.38,2.38,.60,s.angle,false,ink,(1-age/.4)*.88);
      const t=age/.15;
      if(t>=1)continue;
      const count=s.heavy?5:3;
      for(let i=0;i<count;i++){
        const spread=(i-(count-1)/2)*.26,along=.18+i*.09+t*(.28+.13*i);
        const size=(s.heavy?.36:.27)*(1-i*.09);
        stamp(basicMarks,'dirt_03',s.x+dx*along-dz*spread,s.y+.12*i+t*(.5-.10*i),s.z+dz*along+dx*spread,
          size,size*.67,s.angle+(s.reverse?-1:1)*(.25+i*.33),true,ink,1-t*t);
      }
    }
  }
  const moonRoot=new T.Vector3(),moonTip=new T.Vector3(),moonInside=new T.Vector3();
  const nearSection={tip:new T.Vector3(),inside:new T.Vector3(),u:0};
  const farSection={tip:new T.Vector3(),inside:new T.Vector3(),u:0};
  const historyRow=(h,n)=>h.rows[(h.head-1-n+h.rows.length)%h.rows.length];
  function moonSection(out,tip,root,u,heavy){
    out.u=u;out.tip.copy(tip);
    const taper=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.72);
    // Workshop.ribbon's sin(t*pi)^.72 cross section, bent along this hand's arc.
    moonInside.copy(root).lerp(chest,.60).sub(tip);
    moonInside.addScaledVector(eye,-moonInside.dot(eye)).normalize();
    out.inside.copy(tip).addScaledVector(moonInside,tip.distanceTo(root)*Math.max(heavy?Math.min(1.,1.48*Math.sqrt(taper)):.89*taper,u*.20));
  }
  function moonBand(a,b,outer,inner,colour,opacity){
    for(const q of [a,b])for(const v of [outer,inner]){
      corner.copy(q.tip).lerp(q.inside,v);
      basicBlade.vertex(corner,basicUV,q.u,v,colour,opacity);
    }
  }
  const dirStart=new T.Vector3(), dirEnd=new T.Vector3();
  const turn=new T.Quaternion(), partialTurn=new T.Quaternion();
  function drawBasicMoon(h,heavy,fade){
    const end=historyRow(h,0);
    let intervals=h.count-1;
    while(intervals>0 && end.time-historyRow(h,intervals).time>.119)intervals--;
    if(!intervals)return;
    const oldest=historyRow(h,intervals).time,span=end.time-oldest;
    if(span<=0)return;
    const steps=LOWQ?3:6;
    for(let i=intervals;i>0;i--){
      const a=historyRow(h,i),b=historyRow(h,i-1);
      const prev=historyRow(h,Math.min(h.count-1,i+1)),next=historyRow(h,Math.max(0,i-2));
      dirStart.subVectors(a.tip,a.root);dirEnd.subVectors(b.tip,b.root);
      const lengthA=dirStart.length(),lengthB=dirEnd.length();
      turn.setFromUnitVectors(dirStart.normalize(),dirEnd.normalize());
      moonSection(farSection,a.tip,a.root,(a.time-oldest)/span,heavy);
      for(let k=1;k<=steps;k++){
        const t=k/steps,u=clamp((lerp(a.time,b.time,t)-oldest)/span,0,1);
        interpolate(moonRoot,prev.root,a.root,b.root,next.root,t);
        // Interpolate the rigid knife about the moving grip. A chord between
        // opposite tips would shorten the blade in the fastest part of the swing.
        partialTurn.identity().slerp(turn,t);
        moonTip.copy(dirStart).applyQuaternion(partialTurn).multiplyScalar(lerp(lengthA,lengthB,t)).add(moonRoot);
        moonSection(nearSection,moonTip,moonRoot,u,heavy);
        if(LOWQ)moonBand(farSection,nearSection,0,1,slashes[0].material.color,fade);
        else{
          moonBand(farSection,nearSection,0,heavy?.14:.075,slashes[1].material.color,fade*.93);
          moonBand(farSection,nearSection,heavy?.14:.075,.97,slashes[0].material.color,fade*.98);
          moonBand(farSection,nearSection,.97,1,slashes[2].material.color,fade*.8);
        }
        farSection.tip.copy(nearSection.tip);farSection.inside.copy(nearSection.inside);farSection.u=u;
      }
    }
    // Close the leading face on the knife itself, even when a held pose has zero
    // swept area. This triangle joins the last cross-section at its actual tip.
    along.subVectors(end.tip,end.root).normalize();
    normal.crossVectors(along,eye).normalize();
    for(const t of [.76,1])for(const sign of [-1,1]){
      corner.copy(end.root).lerp(end.tip,t).addScaledVector(normal,sign*(t===1?.029:.048));
      basicBlade.vertex(corner,basicUV,1.01,0,sign<0?slashes[2].material.color:slashes[0].material.color,Math.sqrt(fade));
    }
  }
  function paintBasicBlade(){
    const a=P.atk;
    if(!basicSwing(a)){basicAttack=null;return;}
    TR.mesh.visible=false;for(const m of slashes)m.visible=false;
    if(a!==basicAttack){
      basicAttack=a;lastPhase=-1;lastCut=-Infinity;
      for(const h of edges){h.head=0;h.count=0;}
    }
    const heavy=a.name==='finisher',phase=atkP(a);
    const start=heavy?.25:.29, end=heavy?.54:.46;
    if(phase!==lastPhase && phase>=start && phase<=end)lastCut=visualClock;
    const fade=clamp(1-(visualClock-lastCut)/.115,0,1);
    moonMat.uniforms.heavyCut.value=heavy;
    moonMat.uniforms.simpleCut.value=LOWQ;
    basicBlade.mesh.layers.set(look!==0 || NIN.rage>.02 || darkness>0 || GRADE.uniforms.ultDim.value>0 ? 1 : 0);
    viewBasis.setFromMatrix4(cam.matrixWorldInverse);
    for(const [side,h] of edges.entries()){
      const row=h.rows[h.head];
      if(side){sampleLeft(leftTip,row.tip);sampleLeft(leftGrip,row.root);}
      else{row.tip.fromArray(STYLE_API.weaponTip());row.root.copy(guardPoint());}
      const knife=liveKnives[side];
      projected.subVectors(row.root,chest).applyMatrix3(viewBasis);knife.x=projected.x;knife.y=projected.y;
      projected.subVectors(row.tip,chest).applyMatrix3(viewBasis);knife.z=projected.x;knife.w=projected.y;
      row.time=visualClock;
      h.head=(h.head+1)%h.rows.length;h.count=Math.min(8,h.count+1);
      if(phase>=start && fade>0)drawBasicMoon(h,heavy,fade);
    }
    lastPhase=phase;
  }

  // Render clocks stay separate from simulation hit-stop and enemy flash timers.
  const flurryControl=document.getElementById('flurryFx');
  let flurryMode=QP.get('flurry')==='0'?'0':'1';
  const flurrySwing=a=>heroKey==='nin' && a?.name==='flurry';
  // The second exposure only lights the side of the flank facing the cut.
  const sweepSkins=new Map();
  for(const [enemy,body] of boars){
    const material=body.material.clone(),plane={value:new T.Vector3()};
    material.userData.flurrySweep=true;
    material.onBeforeCompile=shader=>{
      shader.uniforms.cutPlane=plane;
      shader.vertexShader='varying vec2 cutView;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\ncutView=mvPosition.xy;');
      shader.fragmentShader='varying vec2 cutView;uniform vec3 cutPlane;\n'+shader.fragmentShader.replace('#include <dithering_fragment>',
        '#include <dithering_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.),.53*smoothstep(-.12,.10,dot(cutPlane.xy,cutView)+cutPlane.z));');
    };
    sweepSkins.set(enemy,{body,material,plane,angle:0,attack:null,spanSum:0,count:0});
  }
  const flurryMasks=new Map(), flurryVictims=new Map(), flurryLift=new Set();
  function maskFlurry(mesh){
    if(!flurryMasks.has(mesh))flurryMasks.set(mesh,mesh.layers.mask);
    if(flurryMode!=='0')mesh.layers.mask=0;
  }
  function freeFlurry(mesh){
    if(!flurryMasks.has(mesh))return;
    mesh.layers.mask=flurryMasks.get(mesh);flurryMasks.delete(mesh);
  }
  function maskFlurryPool(pool,start,end){
    for(let i=start;i<end;i++)maskFlurry(pool[i%pool.length].m);
  }
  const flurryInk=batch('flurry-impacts',T.NormalBlending,5,64*enemies.length,false,false);
  // One composite stamp per wound. Red, black and white share its opacity
  // so three translucent layers cannot brighten an older cut on their own.
  const scarMat=flurryInk.mesh.material;
  scarMat.uniforms.scarTile={value:new T.Vector4(...tiles.trace_02)};
  scarMat.fragmentShader='uniform vec4 scarTile;\n'+scarMat.fragmentShader.replace('vec3 rgb=dye.rgb;',`
    vec3 rgb=dye.rgb;
    if(st.x<.25 && st.y>.75){
      vec2 uv=(st-scarTile.xy)/scarTile.zw;
      vec2 mid=uv-.5;
      float border=smoothstep(.075,.20,texture2D(stamps,st).a);
      vec2 darkUV=clamp(.5+mid/vec2(.977,.82),0.,1.);
      vec2 coreUV=clamp(.5+mid/vec2(.86,.45),0.,1.);
      float dark=smoothstep(.055,.21,texture2D(stamps,scarTile.xy+darkUV*scarTile.zw).a);
      float core=smoothstep(.19,.63,texture2D(stamps,scarTile.xy+coreUV*scarTile.zw).a);
      rgb=mix(vec3(.478,.165,.20),vec3(.044,.048,.059),dark);
      rgb=mix(rgb,vec3(.958,.955,.921),core);
      alpha=dye.a*border;
    }`);
  const flurryGround=batch('flurry-ground',T.NormalBlending,2,enemies.length*6,true,false);
  // Shade the original skinned steel triangles. The untouched grip and the hero
  // take part in the same opaque depth pass, including across a change of pose.
  const pulse={value:0},chargeLevel={value:0},accent={value:0};
  const daggers=[blade,left].map(mesh=>{
    const original=mesh.material;
    const origin=vector(mesh.userData.gripRest),axis=vector(mesh.userData.edgeAxis).normalize();
    const tip=vector(mesh.userData.tipRest).sub(origin),length=tip.dot(axis)-.093;
    const across=tip.clone().addScaledVector(axis,-tip.dot(axis)).normalize();
    const vertices=mesh.geometry.attributes.position, bevel=new Float32Array(vertices.count*2);
    const local=new T.Vector3();
    for(let i=0;i<vertices.count;i++){
      local.fromBufferAttribute(vertices,i).sub(origin);
      const u=(local.dot(axis)-.093)/length;
      bevel[i*2]=u;
      bevel[i*2+1]=clamp((local.dot(across)-.028*u*u)/.034,-1,1);
    }
    mesh.geometry.setAttribute('bladeBevel',new T.BufferAttribute(bevel,2));
    return {mesh,original};
  });
  // The inset uses the same camera projection and skinned triangles as the main
  // pass. Only steel winning the depth test seeds the two-pixel halo.
  const chargeGlow=new T.Group();
  chargeGlow.name='fx:flurry/charge-glow';chargeGlow.visible=false;
  chargeGlow.userData.chargePulse=pulse;scene.add(chargeGlow);
  const inset=new T.WebGLRenderTarget(128,128,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,stencilBuffer:false});
  const insetCam=cam.clone(),insetRect={value:new T.Vector4()},insetSize={value:new T.Vector2()};
  const insetPower={value:0},insetAccent={value:0},insetClear=new T.Color(),insetPos=new T.Vector3();
  const steelID=new T.MeshBasicMaterial({skinning:true,side:blade.material.side});
  const depthOrigin={value:0};
  function encodeChargeDepth(shader){
    shader.uniforms.depthOrigin=depthOrigin;
    shader.vertexShader='uniform float depthOrigin; varying float chargeDepth;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nchargeDepth=.5+(mvPosition.z-depthOrigin)*.3;');
    shader.fragmentShader='varying float chargeDepth;\n'+shader.fragmentShader.replace(/}\s*$/, 'gl_FragColor.b=chargeDepth;\n}');
  }
  steelID.onBeforeCompile=s=>{
    s.vertexShader='attribute vec2 bladeBevel; varying vec2 faceUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfaceUV=bladeBevel;');
    s.fragmentShader='varying vec2 faceUV;\n'+s.fragmentShader.replace('#include <dithering_fragment>',
      '#include <dithering_fragment>\ngl_FragColor=vec4(faceUV.x>0.?(.04+.96*clamp(faceUV.x,0.,1.)):0.,clamp(.5+.5*faceUV.y,0.,1.),0.,1.);');
    encodeChargeDepth(s);
  };
  const blockers=new T.MeshBasicMaterial({color:0,side:T.DoubleSide,skinning:true});
  blockers.onBeforeCompile=encodeChargeDepth;
  const rigidBlockers=blockers.clone();rigidBlockers.skinning=false;rigidBlockers.onBeforeCompile=encodeChargeDepth;
  const chargeMeshes=[];
  for(const root of [HEROES.nin.root,...enemies.map(e=>e.root),SC.mesh,CP.mesh])
    root.traverse(o=>{if(o.isMesh && !chargeMeshes.includes(o))chargeMeshes.push(o);});
  const maskLayer=7, savedChargeMeshes=[];
  const glintTips={value:[new T.Vector4(),new T.Vector4()]},steelBounds={value:[new T.Vector4(),new T.Vector4()]};
  function projectSteel(i,w,h){
    if(i){sampleLeft(leftGrip,chargeRoot);sampleLeft(leftTip,chargeTip);}
    else{chargeRoot.copy(guardPoint());chargeTip.fromArray(STYLE_API.weaponTip());}
    chargeTip.applyMatrix4(cam.matrixWorldInverse);
    const depth=.5+(chargeTip.z-depthOrigin.value)*.3;
    chargeRoot.project(cam);chargeTip.applyMatrix4(cam.projectionMatrix);
    const length=Math.hypot((chargeTip.x-chargeRoot.x)*w/2,(chargeTip.y-chargeRoot.y)*h/2);
    const tx=(chargeTip.x*.5+.5)*w,ty=(chargeTip.y*.5+.5)*h;
    const gx=(chargeRoot.x*.5+.5)*w,gy=(chargeRoot.y*.5+.5)*h;
    const pad=Math.ceil(1+h/(cam.top-cam.bottom)*cam.zoom*.085);
    // Center the pin on the last piece of steel, just inside its subpixel apex.
    const insetFraction=Math.min(.05,.65*h/600/Math.max(length,1.));
    glintTips.value[i].set(lerp(tx,gx,insetFraction),lerp(ty,gy,insetFraction),depth,Math.min(2.*h/600,length*.19));
    steelBounds.value[i].set(Math.floor(Math.min(tx,gx))-pad,Math.floor(Math.min(ty,gy))-pad,
      Math.ceil(Math.max(tx,gx))+pad,Math.ceil(Math.max(ty,gy))+pad);
  }
  function updateChargeMask(renderer){
    insetPower.value=insetAccent.value=0;
    if(!chargeGlow.visible || !HEROES.nin.root.visible)return;
    insetPower.value=T.MathUtils.smoothstep(pulse.value,.34,.84);
    insetAccent.value=accent.value;
    if(!insetPower.value && !insetAccent.value)return;
    renderer.getDrawingBufferSize(insetSize.value);
    const {x:w,y:h}=insetSize.value;
    const side=Math.max(96,Math.ceil(h*.23));
    if(inset.width!==side)inset.setSize(side,side);
    depthOrigin.value=torso.getWorldPosition(insetPos).applyMatrix4(cam.matrixWorldInverse).z;
    insetPos.applyMatrix4(cam.projectionMatrix);
    for(let i=0;i<2;i++)projectSteel(i,w,h);
    const x=Math.round((insetPos.x*.5+.5)*w-side/2),y=Math.round((.5-insetPos.y*.5)*h-side/2);
    insetRect.value.set(x,h-y-side,side,side);
    insetCam.copy(cam,false);insetCam.setViewOffset(w,h,x,y,side,side);insetCam.layers.set(maskLayer);
    const target=renderer.getRenderTarget(),bg=scene.background,alpha=renderer.getClearAlpha(),shadows=renderer.shadowMap.autoUpdate;
    renderer.getClearColor(insetClear);
    try{
      for(const m of chargeMeshes){
        if(!m.visible || !m.layers.test(cam.layers))continue;
        savedChargeMeshes.push([m,m.material,m.layers.mask]);
        m.layers.set(maskLayer);
        m.material=daggers.some(d=>m===d.mesh && m.material===d.original)?steelID:m.isSkinnedMesh?blockers:rigidBlockers;
      }
      scene.background=null;renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(inset);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,insetCam);
    }finally{
      for(const [m,mat,mask] of savedChargeMeshes){m.material=mat;m.layers.mask=mask;}
      savedChargeMeshes.length=0;
      scene.background=bg;renderer.shadowMap.autoUpdate=shadows;
      renderer.setRenderTarget(target);renderer.setClearColor(insetClear,alpha);
    }
  }
  const cutCentres=[[-.39,.88],[-.16,.57],[.07,.93],[.33,.65],[-.28,.40],[.24,.37]];
  const cutAngles=[.46,-.56,.74,-.52,.67,-.70];
  // A two-frame reflection underneath the white hit skin, localized to the victim.
  const flurryReflection=new T.PointLight(0xe9eaf0,.40,2.35,2);
  flurryReflection.name='fx:flurry/reflection';flurryReflection.visible=false;scene.add(flurryReflection);
  const chargeRoot=new T.Vector3(),chargeTip=new T.Vector3();
  const flurryRows=bladeHistory(), flurryAnchor=new T.Vector3();
  const cuts=Array.from({length:6*enemies.length},()=>({time:-Infinity,point:new T.Vector3()}));
  let chargeInterrupted=false,lastHoldTime=0;
  let cueSince=0,lastCue=0,cutIndex=0,lastFlurry=null,pass=0,passEnd=-Infinity;
  function resetFlurry(){
    for(const mesh of flurryMasks.keys())freeFlurry(mesh);
    for(const enemy of flurryVictims.keys())if(enemy.matKey==='flash')setMat(enemy,M.flash);
    flurryVictims.clear();flurryLift.clear();flurryReflection.visible=false;
    for(const cut of cuts){cut.time=-Infinity;cut.firstDraw=false;}
    chargeGlow.visible=false;
    chargeInterrupted=false;lastHoldTime=0;lastFlurry=null;lastCue=pass=0;passEnd=-Infinity;
    for(const layer of [flurryInk,flurryGround]){layer.begin();layer.end();}
  }
  flurryControl.value=flurryMode;
  flurryControl.onchange=()=>{
    flurryMode=flurryControl.value;
    for(const [mesh,mask] of flurryMasks)mesh.layers.mask=flurryMode==='0'?mask:0;
    document.getElementById('view').focus({preventScroll:true});
  };
  function paintCharge(){
    if(!P.holding || P.holdT<lastHoldTime)chargeInterrupted=false;
    lastHoldTime=P.holdT;
    if(P.holding && (P.dodge || P.hurtT>.55))chargeInterrupted=true;
    const tier=flurryMode==='1' && P.holding && !P.atk && !chargeInterrupted && heroKey==='nin'?P.chargeCue:0;
    if(tier!==lastCue){lastCue=tier;cueSince=P.holdT;}
    const elapsed=P.holdT-cueSince,full=tier===2;
    const beat=.5+.5*Math.cos(elapsed*2*Math.PI*(full?9.5:4));
    accent.value=tier && elapsed<4/60-1e-6?1-elapsed*12:0;
    pulse.value=tier?Math.min(1,.06+.82*beat+accent.value*(full?.34:.18)):0;
    chargeLevel.value=Number(full);
    chargeGlow.visible=tier>0;
  }
  function recordFlurryHit(e,a){
    const cut=cuts[cutIndex++%cuts.length],n=a.hitN-1;
    const body=boars.get(e);
    // A point on the beast's near flank stays attached through tilt and recoil.
    // Stagger the wounds down the flank: alternate directions without sharing a pivot.
    cut.point.set(cutCentres[n][0],cutCentres[n][1],.18);
    Object.assign(cut,{body,e,n,attack:a,gx:e.x+.65*Math.cos(P.aim),gz:e.z+.65*Math.sin(P.aim),aim:P.aim,time:visualClock,firstDraw:true,angle:cutAngles[n]+.16*Math.sin(P.aim)});
    sweepSkins.get(e).angle=cut.angle;
    flurryVictims.set(e,2);
    if(e.vy>0)flurryLift.add(e);
  }
  function sizeFlurryCut(cut){
    const skin=sweepSkins.get(cut.e);
    if(skin.attack!==cut.attack){skin.attack=cut.attack;skin.spanSum=skin.count=0;}
    // The orthographic camera looks along Y/Z. Find the projected width of the
    // actual quills and body after recoil, rather than the width of their shadow.
    cut.body.updateWorldMatrix(true,false);
    const m=cut.body.matrixWorld.elements,pos=cut.body.geometry.attributes.position;
    let left=Infinity,right=-Infinity;
    for(let i=0;i<pos.count;i++){
      const x=m[0]*pos.getX(i)+m[4]*pos.getY(i)+m[8]*pos.getZ(i);
      left=Math.min(left,x);right=Math.max(right,x);
    }
    const span=right-left;
    if(cut.n<5){skin.spanSum+=span;skin.count++;}
    const reference=cut.n===5 && skin.count?skin.spanSum/skin.count:span;
    // The ink occupies roughly three quarters of its transparent atlas cell.
    cut.length=reference*1.49*(cut.n===5?1.52:1);
  }
  function paintFlurryHits(draw){
    // Oldest first even when a later attack wraps the pool.
    for(let i=0;i<cuts.length;i++){
      const cut=cuts[(cutIndex+i)%cuts.length];
      if(!Number.isFinite(cut.time))continue;
      if(cut.firstDraw){cut.time=visualClock;cut.firstDraw=false;sizeFlurryCut(cut);}
      const frames=(visualClock-cut.time)*60;
      if(!draw)continue;
      const final=cut.n===5;
      if(final && frames<24-1e-6){
        stamp(flurryGround,'trace_02',cut.gx,.032,cut.gz,2.15,.57,cut.aim+.32,false,ink,1-frames/24);
      }
      if(!cut.e.root.visible)continue;
      if(frames>=10-1e-6)continue;
      const t=clamp(frames/7,0,1),shrink=clamp((frames-1)/9,0,1);
      const alpha=1-Math.pow(shrink,1.4);
      const {x,y,z}=cut.body.localToWorld(flurryAnchor.copy(cut.point));
      const width=.60*(final?1.53:1)*(1-.80*shrink);
      stamp(flurryInk,'trace_02',x,y,z,cut.length,width,cut.angle,true,ink,alpha);
      if(!LOWQ && frames<7-1e-6){
        const count=final?10:2+cut.n%2;
        for(let i=0;i<count;i++){
          const a=cut.angle+((i*7%count)/(count-1)-.5)*(final?.56:.84);
          const reach=.10+.065*i+t*(final?1.19:.63)*(.78+.22*(i%3)/2);
          const size=(final?.44:.18)+.04*(i%3);
          stamp(flurryInk,'dirt_03',x+Math.cos(a)*reach,y+.08+Math.sin(a)*reach*.71,z-Math.sin(a)*reach*.71,
            size,size*.54,a,true,ink,1-t*t);
        }
      }
    }
  }
  function paintFlurryBlade(a){
    TR.mesh.visible=false;for(const m of slashes)m.visible=false;
    const mid=a.su+2.5*a.gap,second=a.t>=mid;
    const start=second?mid:a.su*.25,end=a.su+(second?5:2)*a.gap;
    if(lastFlurry!==a || pass!==Number(second)){
      lastFlurry=a;pass=Number(second);flurryRows.count=0;flurryRows.head=0;passEnd=-Infinity;
    }
    if(a.t<start)return;
    if(a.t>=end && !Number.isFinite(passEnd))passEnd=visualClock;
    const fade=Number.isFinite(passEnd)?clamp(1-(visualClock-passEnd)*60/3,0,1):1;
    if(!fade)return;
    const h=flurryRows,row=h.rows[h.head];
    row.tip.fromArray(STYLE_API.weaponTip());row.root.copy(guardPoint());row.time=visualClock;
    viewBasis.setFromMatrix4(cam.matrixWorldInverse);
    for(let i=0;i<2;i++){
      if(i){sampleLeft(leftGrip,chargeRoot);sampleLeft(leftTip,chargeTip);}
      else{chargeRoot.copy(row.root);chargeTip.copy(row.tip);}
      const knife=liveKnives[i];
      projected.subVectors(chargeRoot,chest).applyMatrix3(viewBasis);knife.x=projected.x;knife.y=projected.y;
      projected.subVectors(chargeTip,chest).applyMatrix3(viewBasis);knife.z=projected.x;knife.w=projected.y;
    }
    h.head=(h.head+1)%h.rows.length;h.count=Math.min(8,h.count+1);
    moonMat.uniforms.heavyCut.value=true;moonMat.uniforms.simpleCut.value=LOWQ;
    basicBlade.mesh.layers.set(look!==0 || NIN.rage>.02 || darkness>0 || GRADE.uniforms.ultDim.value>0?1:0);
    drawBasicMoon(h,true,fade);
  }

  const originalHits = doHits;
  doHits = function(a) {
    const ultimate=a.name==='chainhit' && heroKey==='nin';
    if(flurrySwing(a)){
      const r=rI,d=dI,s=sI;originalHits(a);
      maskFlurryPool(rings,r,rI);maskFlurryPool(dusts,d,dI);maskFlurryPool(sparks,s,sI);return;
    }
    if(basicSwing(a)){
      const ringStart=rI,dustStart=dI,sparkStart=sI;
      originalHits(a);
      maskSlots(rings,ringStart,rI);maskSlots(dusts,dustStart,dI);maskSlots(sparks,sparkStart,sI);
      return;
    }
    if (!ultimate && a !== shadowAttack) return originalHits(a);
    const ringsAt=rI, dustAt=dI, sparksAt=sI;
    originalHits(a);
    tagNew(rings,ringsAt,rI,ultimate); tagNew(dusts,dustAt,dI,ultimate); tagNew(sparks,sparksAt,sI,ultimate);
  };
  const after = HEROES.nin.style.afterHit;
  HEROES.nin.style.afterHit = function(e,a,kill,broke) {
    after.call(this,e,a,kill,broke);
    basicRelease(hitLight);freeFlurry(hitLight);
    if(!flurrySwing(a)){flurryVictims.delete(e);flurryLift.delete(e);}
    if(basicSwing(a)){release(hitLight);basicMask(hitLight);flashIntensity=hitLight.intensity;recordBasicHit(e,a);flashes.delete(e);ultVictims.delete(e);return;}
    basicVictims.delete(e);lifted.delete(e);
    if(flurrySwing(a)){
      release(hitLight);maskFlurry(hitLight);flashIntensity=hitLight.intensity;recordFlurryHit(e,a);flashes.delete(e);ultVictims.delete(e);return;
    }
    if(a===ultAttack && a.name==='chainhit'){
      const step=strikes[strikeCount-1];
      if(!Number.isFinite(step.hit) || e===step.target){
        step.hit=visualClock; step.hx=e.x; step.hz=e.z;
      }
      tag(hitLight,true); flashIntensity=hitLight.intensity; ultVictims.add(e);
      return;
    }
    ultVictims.delete(e);
    if (a !== shadowAttack) {
      release(hitLight);
      if (flashes.delete(e) && e.matKey === 'flash') setMat(e, M.flash);
      return;
    }
    tag(hitLight); flashIntensity=hitLight.intensity;
    path.contact=visualClock;
    if (kill) {
      path.killed=true;
      killSerial++;
      path.level=chainLevel();
      previousKill=lastKill; lastKill=clock;
      veilTier=visualClock-veilHit<=2 ? Math.min(3,veilTier+1) : 1;
      veilFrom=finalDarkness();
      veilHit=visualClock;
      veilRage=NIN.edge>0;
      veilDepth=.46+.105*(veilTier-1)+(veilRage ? .12 : 0);
      veilRise=Math.max(.05,4/60*Math.abs(veilDepth-veilFrom)/veilDepth);
      veilRelease=-Infinity;
    }
    Object.assign(impacts[impactIndex++ % impacts.length], {
      enemy:e, veilTier, sprayAngle:Math.atan2((path.z-e.z)*Math.SQRT1_2,e.x-path.x), print:sourceGhost, printGeneration:sourceGhost?.shadowGeneration, visualTime:visualClock, x:e.x, z:e.z, blinkLength:Math.hypot(path.dx,path.dz), away:Math.atan2(e.z-P.z,e.x-P.x), serial:killSerial, angle:Math.atan2(e.fDz,e.fDx), time:clock, kill, tier:path.level, rage:NIN.edge>0
    });
    flashes.set(e,0);
  };
  const kits = updateKits;
  updateKits = function(dt) { clock+=dt; kits(dt); };

  function drawPath(t) {
    if (t>=.15) return;
    const f=t/.15, a=Math.atan2(path.dz,path.dx), len=Math.hypot(path.dx,path.dz);
    const tier=path.level-1, taper=1-clamp((t-.032)/.118,0,1);
    const opening=1+.22*clamp((.06-t)/.026,0,1);
    const w=2.55*tiers[tier]*opening*(.17+.83*taper*taper);
    const x=path.x+path.dx*.5, z=path.z+path.dz*.5;
    edge.copy(path.rage ? ink : reds[tier]);
    const offset=w*.13, opacity=1-f*f;
    stamp(pigment,'trace_02',x,.25,z,len,w*1.68,a,false,edge,opacity);
    if (path.rage) stamp(warm,'trace_02',x-Math.sin(a)*offset,.26,z+Math.cos(a)*offset,len,w*.72,a,false,gold,opacity);
    if (path.rage) stamp(pigment,'trace_02',x,.255,z,len,w*1.18,a,false,red,opacity);
    stamp(pigment,'trace_02',x-Math.sin(a)*offset,.26,z+Math.cos(a)*offset,len,w,a,false,path.rage ? gold : ink,opacity);
  }
  function drawImpact(hit,t) {
    if (t>=.6) return;
    const {x,z,angle:a}=hit, c=Math.cos(a), s=Math.sin(a);
    stamp(pigment,'scratch_01',x+c*.22,.04,z+s*.22,1.45,.55,a-.4,false,ink,.8*(1-t/.6));
    if (t<.18) {
      const f=t/.18, l=.9+f*.95;
      stamp(pigment,'dirt_01',x+c*l,.62+f*.28,z+s*l,1.6,.65,a,false,ink,1-f);
    }
    if (!hit.kill || t>=.26) return;
    const grade=hit.tier-1, scale=[1,1.09,1.24][grade];
    const ox=x+.72*Math.cos(hit.away), oz=z+.72*Math.sin(hit.away);
    const cut=Math.atan2(-s*Math.SQRT1_2,c);
    // The silhouette of each fan follows the hit, with a reproducible lean,
    // mirrored source and different proportions on successive kills.
    const variation=Math.sin(hit.serial*2.4+a), mirror=variation<0 ? -1 : 1;
    const sweep=cut+.31*variation, f=t/.26, fade=1-f*f;
    const sprayWidth=1+.26*clamp((5-hit.blinkLength)/2,0,1);
    for (let lobe=-1; lobe<=1; lobe++) {
      if (LOWQ && lobe===-1) continue;
      const main=lobe===0, heading=sweep+lobe*(.44+.14*variation);
      const travel=(main ? 1.60 : 1.38+.24*lobe)*scale*(.85+.75*f);
      const dx=Math.cos(heading)*travel, dy=Math.sin(heading)*travel;
      const texture=(hit.serial+Math.abs(lobe))%2 ? 'dirt_03' : 'dirt_01';
      stamp(pigment,texture,ox+dx,.95+dy*Math.SQRT1_2,oz-dy*Math.SQRT1_2,
        (main ? 3.6 : 1.72)*scale*(1+.17*variation),
        (main ? (grade===0 ? 1.70 : 1.10) : .78)*scale*mirror*sprayWidth,heading+.22*variation,true,ink,fade);
    }
    if (t>=.2) return;
    const phase=t/.2, light=Math.max(0,1-3.6*phase);
    // Both cuts are anchored on the far flank. The dry parallel bristles
    // follow the dominant cut, and retain their separated, torn edges.
    const slash=cut+.54*mirror, brush=slash-Math.atan2(.42,2.30);
    stamp(pigment,'scratch_01',ox,1.03,oz,4.45*scale,1.65*scale,brush,true,
      hit.rage ? ink : reds[grade],fade);
    for (const branch of [0,1]) {
      const angle=slash+branch*1.36;
      const length=(branch ? 2.72 : 3.36)*scale*Math.min(1,.78/Math.max(.01,Math.abs(Math.sin(angle))));
      const width=(.24+1.20*(1-phase)*(1-phase))*scale;
      stamp(pigment,'slash_03',ox,1.04,oz,length,width,angle,true,hit.rage ? ink : reds[grade],fade);
      if (hit.rage) {
        stamp(warm,'slash_03',ox,1.06,oz,length*.92,width*.63,angle,true,gold,fade);
        stamp(pigment,'slash_03',ox,1.05,oz,length*.96,width*.75,angle,true,red,fade);
        stamp(pigment,'slash_03',ox,1.06,oz,length*.92,width*.60,angle,true,gold,fade);
      } else if (light>0) {
        stamp(gleam,'slash_03',ox,1.06,oz,length*.95,width*.42,angle,true,white,light);
      }
    }
  }
  function drawInkBlade(attacking) {
    edge.copy(path.rage ? ink : red);
    drawBlade();
    if (attacking) drawFront(at(0),red,path.rage ? gold : white,edge);
  }

  const iceWash=new T.Color(0x345b68), ember=new T.Color(0x924329);
  const frost=new T.Color(0x80d7db), navy=new T.Color(0x173441);
  const vermilion=new T.Color(0xff2d19), bloodCore=new T.Color(0xff4332);
  const amber=new T.Color(0xffc84e);
  const garnet=new T.Color(0x902638), scarlet=new T.Color(0xfe3848), pearl=new T.Color(0xffeef2);
  const floor=batch('contact-shade',T.NormalBlending,-2,32);
  // Each target moves and scales the same warning rectangle. Share its static
  // vertex buffer as successive dashes bring new enemies into the render pass.
  const warningQuad=enemies[0].tele.geometry;
  for(const enemy of enemies){
    if(enemy.tele.geometry===warningQuad) continue;
    enemy.tele.geometry.dispose();
    enemy.tele.geometry=warningQuad;
  }
  // Project the mark onto the warning plane along the orthographic camera ray.
  // This leaves the original warning visible even when a cut passes in front.
  const markMat=marks.mesh.material;
  markMat.uniforms.warnings={value:warnings};
  markMat.vertexShader='varying vec2 warningGround;\n'+markMat.vertexShader.replace('toApex=',
    'warningGround=world.xz-vec2(0.,world.y-.06); toApex=');
  markMat.uniforms.maskReady={value:false};
  markMat.fragmentShader='varying vec2 warningGround; uniform bool maskReady; uniform vec4 warnings['+warnings.length+'];\n'+
    markMat.fragmentShader.replace('float shape=',`
      float guard=1.;
      for(int i=0;i<${warnings.length};i++){
        vec4 w=warnings[i]; vec2 d=warningGround-w.xy;
        float along=dot(d,w.zw), across=abs(dot(d,vec2(-w.w,w.z)));
        float outside=max(max(-along,along-5.2),across-.85);
        guard*=smoothstep(0.,.20,outside);
      }
      float shape=`);
  // Erode both edges of the same curved brush to centre the core on its bristles.
  markMat.fragmentShader=markMat.fragmentShader.replace('gl_FragColor=vec4(rgb,alpha);',`
    if(st.x<.25 && st.y>.5 && st.y<.75){
      vec2 q=(st-vec2(2.,514.)/1024.)*(1024./252.);
      vec2 scratchUV=(vec2(770.,770.)+252.*q)/1024.;
      float bristle=texture2D(stamps,scratchUV).a;
      float inner=min(texture2D(stamps,st+vec2(0.,.017)).a,texture2D(stamps,st-vec2(0.,.017)).a);
      rgb=mix(vec3(.46,.052,.075),dye.rgb,smoothstep(.53,.97,inner)*(.84+.16*bristle));
      alpha*=.91+.09*bristle;
    }
    if(maskReady && guard<1.){
      float actor=1.;
      for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++)
        actor=min(actor,texture2D(silhouette,(gl_FragCoord.xy+vec2(float(x),float(y))*2.)*pixelSize).g);
      guard=max(guard,step(.999,actor));
    }
    gl_FragColor=vec4(rgb,alpha*guard);`);
  markMat.fragmentShader=markMat.fragmentShader.replace('vec3(.46,.052,.075)','(ultKind>1.5 ? vec3(.54,.29,.07) : vec3(.46,.052,.075))');
  const floorMat=floor.mesh.material;
  floorMat.uniforms.warnings={value:warnings};
  floorMat.vertexShader='varying vec2 ground;\n'+floorMat.vertexShader.replace('toApex=', 'ground=world.xz; toApex=');
  floorMat.fragmentShader='varying vec2 ground; uniform vec4 warnings['+warnings.length+'];\n'+floorMat.fragmentShader.replace('float shape=',`
    for(int i=0;i<${warnings.length};i++){
      vec4 w=warnings[i]; vec2 d=ground-w.xy;
      if(dot(d,w.zw)>-.15 && dot(d,w.zw)<5.4 && abs(dot(d,vec2(-w.w,w.z)))<1.) discard;
    }
    float shape=`);
  // The additive glint uses the shade's actual geometry, alpha and warning
  // exclusions. It can only light pixels that have received the blue wash.
  const groundLight=floorMat.clone();
  groundLight.uniforms=floorMat.uniforms;
  groundLight.blending=T.AdditiveBlending;
  groundLight.fragmentShader=groundLight.fragmentShader.replace('vec4(rgb,alpha)',
    'vec4(vec3(.42,.78,.86),alpha*pow(shape,3.)*.54)');
  const groundGlow=new T.Mesh(floor.mesh.geometry,groundLight);
  groundGlow.name='fx:shadow/ground-glow';groundGlow.frustumCulled=false;groundGlow.renderOrder=-1;
  groundGlow.visible=false;scene.add(groundGlow);
  function drawIcePath() {
    const t=visualClock-path.visualTime;
    if(!Number.isFinite(path.time) || t>=.17) return;
    const a=Math.atan2(path.dz,path.dx),x=path.x+path.dx*.5,z=path.z+path.dz*.5;
    const fade=t<.04 ? 1 : .40*(1-t/.17), len=Math.hypot(path.dx,path.dz);
    stamp(warm,'spark_07',x,.55,z,len,1.05,a,false,path.rage ? amber : frost,fade);
    stamp(warm,'trace_02',x,.56,z,len,.085,a,false,white,fade);
  }
  function drawIceBlade(attacking) {
    if(!attacking) return;
    const row=at(0), t=clock-path.time,angle=Math.atan2(path.dz*Math.SQRT1_2,-path.dx);
    const recoil=1-.86*clamp((t-.10)/.13,0,1),len=(3.35+.15*(path.level-1))*recoil,depth=2.12*recoil;
    bladeApex.copy(row.tip);
    const c=Math.cos(angle),s=Math.sin(angle);
    const dx=.375*len*c+.015*depth*s,dy=.375*len*s-.015*depth*c;
    const x=row.tip.x+dx,y=row.tip.y+dy*Math.SQRT1_2,z=row.tip.z-dy*Math.SQRT1_2;
    stamp(front,'frost_arc',x,y,z,len,depth,angle,true,path.rage ? amber : frost,1);
    const elapsed=visualClock-path.visualTime;
    if(elapsed<.051) stamp(floor,'slash_02',x,.025,z,len*1.04,depth*.74,-angle,false,navy,.57*(1-elapsed/.051));
  }
  function drawIceImpact(hit) {
    if(!Number.isFinite(hit.time)) return;
    const t=visualClock-hit.visualTime-3/60,life=hit.kill ? .235 : .15;
    if(t < -1e-6 || t>=life) return;
    const tier=hit.tier-1, fade=1-Math.pow(clamp(t/life,0,1),1.55);
    const angle=Math.atan2(-Math.sin(hit.angle)*Math.SQRT1_2,Math.cos(hit.angle));
    const length=hit.kill ? 7.2+.41*tier : 5.2, c=Math.cos(angle),s=Math.sin(angle);
    const x=hit.x+c*1.30+Math.cos(hit.away)*.88,z=hit.z-s*.92+Math.sin(hit.away)*.88,y=1.04+s*.92;
    const hue=hit.rage ? amber : frost, wash=hit.rage ? ember : iceWash;
    const swell=t>=.025 && t<.042 ? 1 : .35;
    // Lightning filaments spread along the incision. The central cutting edge stays narrow.
    const breadth=(hit.kill ? 2.18+.065*tier : 2.04)*fade;
    stamp(warm,'spark_07',x,y,z,length,breadth,angle,true,wash,fade*.91);
    stamp(warm,'spark_02',x,y+.015,z,length*.85,breadth*.51,angle,true,hue,fade);
    stamp(warm,'trace_02',x,y+.02,z,length,.29*swell,angle,true,white,fade);
    if(t<.05) stamp(floor,'spark_07',x,.025,z,length*1.04,breadth*1.20,-angle,false,navy,.65*(1-t/.05));
    const n=hit.kill ? (LOWQ ? 3 : 5)+tier : 2;
    for(let i=0;i<n;i++){
      const q=(i+.5)/n, offset=(i%2 ? 1 : -1)*(.25+.85*t+.26*Math.sin(i*2.7));
      const ax=c*(q-.48)*length-s*offset, ay=s*(q-.48)*length+c*offset;
      stamp(warm,'star_04',x+ax,y+ay*.707,z-ay*.707,.30+.21*q,.46+.13*q,angle+i,true,
        hit.rage ? gold : white,fade);
    }
  }
  // Freeze the actual coloured, skinned pose into the ghost pool. Each slot
  // owns one atlas cell until the shared ghost emitter reuses that slot.
  const echoSize=224, echoColumns=4, echoRows=Math.ceil(GH.length/echoColumns)+1;
  const echoSheet=new T.WebGLRenderTarget(echoSize*echoColumns,echoSize*echoRows,{stencilBuffer:false});
  echoSheet.texture.generateMipmaps=false;
  const echoCam=new T.OrthographicCamera(-1.65,1.65,1.65,-1.65,.1,35);
  const echoClear=new T.Color(), paperParts=[];
  const colouredPrint={value:false};
  const echoRoot=HEROES.nin.root;
  echoRoot.traverse(o=>{
    if(!o.isSkinnedMesh) return;
    const src=o.material;
    const printMat=new T.MeshBasicMaterial({map:src.map,color:src.color,skinning:true,side:src.side});
    const scarf=o.name==='costume:sash';
    printMat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 faceNormal;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nfaceNormal=normalMatrix*mat3(bindMatrixInverse*(boneMatX*skinWeight.x+boneMatY*skinWeight.y+boneMatZ*skinWeight.z+boneMatW*skinWeight.w)*bindMatrix)*normal;');
      shader.uniforms.colouredPrint=colouredPrint;
      shader.fragmentShader='uniform bool colouredPrint; varying vec3 faceNormal;\n'+shader.fragmentShader.replace('#include <encodings_fragment>',`
        vec3 base=LinearTosRGB(gl_FragColor).rgb;
        float light=.5+.5*dot(normalize(faceNormal),normalize(vec3(-.65,.8,.45)));
        float tone=clamp(.90*dot(base,vec3(.28,.54,.18))+.62*light-.18,0.,1.);
        gl_FragColor.rgb=${scarf ? 'mix(vec3(.17,.045,.055),vec3(.42,.15,.17),tone)' :
          'mix(vec3(.029,.040,.042),vec3(.52,.54,.50),tone)'};
        if(colouredPrint){
          vec3 moon=vec3(.34,.39,.52)+base*vec3(.48,.47,.42)+.20*light;
          gl_FragColor.rgb=mix(moon,vec3(.37,.085,.13)+base*.34,
            ${scarf ? '1.' : 'smoothstep(.07,.24,base.r-max(base.g,base.b))'});
        }
      `);
    };
    printMat.customProgramCacheKey=()=>scarf ? 'echo-scarf' : 'echo-ink';
    paperParts.push({mesh:o,printMat});
  });
  function exposeEcho(g, contact=false, sheet=echoSheet, ownSlot, columns=echoColumns, size=echoSize, rowOffset=0) {
    const id=GH.indexOf(g), slot=ownSlot ?? (contact ? GH.length+id%echoColumns : id);
    const view=sheet.viewport, cut=sheet.scissor;
    const x=(slot%columns)*size,y=rowOffset+Math.floor(slot/columns)*size;
    view.set(x,y,size,size); cut.copy(view); sheet.scissorTest=true;
    const p=echoRoot.position; echoCam.position.set(p.x,p.y+10.82,p.z+10); echoCam.lookAt(p.x,p.y+.82,p.z);
    const target=renderer.getRenderTarget(),auto=renderer.autoClear,alpha=renderer.getClearAlpha(),shadows=renderer.shadowMap.autoUpdate;
    renderer.getClearColor(echoClear);
    try{
      for(const part of paperParts){part.original=part.mesh.material; part.mesh.material=part.printMat;}
      renderer.shadowMap.autoUpdate=false;renderer.autoClear=false;
      renderer.setRenderTarget(sheet); renderer.setClearColor(0,0);renderer.clear();
      renderer.render(echoRoot,echoCam);
      if(contact){g.contactSlot=slot;g.contactRevision=g.shadowGeneration;}
      else {g.printSlot=slot;g.printRevision=g.shadowGeneration;}
    }finally{
      for(const part of paperParts)part.mesh.material=part.original;
      renderer.setRenderTarget(target);renderer.setClearColor(echoClear,alpha);
      renderer.autoClear=auto;renderer.shadowMap.autoUpdate=shadows;
    }
  }
  let sourceGhost=null;
  const echoQuad=new T.PlaneGeometry(3.3,3.3);
  const crowdHudShader=`uniform vec2 barGround[${warnings.length}]; uniform float visibleMarks[${warnings.length}];
    float clearStarHud(vec2 ground){
      float keep=1.;
      for(int i=0;i<${warnings.length};i++){
        vec2 hud=(ground-barGround[i])*vec2(1.,-.70710678);
        keep*=smoothstep(.085,.115,max(abs(hud.x)-.53,abs(hud.y-.01)-.117));
        for(int j=0;j<3;j++){
          if(float(j)>=visibleMarks[i])break;
          vec2 jewel=abs(hud-vec2((float(j)-1.)*.2,.24));
          keep*=smoothstep(.16,.19,jewel.x+jewel.y);
        }
      }
      return keep;
    }`;
  function silhouette(){
    const m=new T.Mesh(echoQuad,new T.ShaderMaterial({
      uniforms:{photo:{value:echoSheet.texture},cell:{value:new T.Vector2()},strength:{value:0},underActor:{value:false},chest:{value:chest}},
      vertexShader:`uniform vec3 chest; uniform bool underActor; varying vec2 coord,toBody;
        void main(){coord=uv;vec4 pt=modelMatrix*vec4(position,1.);
          toBody=(mat3(viewMatrix)*(pt.xyz-chest)).xy;gl_Position=projectionMatrix*viewMatrix*pt;
          // Keep the photographed shape upright, but depth-test it just above the floor.
          if(underActor){
            float drop=pt.y-.045;
            vec4 floorPoint=projectionMatrix*viewMatrix*(pt-vec4(0.,drop,drop,0.));
            gl_Position.z=floorPoint.z;
          }
        }`,
      fragmentShader:`uniform sampler2D photo;uniform vec2 cell;
        uniform float strength;uniform bool underActor;varying vec2 coord,toBody;
        void main(){
          vec2 grid=vec2(${echoColumns}.,${echoRows}.),uv=(cell+coord)/grid;
          vec4 p=texture2D(photo,uv);
          float keep=smoothstep(.83,1.22,length(toBody/vec2(.65,.97)));
          vec3 color=underActor ? p.rgb*vec3(.64,.58,.60) : p.rgb;
          gl_FragColor=vec4(color,p.a*strength*keep);
        }`,
      transparent:true,depthWrite:false
    }));
    m.rotation.x=-Math.PI/4; m.name='fx:shadow/afterimage'; m.frustumCulled=false; m.visible=false;
    m.renderOrder=1;scene.add(m);return m;
  }
  const silhouettes=Array.from({length:7},silhouette);
  function echoPrint(m,g,x,y,z,scale,flip,opacity,contact=false){
    if((contact ? g.contactRevision : g.printRevision)!==g.shadowGeneration) return;
    const slot=contact ? g.contactSlot : g.printSlot;
    m.visible=true;m.position.set(x,y+.82*scale,z);m.scale.set(flip*scale,scale,1);
    const u=m.material.uniforms;u.cell.value.set(slot%echoColumns,Math.floor(slot/echoColumns));
    u.strength.value=opacity;
    u.underActor.value=style.id==='e';
    m.renderOrder=u.underActor.value ? -1 : 1;
  }
  function drawEchoPath(t) {
    if(!sourceGhost || t>=.42) return;
    const n=path.level>1 ? 2 : LOWQ ? 3 : 4;
    for(let i=0;i<n;i++){
      const u=i/n, fade=clamp(1-t/(.20+.062*i),0,1), p=sourceGhost.g.position;
      echoPrint(silhouettes[i],sourceGhost,p.x+path.dx*u,p.y,p.z+path.dz*u,1,1,(.66+.19*u)*fade);
    }
  }
  function drawScarletBlade(attacking) {
    if(attacking && !(style.id==='d' && flashActive())) drawFront(at(0),garnet,path.rage ? gold : pearl,garnet);
  }
  function drawEchoImpact(hit) {
    if(!Number.isFinite(hit.time)) return;
    const t=visualClock-hit.visualTime-1/60, tier=hit.tier-1;
    const setback=tier ? 1.70 : hit.rage ? 1.72 : .88;
    const x=hit.x+setback*Math.cos(hit.away), z=hit.z+setback*Math.sin(hit.away);
    const base=Math.atan2(-Math.sin(hit.angle)*.707,Math.cos(hit.angle));
    for(let i=0;i<(hit.kill ? 3 : 1);i++){
      const age=t-i*2/60;
      if(age<-.00001 || age>.13) continue;
      const a=base+[-.52,1.18,.28][i], fade=clamp(1-age/.13,0,1);
      const scale=hit.kill ? (tier ? 1.34+.11*tier : 1)*(hit.rage ? 1.09 : 1) : 1.08, off=(i-1)*.44;
      let cutX=x-Math.sin(a)*off, cutZ=z;
      if(hit.kill && hit.print && hit.print.shadowGeneration===hit.printGeneration){
        // Each echo arrives from its own side of the target. Read the same
        // bounded pose slice as the travel prints, without touching hit logic.
        const chain=tier>0, m=silhouettes[chain ? i%2 : 4+i], side=i===1 ? 1 : -1;
        const distance=(1.55+.18*i+.36*tier)*(hit.rage ? 1.30 : 1)*side*(1-.25*clamp(age/.13,0,1));
        const dx=Math.cos(a)*distance, dy=Math.sin(a)*distance, size=chain ? 1.18 : hit.rage ? 1.04 : 1;
        if(!LOWQ || i!==1)echoPrint(m,hit.print,x+dx,.04+Math.max(0,dy)*.22,z-dy*1.12,size,dx>0 ? -1 : 1,(.73+.06*tier)*fade,true);
        cutX+=dx*.31; cutZ-=dy*.27;
      }
      const len=(hit.kill ? 3.3+.33*i : 3.65)*scale, width=(hit.kill ? 1.15 : .90)*scale;
      const layer=hit.rage || i===2 ? warm : pigment;
      stamp(layer,'spark_07',cutX,1.1+off*.25,cutZ,len,width*(i===2 ? .86 : .64),a,true,hit.rage ? ember : garnet,fade);
      stamp(layer,'scratch_01',cutX,1.11+off*.25,cutZ,len*1.08,width*.46,a,true,hit.rage ? amber : red,fade*.84);
      stamp(layer,'trace_02',cutX,1.12+off*.25,cutZ,len*.91,.12*width,a,true,hit.rage ? gold : i===2 ? white : moon,fade);

    }
  }
  function drawFinalEchoes(){
    darkness=shadowParts.veil ? finalDarkness() : 0;
    if(!shadowParts.echoes) return;
    const t=visualClock-path.visualTime;
    if(!sourceGhost || t>.30) return;
    const start=sourceGhost.g.position;
    for(let i=0;i<3;i++){
      const life=.30-i/60, u=i/3;
      if(t>=life) continue;
      const fade=clamp((t-.12)/(life-.12),0,1);
      echoPrint(silhouettes[i],sourceGhost,start.x+path.dx*u,start.y,start.z+path.dz*u,1,1,
        (.94-.045*i)*(1-fade*fade));
    }
  }
  function drawEchoCuts(){
    const attack=shadowAttack, target=attack?.target;
    if(!sourceGhost || !target || path.killed || P.atk!==attack) return;
    if(Number.isFinite(path.contact) || attack.hitN) return;
    // Each echo leaves one brief incision on the victim, in travel order.
    const i=Math.min(2,Math.floor(3*attack.t/attack.su));
    const cut=Math.atan2(-path.dz*Math.SQRT1_2,path.dx);
    const angle=cut+[.82,-.58,1.35][i], strength=.74+.13*i;
    const length=1.53+.62*i, width=.55+.50*i;
    const x=target.x, z=target.z, height=.82+.10*i;
    stamp(marks,'spark_07',x,height,z,length,width,angle,true,garnet,strength);
    stamp(marks,'scratch_01',x,height+.01,z,length,width*.88,angle-.12,true,path.rage ? amber : red,strength);
    stamp(marks,'trace_02',x,height+.02,z,length,width*.82,angle,true,garnet,strength);
    stamp(marks,'trace_02',x,height+.02,z,length*.96,.24+.16*i,angle,true,path.rage ? gold : white,strength);
  }
  function drawFinalBlade(attacking){
    if(shadowParts.trail){
      const redKill=path.killed && shadowParts.kill==='red';
      edge.copy(redKill ? red : path.killed ? white : path.rage ? amber : red);
      // During the existing six-sample fade, keep the newest end on the live blade.
      // Its original timestamp stays fixed, so following the idle pose adds no lifetime.
      const tail=!attacking && !P.atk && heroKey==='nin' && trail.count>1 && clock-at(1).time<=.10;
      if(tail){
        at(0).tip.fromArray(STYLE_API.weaponTip());
        at(0).root.copy(guardPoint());
      }
      if(attacking || tail){
        drawBlade(true);
        if(at(0).phase>=downswing){
          const opacity=tail ? clamp(1-(clock-at(0).time)/.10,0,1) : 1;
          drawFront(at(0),edge,!path.killed && path.rage ? gold : white,edge,opacity);
        }
      }
    }
    if(shadowParts.cuts) drawEchoCuts();
  }

  function drawFinalImpact(hit){
    if(!hit.kill || !Number.isFinite(hit.time)) return;
    const t=Math.max(0,visualClock-hit.visualTime-1/60), tier=hit.veilTier-1;
    const cross=crossLife(), mist=mistLife();
    if(t>=cross+mist-1e-7) return;
    if(t<cross-1e-7){
      if(!shadowParts.cross) return;
      const phase=clamp(t/(cross-1/60),0,1), size=1+.14*tier;
      const length=(2.65+.64*Math.sin(phase*Math.PI))*size;
      const width=(.82+.42*Math.sin(phase*Math.PI)-.31*phase)*size;
      for(let i=0;i<2;i++){
        const angle=.67+.09*Math.sin(hit.sprayAngle)+i*1.48, reach=length*(i===0 ? 1 : .87);
        stamp(marks,'slash_03',hit.x,.94,hit.z,reach,width*.86,angle,true,hit.rage ? gold : white,1);
        stamp(marks,'scratch_01',hit.x,.97,hit.z,reach*.91,width*.46,angle-.17,true,hit.rage ? amber : red,.72);
      }
      return;
    }
    if(!shadowParts.mist) return;
    const p=clamp((t-cross)/mist,0,1);
    const tail=clamp(2*p-1,0,1), fade=(1-tail)*(1+.30*tail);
    // The player lands beyond the victim. Send the spray past the lower
    // shoulder on that side, clear of the incoming row of silhouettes.
    const angle=hit.sprayAngle-(Math.cos(hit.sprayAngle)>=0 ? .82 : -.82);
    const c=Math.cos(angle), s=Math.sin(angle), scale=1.16+.085*tier;
    const reach=(1.86+.80*p)*scale, spread=1+.23*tail;
    const cx=hit.x+c*reach, cy=.99+s*reach*Math.SQRT1_2-.28*tail*tail;
    const cz=hit.z-s*reach*Math.SQRT1_2, lean=.095*Math.sin(hit.serial*2.4);
    stamp(marks,'spark_02',cx,cy,cz,4.05*scale,1.63*scale*spread,angle+lean,true,hit.rage ? vermilion : garnet,fade);
    stamp(marks,'dirt_03',cx+.43*c,cy+.30*s,cz-.30*s,3.65*scale,1.77*scale*spread,
      angle+lean,true,hit.rage ? vermilion : scarlet,fade*.92);
    stamp(marks,'spark_07',cx-.31*c,cy-.22*s,cz+.22*s,3.10*scale,.72*scale,angle,true,hit.rage ? bloodCore : scarlet,fade);
    if(hit.rage) stamp(marks,'trace_02',cx,cy,cz,2.7*scale,.07*scale,angle,true,gold,fade*.85);
    if(!LOWQ) stamp(marks,'scratch_01',cx+c*.96,cy+s*.68,cz-s*.68,1.95*scale,(hit.rage ? .16 : .47)*scale,
      angle-.15,true,hit.rage ? gold : scarlet,fade*.90);
  }

  function flashActive(){
    return impacts.some(h=>h.kill && Number.isFinite(h.time) && visualClock-h.visualTime<.23);
  }
  function drawFlashPath() {
    const t=visualClock-path.visualTime;
    if(!Number.isFinite(path.time) || t>=.095 || flashActive()) return;
    const a=Math.atan2(path.dz,path.dx),len=Math.hypot(path.dx,path.dz);
    stamp(pigment,'spark_07',path.x+path.dx*.5,.55,path.z+path.dz*.5,len,.46,a,false,garnet,1-t/.095);
  }
  function drawFlashImpact(hit) {
    if(!Number.isFinite(hit.time)) return;
    const t=Math.max(0,visualClock-hit.visualTime-1/60),tier=hit.tier-1;
    if(t>=.235) return;
    const x=hit.x+.90*Math.cos(hit.away),z=hit.z+.90*Math.sin(hit.away), a=.11;
    const hue=hit.rage ? amber : scarlet,core=hit.rage ? gold : pearl;
    if(hit.kill) darkness=Math.max(darkness,(.55+.09*tier+(hit.rage ? .12 : 0))*clamp(1-(t-.05)/.15,0,1));
    const len=hit.kill ? 5.85+.28*tier : 4.5;
    const fade=clamp(1-t/(hit.kill ? .21 : .13),0,1);
    if(!hit.kill || t>=.048){
      const p=hit.kill ? (t-.048)/.187 : t/.13;
      // The fissure breathes out along its two lips. Keep the broken light
      // on the far flank so that back spines and the head remain legible.
      const bx=x+.68*Math.cos(hit.away),bz=z+.68*Math.sin(hit.away);
      const opening=(hit.kill ? 2.81 : 1.86)*(1-p);
      stamp(warm,'scorch_02',bx,1.13,bz,len*1.12,opening,a,true,hue,.87*(1-p));
      stamp(warm,'spark_02',bx,1.14,bz,len*.90,opening*.70,a,true,hit.rage ? ember : garnet,(1-p)*.84);
      if(hit.kill){
        const n=LOWQ ? 2 : tier===2 ? 4 : 3;
        for(let i=0;i<n;i++){
          const q=(i+.35)/n,side=i%2 ? 1 : -1,dy=side*(.28+.65*p);
          stamp(warm,'shard',bx+(q-.52)*len,1.14+dy*.707,bz-dy*.707,
            .66+.19*q,.33,side*.40,true,core,1-p);
        }
      }
    }
    stamp(warm,'trace_02',x,1.13,z,len,.35,a,true,hue,fade);
    stamp(warm,'trace_02',x,1.14,z,len*.94,.068,a,true,core,fade);
    if(hit.kill && darkness>0) stamp(radiance,'trace_01',x,1.14,z,len,.50,a,true,hue,fade*.67);
  }
  // Reuse the same silhouette target for the ice cuts and the dark veil.
  // Layer 2 contains the player and warnings, plus the victim during the veil.
  const holdout=new T.WebGLRenderTarget(960,600,{depthBuffer:false,stencilBuffer:false});
  const matte=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,skinning:true,depthTest:false,depthWrite:false,fog:false});
  matte.onBeforeCompile=shader=>{
    shader.vertexShader='varying float stageHeight;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nstageHeight=(modelMatrix*vec4(transformed,1.)).y;');
    shader.fragmentShader='varying float stageHeight;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\nif(stageHeight<.015) discard;');
  };
  // r128 caches skinning on the material. Give rigid targets their own program.
  const rigidMatte=matte.clone(); rigidMatte.skinning=false; rigidMatte.onBeforeCompile=matte.onBeforeCompile;
  const warningMatte=rigidMatte.clone(); warningMatte.color.setHex(0xff0000);
  warningMatte.onBeforeCompile=rigidMatte.onBeforeCompile;
  const warningOrders=new Map();
  const outlineGeometry=new T.BufferGeometry();
  const outlineBuffer=new T.BufferAttribute(new Float32Array(poseOutline.maxVerts*3),3).setUsage(T.DynamicDrawUsage);
  outlineGeometry.setAttribute('position',outlineBuffer);
  const outline=new T.Mesh(outlineGeometry,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,fog:false}));
  outline.layers.set(2); outline.frustumCulled=false; outline.visible=false; scene.add(outline);
  let heroMask='full';
  const heldMaterials=new Map();
  const grade=GRADE.material, clearColour=new T.Color(), drawingSize=new T.Vector2();
  Object.assign(grade.uniforms,{hardEdge:{value:false},protectOutline:{value:false},shadowDark:{value:0},bloodNight:{value:0},shadowMask:{value:holdout.texture},maskTexel:{value:new T.Vector2()}});
  grade.fragmentShader='uniform bool protectOutline, hardEdge; uniform float shadowDark, bloodNight; uniform sampler2D shadowMask; uniform vec2 maskTexel;\n'+
    grade.fragmentShader.replace('gl_FragColor=vec4(clamp(c,0.,1.),1.);',`
      c=clamp(c,0.,1.);
      if(shadowDark>0.){
        float keep=0.;
        if(hardEdge){
          keep=texture2D(shadowMask,vUv).r;
        }else{
          for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++)
            keep=max(keep,texture2D(shadowMask,vUv+vec2(float(x),float(y))*maskTexel).r);
        }
        if(keep<1. && protectOutline){
          for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
            vec4 support=texture2D(shadowMask,vUv+vec2(float(x),float(y))*maskTexel*3.);
            keep=max(keep,support.b-support.g);
          }
        }
        c*=1.-shadowDark*(1.-keep);
        c.gb*=1.-bloodNight*shadowDark*(1.-keep);
      }
      gl_FragColor=vec4(c,1.);`);
  Object.assign(grade.uniforms,{chargeMap:{value:inset.texture},chargeRect:insetRect,chargeScreen:insetSize,
    beatPower:insetPower,beatFull:chargeLevel,beatAccent:insetAccent,glintTips,steelBounds});
  grade.fragmentShader=`uniform sampler2D chargeMap; uniform vec4 chargeRect; uniform vec2 chargeScreen;
    uniform float beatPower,beatFull,beatAccent;
    uniform vec4 glintTips[2],steelBounds[2];
    bool inSteelBox(vec2 p,vec4 box){return all(greaterThanEqual(p,box.xy)) && all(lessThan(p,box.zw));}
    float bevelScore(vec4 surface){
      return max(surface.r+.18*surface.g,.80*surface.g+.28*surface.r);
    }
    // Rank the highlights on the actual visible steel: the same strip of bevel
    // can occupy 18 pixels in profile or 90 face-on. Sample only the two blades.
    float clippedBevel(vec4 face,vec2 pixel){
      float score=bevelScore(face),total=0.,brighter=0.;
      for(int i=0;i<2;i++){
        vec4 box=steelBounds[i];
        float stride=max(1.,ceil(max(box.z-box.x,box.w-box.y)/48.));
        for(int y=0;y<48;y++){
          float py=box.y+.5+float(y)*stride;
          if(py>=box.w)break;
          for(int x=0;x<48;x++){
            vec2 p=vec2(box.x+.5+float(x)*stride,py);
            if(p.x>=box.z)break;
            if(i==1 && inSteelBox(p,steelBounds[0]))continue;
            vec4 s=texture2D(chargeMap,(p-chargeRect.xy)/chargeRect.zw);
            if(s.r<=.025)continue;
            float weight=stride*stride,other=bevelScore(s);
            total+=weight;
            if(other>score || (other==score && (p.y<pixel.y || (p.y==pixel.y && p.x<pixel.x))))brighter+=weight;
          }
        }
      }
      return float(brighter<floor(total*.25+.5));
    }
    vec2 tipDiamond(vec2 pixel,vec4 face,vec4 tip){
      vec2 d=abs(pixel-tip.xy);
      if(tip.w<=0. || d.x+1.17*d.y>tip.w || (face.a>.5 && face.b>tip.z+.008))return vec2(0.);
      vec4 cap=texture2D(chargeMap,(tip.xy-chargeRect.xy)/chargeRect.zw);
      if(cap.a>.5 && cap.b>tip.z+.008)return vec2(0.);
      float radius=(d.x+1.17*d.y)/tip.w;
      return vec2(1.-smoothstep(.66,1.,radius),1.-smoothstep(.28,.69,radius));
    }
    vec3 chargeColour(vec3 base,vec2 pixel){
      vec2 pos=pixel-chargeRect.xy;
      if(max(beatPower,beatAccent)<=0. || any(lessThan(pos,vec2(3.))) || any(greaterThan(pos,chargeRect.zw-3.)))return base;
      if(!inSteelBox(pixel,steelBounds[0]) && !inSteelBox(pixel,steelBounds[1]))return base;
      vec2 uv=pos/chargeRect.zw;
      vec4 face=texture2D(chargeMap,uv);
      vec2 point=beatAccent>0.?max(tipDiamond(pixel,face,glintTips[0]),tipDiamond(pixel,face,glintTips[1]))*beatAccent:vec2(0.);
      if(face.r>.025){
        float white=clippedBevel(face,floor(pixel)+.5);
        vec3 silver=mix(min(base*.33+vec3(.65,.67,.70),vec3(.98)),vec3(.995,.98,.97),face.g);
        silver=mix(silver,vec3(1.),white);
        float rootShadow=(1.-smoothstep(.10,.35,face.r))*(1.-smoothstep(.25,.53,face.g));
        silver=mix(silver,base,.47*rootShadow);
        vec3 lit=mix(base,silver,beatPower);
        return mix(lit,max(lit,vec3(1.,.985,.97)),point.y);
      }

      float rim=0.,bevelRim=0.;
      for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
        vec2 offset=vec2(float(x),float(y));
        vec4 nearFace=texture2D(chargeMap,uv+offset/chargeRect.zw);
        if(face.a>.5 && nearFace.b<=face.b+.012)continue;
        if(nearFace.r>.025){
          float falloff=1.-smoothstep(.6,2.65,length(offset));
          rim=max(rim,falloff);
          // The upper bevel catches the stage key even on pale sand. Its
          // outermost pixel draws from the most reflective part of the facet.
          if(nearFace.r>.64 && nearFace.g>.60+.08*offset.y && offset.x==0. && offset.y>0.)
            bevelRim=max(bevelRim,falloff);
        }
      }
      vec3 hue=mix(vec3(.93,.96,1.),vec3(.68,.35,.43),beatFull*(.08+.56*(1.-rim)));
      // An optical halo has a luminance floor. It dissolves into sunlit sand
      // while its full radius remains visible against ink and dark costumes.
      float light=dot(base,vec3(.2126,.7152,.0722));
      float haze=max(0.,(.14+.84*rim)-light)*rim;
      vec3 reflected=mix(base,hue,max(haze,beatAccent>0.?0.:.19*bevelRim)*beatPower);
      // A silver (wine at full charge) lip separates the four-frame pinpoint
      // from the pale paper. The dark lip and core share the same diamond.
      vec3 lip=mix(vec3(.55,.56,.61),vec3(.51,.32,.38),beatFull);
      reflected=mix(reflected,lip,(point.x-point.y)*.52);
      return mix(reflected,vec3(1.,.99,.95),point.y);
    }
  `+grade.fragmentShader.replace('gl_FragColor=vec4(c,1.);','gl_FragColor=vec4(chargeColour(c,vUv*chargeScreen),1.);');
  grade.needsUpdate=true;
  const pixelSize=new T.Vector2(1/960,1/600);
  for(const layer of [pigment,front,warm,gleam,floor,marks]){
    layer.mesh.material.uniforms.silhouette={value:holdout.texture};
    layer.mesh.material.uniforms.pixelSize={value:pixelSize};
  }
  function maskActor(root,on){
    root.traverse(o=>{if(o.isMesh) on ? o.layers.enable(2) : o.layers.disable(2);});
  }
  maskActor(HEROES.nin.root,true); SC.mesh.layers.enable(2); CP.mesh.layers.enable(2);
  function updateVeil(renderer){
    grade.uniforms.shadowDark.value=(style.id==='d' || style.id==='e') ? darkness : 0;
    grade.uniforms.hardEdge.value=style.id==='e' && !shadowParts.rim;
    grade.uniforms.protectOutline.value=style.id==='e' && shadowParts.rim;
    grade.uniforms.bloodNight.value=style.id==='e' ? nightTint : 0;
    markMat.uniforms.maskReady.value=style.id==='e' && darkness>0;
    const ice=style.id==='b' && (front.mesh.visible || warm.mesh.visible);
    if(!grade.uniforms.shadowDark.value && !ice) return;
    const requested=ice ? 'outline' : style.id==='e' ? 'body-outline' : 'full';
    if(heroMask!==requested){
      maskActor(HEROES.nin.root,!ice);
      if(requested==='body-outline') HEROES.nin.root.getObjectByName('Body').layers.disable(2);
      heroMask=requested;
    }
    outline.visible=requested!=='full' && HEROES.nin.root.visible;
    outline.material.color.setHex(ice ? 0xffffff : 0xff00ff);
    renderer.getDrawingBufferSize(drawingSize);
    const w=Math.max(1,Math.ceil(drawingSize.x/(LOWQ ? 2 : 1))), h=Math.max(1,Math.ceil(drawingSize.y/(LOWQ ? 2 : 1)));
    if(holdout.width!==w || holdout.height!==h) holdout.setSize(w,h);
    pixelSize.set(1/drawingSize.x,1/drawingSize.y);
    grade.uniforms.maskTexel.value.set(1/w,1/h);
    for(const e of enemies){
      const struck=!ice && impacts.some(hit=>hit.enemy===e && hit.kill && Number.isFinite(hit.time) && visualClock-hit.visualTime<(style.id==='e' ? crossLife()+mistLife()+1/60 : .26));
      maskActor(e.root,struck || (style.id==='e' && e.tele.visible && e.matKey==='warn')); maskActor(e.bars,struck); e.tele.layers.enable(2);
    }
    const target=renderer.getRenderTarget(), layers=cam.layers.mask, original=scene.overrideMaterial;
    const background=scene.background, shadows=renderer.shadowMap.autoUpdate, alpha=renderer.getClearAlpha();
    renderer.getClearColor(clearColour);
    try{
      scene.traverseVisible(o=>{
        if(o.isMesh && o!==outline && (o.layers.mask & 4)){
          heldMaterials.set(o,o.material); o.material=o.isSkinnedMesh ? matte : rigidMatte;
        }
      });
      // Red protects grading; green distinguishes actors in front of the warning.
      if(markMat.uniforms.maskReady.value){
        for(const e of enemies) if(e.tele.visible){
          warningOrders.set(e.tele,e.tele.renderOrder);
          e.tele.material=warningMatte; e.tele.renderOrder=-1000;
        }
      }
      scene.background=null; scene.overrideMaterial=null; cam.layers.set(2); renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(holdout); renderer.setClearColor(0,0); renderer.clear(); renderer.render(scene,cam);
    } finally {
      for(const [mesh,material] of heldMaterials) mesh.material=material;
      heldMaterials.clear();
      for(const [tele,order] of warningOrders) tele.renderOrder=order;
      warningOrders.clear(); outline.visible=false;
      renderer.setRenderTarget(target); renderer.setClearColor(clearColour,alpha); renderer.shadowMap.autoUpdate=shadows;
      cam.layers.mask=layers; scene.overrideMaterial=original; scene.background=background;
    }
  }
  // Preserve the baked D cell coordinates used by the crowd billboards.
  const flipbookY=echoSheet.height;
  const photoScale=renderer.capabilities.maxTextureSize>=4*echoSheet.width ? 4 : 2;
  const independentPrints=new T.WebGLRenderTarget(photoScale*echoSheet.width,photoScale*echoSheet.height,{stencilBuffer:false});
  independentPrints.texture.generateMipmaps=false;
  const strikes=Array.from({length:6},(_,slot)=>({slot}));
  const ultVictims=new Set();
  let strikeCount=0, ultAttack=null, ultStart=-Infinity, ultEnd=-Infinity, ultRage=false;
  function resetUltimate(){
    resetCrowd();
    ultVictims.clear(); strikeCount=0; ultAttack=null;
    ultStart=ultEnd=-Infinity;
  }
  const nin=HEROES.nin.style, oldUlt=nin.ult.use, oldTick=nin.tick;
  nin.ult.use=function(){
    resetCrowd();
    strikeCount=0; ultAttack=null; ultStart=visualClock; ultEnd=Infinity; ultRage=NIN.edge>0;
    return oldUlt.apply(this,arguments);
  };
  nin.tick=function(dt){
    const chain=P.chain;
    if(!chain)return oldTick.call(this,dt);
    const n=chain.n,x=P.x,z=P.z,g=ghI,r=rI;
    oldTick.call(this,dt);
    if(!P.chain && !Number.isFinite(ultEnd))ultEnd=visualClock;
    if(n===chain.n)return;
    const s=strikes[strikeCount++];
    Object.assign(s,{x,z,dx:P.x-x,dz:P.z-z,mx:(x+P.x)/2,mz:(z+P.z)/2,landX:P.x,
      start:visualClock,hit:-Infinity,hx:chain.prev.x,hz:chain.prev.z,target:chain.prev,emitted:0,drewBlood:false});
    ultAttack=P.atk;
    tagNew(rings,r,rI,true);
    if(g!==ghI)tag(GH[g%GH.length].g.children[0],true);
  };
  // Landing dust belongs to the hit victim even when its hit-stop has just ended.
  const advanceEnemy=updateEnemy;
  updateEnemy=function(e,dt){
    const d=dI, airborne=e.y>0 || e.vy>0;
    advanceEnemy(e,dt);
    if(flurryLift.has(e) && airborne && e.y<=0 && e.vy<=0){maskFlurryPool(dusts,d,dI);flurryLift.delete(e);}
    if(lifted.has(e) && airborne && e.y<=0 && e.vy<=0){maskSlots(dusts,d,dI);lifted.delete(e);}
    if(ultVictims.has(e) && airborne && e.y<=0)tagNew(dusts,d,dI,true);
  };

  // Shade the scenery before transparent actors, telegraphs and ink are composited.
  // The same clock suppresses the rage vignette during the performance.
  const night={value:0}, resolution={value:new T.Vector2(960,600)};
  grade.uniforms.ultDim=night;
  grade.fragmentShader='uniform float ultDim;\n'+grade.fragmentShader
    .replace('if(rage>0.)','float stageRage=rage*(1.-ultDim); if(stageRage>0.)')
    .replace('rage*.36','stageRage*.36').replace('clamp(rage*','clamp(stageRage*');
  const boarPrint=boars.values().next().value.material;
  const litBoar=boarPrint.clone();litBoar.onBeforeCompile=boarPrint.onBeforeCompile;
  const stageMaterials=new Set([M.ground,M.stone,M.stoneDark,M.grass,M.lamp,boarPrint]);
  for(const mesh of scene.children){
    if(mesh.isMesh && mesh.material.alphaTest>.3 && mesh.geometry.type==='PlaneGeometry')stageMaterials.add(mesh.material);
  }
  for(const mat of stageMaterials){
    const compile=mat.onBeforeCompile;
    mat.onBeforeCompile=function(shader,gl){
      compile.call(this,shader,gl);
      shader.uniforms.ultDim=night;shader.uniforms.stageSize=resolution;
      shader.fragmentShader='uniform float ultDim; uniform vec2 stageSize;\n'+shader.fragmentShader.replace(
        '#include <fog_fragment>',`#include <fog_fragment>
        if(ultDim>0.){
          float lum=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
          vec2 uv=gl_FragCoord.xy/stageSize-.5;
          vec3 coal=vec3(.220,.233,.251)*(.18+.86*lum)*(1.-.28*dot(uv,uv));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,coal,ultDim);
        }`);
    };
    mat.needsUpdate=true;
  }
  // On the ink stage the boars and boundary stones originally share a material.
  // Give the boars their own rim, retaining the stage print and all combat overrides.
  const actorMaterials=new Set([litBoar]);
  HEROES.nin.root.traverse(mesh=>{if(mesh.isSkinnedMesh)actorMaterials.add(mesh.material);});
  for(const mat of actorMaterials){
    const compile=mat.onBeforeCompile, key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-moon-rim';
    mat.onBeforeCompile=function(shader,gl){
      compile.call(this,shader,gl);shader.uniforms.ultDim=night;
      shader.vertexShader='varying float moonRim;\n'+shader.vertexShader.replace('#include <project_vertex>',
        `#include <project_vertex>
        moonRim=1.-abs(normalize(normalMatrix*normal).z);`);
      shader.fragmentShader='uniform float ultDim; varying float moonRim;\n'+shader.fragmentShader.replace('#include <fog_fragment>',
        `#include <fog_fragment>
        if(ultDim>0.)gl_FragColor.rgb+=ultDim*vec3(.28,.30,.34)*(.13+.87*smoothstep(.22,.90,moonRim));`);
    };
    mat.needsUpdate=true;
  }
  for(const enemy of enemies){
    const mat=enemy.tele.material;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.ultDim=night;
      shader.fragmentShader='uniform float ultDim;\n'+shader.fragmentShader.replace('#include <fog_fragment>',
        `#include <fog_fragment>
        if(ultDim>0.)gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.88,.18,.075)+gl_FragColor.rgb*.62,ultDim);`);
    };
    mat.needsUpdate=true;
  }
  const brightReturn=.30;
  function finishContact(){
    const last=strikes[strikeCount-1];
    return strikeCount===6 && Number.isFinite(last.hit) ? last.hit : ultEnd;
  }
  function ultVeil(){
    const amount=veilEase((visualClock-ultStart)/.115)*(1-veilEase((visualClock-(finishContact()+23/60))/brightReturn));
    night.value=style.id==='e' && heroKey==='nin' && ultParts.veil ? amount : 0;
    for(const mesh of boars.values()){
      // Hit-flash recovery restores userData.mat later in the same pose.
      mesh.userData.mat=night.value ? litBoar : boarPrint;
      if(night.value && mesh.material===boarPrint)mesh.material=litBoar;
      else if(!night.value && mesh.material===litBoar)mesh.material=boarPrint;
    }
    if(night.value)renderer.getDrawingBufferSize(resolution.value);
  }
  const bloodWash=new T.Color(0x8a1c22),bloodShadow=new T.Color(0x5e0f14);
  const ochreWash=new T.Color(0xb07a32),ochreShadow=new T.Color(0x74431b);
  const bloodLip=new T.Color(0xa22b31),ochreLip=new T.Color(0xcc9145);
  const bloodWater=new T.Color(0xc34143),ochreWater=new T.Color(0xcf994e);
  // Broad translucent tides first, then narrower sediment and the dense centre.
  const washLayers=[
    [1.40,1.02,.21,.22,.16,.66], [1.18,.95,-.38,-.19,.08,.70],
    [1.08,.72,.38,.10,-.11,.73], [.80,.69,-.51,-.12,-.04,.77], [.60,.55,.15,0,0,.89]
  ];
  const sumi=new T.Color(0x16181c);
  const inkPlane=.82, paperY=z=>(inkPlane-z)*Math.SQRT1_2;
  function fleck(x,y,size,angle,opacity,colour=sumi){
    if(LOWQ || opacity<=0)return;
    strokeKind=16;
    stamp(marks,'droplet',x,inkPlane,inkPlane-y*Math.SQRT2,size,size*.60,angle,true,colour,opacity);
    strokeKind=1;
  }
  // One exposure per direction/phase at load. No attack changes the actor's mixer.
  // The same posed blade is sampled before the camera moves to the next cell.
  const directions=12, phases=[.08,.28,.44,.57,.68,.76], cellSize=72*photoScale;
  const blades=[];
  function warmCrowdAtlas(){
    const mixer=new T.AnimationMixer(gltf.scene);
    const action=mixer.clipAction(gltf.animations.find(clip=>clip.name==='finisher'));
    const originalAngle=echoRoot.rotation.y, visible=echoRoot.visible;
    // r128 creates a bone texture (and a UUID) on the first render. Bake with
    // disposable palettes so the live actor's first render keeps its RNG order.
    const originals=paperParts.map(part=>part.mesh.skeleton);
    const palettes=new Map(originals.map(skeleton=>[skeleton,null]));
    for(const original of palettes.keys())palettes.set(original,original.clone());
    paperParts.forEach((part,i)=>{part.mesh.skeleton=palettes.get(originals[i]);});
    action.play();action.paused=true;colouredPrint.value=true;echoRoot.visible=true;
    try{
      for(let dir=0;dir<directions;dir++){
        echoRoot.rotation.y=-dir*2*Math.PI/directions;
        for(let phase=0;phase<phases.length;phase++){
          action.time=action.getClip().duration*phases[phase];mixer.update(0);
          echoRoot.updateMatrixWorld(true);for(const skeleton of palettes.values())skeleton.update();
          const tip=new T.Vector3().fromArray(STYLE_API.weaponTip()).sub(echoRoot.position);
          const root=guardPoint().clone().sub(echoRoot.position);
          blades.push({tip,root});
          exposeEcho({},false,independentPrints,dir*6+phase,12,cellSize,flipbookY);
        }
      }
    }finally{
      mixer.stopAllAction();mixer.uncacheRoot(gltf.scene);
      echoRoot.rotation.y=originalAngle;echoRoot.visible=visible;colouredPrint.value=false;
      paperParts.forEach((part,i)=>{part.mesh.skeleton=originals[i];});
      for(const temporary of palettes.values())temporary.boneTexture?.dispose();
      echoRoot.updateMatrixWorld(true);for(const original of palettes.keys())original.update();
    }
  }
  warmCrowdAtlas();

  // Frozen poses, moving poses and approach prints share one billboard batch.
  const crowdGeometry=new T.BufferGeometry(), crowdIndices=[];
  const crowdPos=new T.Float32BufferAttribute(72*4*3,3).setUsage(T.DynamicDrawUsage);
  const crowdUV=new T.Float32BufferAttribute(72*4*2,2).setUsage(T.DynamicDrawUsage);
  const crowdAlpha=new T.Float32BufferAttribute(72*4,1).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<72*4;i+=4)crowdIndices.push(i,i+1,i+2,i+2,i+1,i+3);
  crowdGeometry.setIndex(crowdIndices);crowdGeometry.setAttribute('position',crowdPos);
  crowdGeometry.setAttribute('uv',crowdUV);crowdGeometry.setAttribute('strength',crowdAlpha);
  const crowdMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{photo:{value:independentPrints.texture},chest:{value:chest},barGround:{value:barGround},
      visibleMarks:{value:visibleMarks},ultWarnings:{value:warnings}},
    vertexShader:`uniform vec3 chest;attribute float strength;varying float opacity;varying vec2 st,ground,body;
      void main(){st=uv;opacity=strength;ground=position.xz-vec2(0.,position.y-.06);
        body=(viewMatrix*vec4(position-chest,0.)).xy;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        float d=position.y-.045;
        gl_Position.z=(projectionMatrix*viewMatrix*vec4(position-vec3(0.,d,d),1.)).z;}`,
    fragmentShader:warningShader+crowdHudShader+`
      uniform sampler2D photo;varying float opacity;varying vec2 st,ground,body;
      void main(){
        vec4 p=texture2D(photo,st);if(p.a<.015)discard;
        vec2 stepUV=vec2(1.65)/vec2(${independentPrints.width}.,${independentPrints.height}.);
        float inner=min(min(texture2D(photo,st+vec2(stepUV.x,0.)).a,texture2D(photo,st-vec2(stepUV.x,0.)).a),
                        min(texture2D(photo,st+vec2(0.,stepUV.y)).a,texture2D(photo,st-vec2(0.,stepUV.y)).a));
        vec3 ink=mix(p.rgb,vec3(.83,.86,.95),.78*max(0.,p.a-inner));
        float keep=clearStarHud(ground)*ultWarning(ground)*smoothstep(.82,1.1,length(body/vec2(.62,.92)));
        gl_FragColor=vec4(ink,p.a*opacity*keep);
      }`
  });
  const crowdMesh=new T.Mesh(crowdGeometry,crowdMat);
  crowdMesh.name='fx:shadow/crowd';crowdMesh.visible=false;crowdMesh.frustumCulled=false;crowdMesh.renderOrder=-1;scene.add(crowdMesh);
  let crowdVertices=0;
  function crowdPrint(x,z,dir,phase,alpha,scale){
    for(let i=0;i<4;i++){
      const u=i%2,v=i>>1,dy=(v-.5)*3.3*scale*Math.SQRT1_2;
      crowdPos.setXYZ(crowdVertices,x+(u-.5)*3.3*scale,.82*scale+dy,z-dy);
      crowdUV.setXY(crowdVertices,(6*(dir%2)+phase+u)*cellSize/independentPrints.width,
        (flipbookY+(Math.floor(dir/2)+v)*cellSize)/independentPrints.height);
      crowdAlpha.setX(crowdVertices++,alpha);
    }
  }
  const crew=Array.from({length:6*4},()=>({active:false,history:bladeHistory()}));
  const spurts=Array.from({length:64},()=>({start:-Infinity,life:0}));
  const fanOffsets=[0,-.70,.70,-1.04,1.04,-.35,.35];
  let spurtIndex=0,finalFrame=Infinity;
  let finishBled=false;
  function resetCrowd(){
    for(const a of crew)a.active=false;
    for(const blood of spurts)blood.start=-Infinity;
    crowdMesh.visible=false;finalFrame=Infinity;finishBled=false;
  }
  function clearance(a,x,z){
    let gap=Math.hypot(x-P.x,(z-P.z)*Math.SQRT1_2);
    for(const m of crew)if(m!==a && m.active){
      // Reserve the destination even while a real landing is opening outward.
      gap=Math.min(gap,Math.hypot(x-m.x,(z-m.z)*Math.SQRT1_2));
    }
    return gap;
  }
  function reserveShade(a){
    const target=a.target;let best=-Infinity;
    for(let ring=0;ring<4;ring++)for(let j=0;j<fanOffsets.length;j++){
      const theta=a.axis+fanOffsets[(a.fan+j)%fanOffsets.length],r=1.30+.40*ring;
      const dx=Math.cos(theta)*r,dz=Math.sin(theta)*r;
      const gap=clearance(a,target.x+dx,target.z+dz);
      if(gap>best){
        best=gap;a.ox=dx;a.oz=dz;
        a.dir=(Math.round(Math.atan2(-dz,-dx)*directions/(2*Math.PI))+directions)%directions;
      }
      if(gap>.76)return;
    }
  }
  function spawnShade(s,index,birth){
    const a=crew[4*s.slot+index],target=s.target;
    a.active=false;a.target=target;a.fan=index;a.axis=Math.atan2(target.z-s.z,target.x-s.x);
    reserveShade(a);
    const dir=a.dir*2*Math.PI/directions;
    Object.assign(a,{active:true,birth,anchor:index===0,restX:target.x+a.ox,restZ:target.z+a.oz,
      dx:Math.cos(dir),dz:Math.sin(dir),srcX:s.x,srcZ:s.z,landingX:s.landX,landingZ:s.z+s.dz,
      x:target.x+a.ox,z:target.z+a.oz,scale:.94+.025*((index+s.slot)%3),
      lastInChain:s.slot===5,struck:false,lastPhase:-1,lit:-Infinity,death:Infinity,encore:false});
    a.history.count=0;
  }
  function emitBlood(x,z,ang,size,life,seed){
    const b=spurts[spurtIndex++%spurts.length];
    Object.assign(b,{x,z,ang,size,life,seed,start:visualClock});
  }
  function crowdBlood(gilded){
    for(const b of spurts){
      const f=(visualClock-b.start)*60;if(f<0 || f>=b.life)continue;
      const t=f/b.life,grow=b.life>20 ? .92+.08*veilEase(t*3) : .57+.43*veilEase(t*3),fade=1-veilEase((t-.23)/.77);
      const c=Math.cos(b.ang),sn=Math.sin(b.ang),size=b.size*grow;
      const x=b.x+c*(.38+size*(.20+.21*t)),dy=sn*(.38+size*(.20+.21*t));
      const y=.93+dy*Math.SQRT1_2,z=b.z-dy*Math.SQRT1_2;
      for(let i=0;i<5;i++){
        const [length,width,turn,along,across,opacity]=washLayers[i];
        const dx=size*(c*along-sn*across)*.58,off=size*(sn*along+c*across)*.58;
        const hue=i===0 ? (gilded ? ochreWater : bloodWater) : i<3 ? (gilded ? ochreWash : bloodWash) : (gilded ? ochreShadow : bloodShadow);
        stamp(marks,'wash'+(b.seed+i)%4,x+dx,y+off*.707,z-off*.707,size*length,size*width*(i===4 && b.life<=18 ? .32 : .63),
          b.ang+turn*.34,true,i===4 && b.life<=18 ? (gilded ? ochreWater : bloodWater) : hue,fade*opacity);
      }
      for(let i=0;!LOWQ && i<4;i++){
        const angle=b.ang+((b.seed+i*3)%7-3)*.13,reach=size*(.46+.13*i+.29*t);
        const dx=Math.cos(angle)*reach,off=Math.sin(angle)*reach;
        stamp(marks,'droplet',x+dx,y+off*.707,z-off*.707,size*.19,size*.041,angle,true,gilded ? ochreLip : bloodLip,fade);
      }
    }
  }
  // The six exposed poses carry the actual sampled dagger. Stop adding samples
  // when the wrist stops; only the remaining strip ages out.
  function shadeBlade(a,phase,moving,gilded){
    trail=a.history;
    if(moving && phase!==a.lastPhase){
      const row=trail.rows[trail.head],pose=blades[a.dir*6+phase];
      corner.set(a.x,0,a.z);row.tip.copy(pose.tip).multiplyScalar(a.scale).add(corner);
      row.root.copy(pose.root).multiplyScalar(a.scale).add(corner);
      row.phase=phase/5;row.time=visualClock;
      trail.head=(trail.head+1)%trail.rows.length;trail.count=Math.min(trail.count+1,trail.rows.length);
    }
    drawBlade(true,gilded,visualClock);
    trail=shadowHistory;
  }
  function drawCrowd(finale,gilded){
    const after=Math.round((visualClock-finale)*60)-1;
    if(after>=(ultParts.salvo ? 44 : 55) || !(ultParts.crowd || ultParts.attackPoses || ultParts.tips || ultParts.blood || ultParts.salvo))return;
    const count=LOWQ || !ultParts.crowd ? 1 : crowdLimit;
    for(let i=0;i<strikeCount;i++){
      const s=strikes[i],age=Math.round((visualClock-s.start)*60)-1;
      while(s.emitted<count && age>=s.emitted*3){
        if(!s.emitted || !s.target.dead)spawnShade(s,s.emitted,s.start+(1+3*s.emitted)/60);
        s.emitted++;
      }
      if(!s.drewBlood && Number.isFinite(s.hit)){
        s.drewBlood=true;
        for(const a of crew)if(a.active && a.target===s.target)a.lit=visualClock;
        if(ultParts.blood)emitBlood(s.hx,s.hz,Math.atan2(s.dz*Math.SQRT1_2,-s.dx),1.15,18,i);
      }
    }
    // Finish the very last recovery exposure before recalling that pose.
    const slash=crowdEnding==='slash';
    const onset=Math.max(6,3*(count-1)+(slash ? 4 : 3));
    // Only the five newest living impressions can still be on stage for the
    // optional last stroke. Fade the older recoveries out before that cue.
    let cutoff=-Infinity;
    if(slash && ultParts.salvo && after>=0){
      let recent=0;
      for(let i=crew.length-1;i>=0;i--)if(crew[i].active && !crew[i].target.dead && ++recent===5){
        cutoff=crew[i].birth;break;
      }
    }
    if(ultParts.salvo && after>=onset && !Number.isFinite(finalFrame)){
      finalFrame=visualClock;
      for(const a of crew){
        if(!a.active)continue;
        // In slash mode older impressions have faded by this exposure.
        a.encore=!a.target.dead && (!slash || (a.birth>=cutoff && (visualClock-a.birth)*60<26));
        if(a.encore && slash){a.history.count=0;a.lastPhase=-1;}
      }
    }
    const endAge=Math.round((visualClock-finalFrame)*60),impactFrame=slash ? 2 : 0;
    if(!finishBled && endAge>=impactFrame){
      finishBled=true;
      if(ultParts.blood)for(let i=0;i<strikeCount;i++){
        const s=strikes[i];
        if(s.target.dead || strikes.findIndex(v=>v.target===s.target)!==i)continue;
        emitBlood(s.target.x,s.target.z,Math.atan2(s.dz*.707,-s.dx),3.1,42-onset-impactFrame,i);
      }
    }
    crowdVertices=0;edge.copy(gilded ? amber : vermilion);
    for(const a of crew){
      if(!a.active || (!a.anchor && !ultParts.crowd))continue;
      const age=Math.round((visualClock-a.birth)*60);
      const encore=endAge>=0;
      if(encore && !a.encore)continue;
      const swing=encore ? (slash ? endAge : 5) : age;
      // The final trio has four exposures: lift, wind-up, cut and recovery.
      // This lets the very last wrist settle on the recall cue.
      const compact=a.lastInChain && !encore;
      const poseIndex=compact && swing>=2 ? (swing===2 ? 3 : 5) : swing;
      const phase=ultParts.attackPoses ? clamp(poseIndex,0,5) : 5;
      const settle=a.anchor ? clamp(age/2,0,1) : 1;
      const lunge=phase<2 ? 0 : phase===2 ? .09 : .17;
      a.x=lerp(a.landingX,a.restX,settle)+lunge*a.dx;
      a.z=lerp(a.landingZ,a.restZ,settle)+lunge*a.dz;
      if(!encore && age<5)for(let k=1;k<=2;k++){
        const u=k/3,fade=clamp(1-(age+2-k)/5,0,1);
        crowdPrint(lerp(a.srcX,a.x,u),lerp(a.srcZ,a.z,u),a.dir,0,.22*fade,.87*a.scale);
      }
      const release=slash ? 6 : 3;
      const fade=encore ? clamp(1-(endAge-release+1)/12,0,1) : clamp(1-Math.max(0,age-5)/38,0,1);
      let opacity=(encore ? .80 : .58)*fade;
      if(!encore && a.target.dead){
        a.death=Math.min(a.death,Math.max(visualClock,a.birth+5/60));
        opacity*=clamp(1-(visualClock-a.death)*60/8,0,1);
      }
      if(!encore && slash && ultParts.salvo && after>=0 && (a.birth<cutoff || age+onset-after>=26))
        opacity*=clamp((onset-after)/6,0,1);
      if(!encore && a.lit===visualClock && opacity>0)opacity=Math.min(.8,opacity+.22);
      if(opacity>0)crowdPrint(a.x,a.z,a.dir,phase,opacity,a.scale);
      if(!encore && !a.struck && age>=2 && ultParts.attackPoses){
        a.struck=true;
        const prev=blades[a.dir*6+1].tip,hit=blades[a.dir*6+2].tip;
        if(ultParts.blood && !a.target.dead)emitBlood(a.target.x,a.target.z,Math.atan2((hit.y-prev.y-hit.z+prev.z)*.707,hit.x-prev.x),
          .70+.018*(a.dir%3),16,a.dir);
      }
      if(encore && !LOWQ && endAge>=release && endAge<release+12){
        const t=(endAge-release)/12;
        for(let i=0;i<4;i++){
          const angle=i*2.4+a.dir,r=(.16+.68*t)*(1+i%2);
          fleck(a.x+Math.cos(angle)*r,paperY(a.z)+.50+Math.sin(angle)*r,.11+.035*(i%3),angle,1-t,i%3 ? sumi : white);
        }
      }
      if(ultParts.tips && !LOWQ && ultParts.attackPoses)
        shadeBlade(a,phase,(!encore || slash) && swing>=0 && swing<=5,gilded);
      a.lastPhase=phase;
    }
    crowdGeometry.setDrawRange(0,crowdVertices/4*6);crowdMesh.visible=crowdVertices>0;
    if(crowdVertices)crowdPos.needsUpdate=crowdUV.needsUpdate=crowdAlpha.needsUpdate=true;
    if(ultParts.blood)crowdBlood(gilded);
  }

  function drawUltimate(){
    if(!P.chain && ultEnd===Infinity)ultEnd=visualClock;
    crowdMesh.visible=false;
    ultVeil();
    const active=heroKey==='nin' && style.id==='e';
    const goldMode=ultRage && ultParts.gold;

    for(const e of ultVictims){
      if(e.flash<=0 && e.y<=0 && e.vy<=0 && !e.dead){ultVictims.delete(e);continue;}
      if(e.matKey==='flash' && active)setMat(e,e.state==='windup'||e.state==='lunge' ? M.warn : null);
    }
    if(!active || !strikeCount)return;
    for(let i=0;i<enemies.length;i++){
      const b=enemies[i].bars;
      visibleMarks[i]=enemies[i].mark;
      barGround[i].set(b.visible ? b.position.x : 1e4,b.position.z-b.position.y+.06);
    }
    strokeKind=goldMode ? 2 : 1;
    const attacking=P.atk && P.atk===ultAttack;
    if(attacking){
      TR.mesh.visible=false;for(const m of slashes)m.visible=false;
    }
    drawCrowd(finishContact(),goldMode);
    strokeKind=0;
  }

  // Hold out the actual posed silhouette, including hands and feet when a jump
  // puts just part of the player on screen. Only the post-grade incisions need it.
  const ultBody=new T.WebGLRenderTarget(LOWQ ? 240 : 480,LOWQ ? 150 : 300,{depthBuffer:false,stencilBuffer:false});
  markMat.uniforms.ultBody={value:ultBody.texture};
  markMat.uniforms.ultPixel={value:new T.Vector2()};
  markMat.fragmentShader='uniform sampler2D ultBody;uniform vec2 ultPixel;\n'+markMat.fragmentShader.replace(
    'gl_FragColor=vec4(rgb,alpha*guard);',
    'if(ultKind>.5)alpha*=1.-smoothstep(.05,.45,texture2D(ultBody,gl_FragCoord.xy*ultPixel).a);gl_FragColor=vec4(rgb,alpha*guard);');
  function updateUltMask(gl){
    if(!ultMarks || !HEROES.nin.root.visible)return;
    const target=gl.getRenderTarget(), alpha=gl.getClearAlpha(), layers=cam.layers.mask, show=outline.visible;
    gl.getClearColor(clearColour);gl.getDrawingBufferSize(drawingSize);
    markMat.uniforms.ultPixel.value.set(1/drawingSize.x,1/drawingSize.y);
    try{
      cam.layers.set(2);outline.visible=true;
      gl.setRenderTarget(ultBody);gl.setClearColor(0,0);gl.clear();gl.render(outline,cam);
    }finally{
      outline.visible=show;cam.layers.mask=layers;gl.setRenderTarget(target);gl.setClearColor(clearColour,alpha);
    }
  }
  // The square only carries UVs. Its corners are outside the transparent wash.
  const smokeControl=document.getElementById('smokeFx');
  let inkSmoke=QP.get('smoke')!=='0';
  const smokeSlots=new Map();
  function forgetSmoke(mesh){
    if(smokeSlots.has(mesh)){mesh.layers.mask=smokeSlots.get(mesh);smokeSlots.delete(mesh);}
  }
  function tagSmoke(mesh){
    smokeSlots.set(mesh,mesh.layers.mask);
    if(inkSmoke)mesh.layers.mask=0;
  }
  const smokeSkill=HEROES.nin.style.skills[1], castSmoke=smokeSkill.use;
  const smokeInterrupts=enemies.map(()=>({active:false}));
  smokeSkill.use=function(){
    enemies.forEach((e,i)=>Object.assign(smokeInterrupts[i],{active:!e.dead && (e.state==='windup'||e.state==='lunge'),x:e.x,z:e.z,a:e.la}));
    const start=rI, result=castSmoke.apply(this,arguments);
    enemies.forEach((e,i)=>{smokeInterrupts[i].active &&= e.state==='idle' && e.blind>0;});
    for(let i=start;i<rI;i++)tagSmoke(rings[i%rings.length].m);
    return result;
  };
  smokeControl.value=inkSmoke?'1':'0';
  smokeControl.onchange=()=>{
    inkSmoke=smokeControl.value==='1';
    for(const [mesh,mask] of smokeSlots)mesh.layers.mask=inkSmoke?0:mask;
    document.getElementById('view').focus({preventScroll:true});
  };
  const smokeWash=batch('smoke-wash',T.NormalBlending,-2,1,true,false);
  const smokeMat=smokeWash.mesh.material;
  const flowTexture=new T.Texture(images[names.length]);
  flowTexture.wrapS=flowTexture.wrapT=T.RepeatWrapping;
  flowTexture.needsUpdate=true;
  const smokeOrigin={value:new T.Vector2()};
  const smokeClock={value:0}, inSmoke={value:0};
  // Only gameplay telegraphs and HUD marks reserve space in the smoke field.
  const smokeField=`
    uniform vec2 origin;
    uniform float elapsed;
    varying vec2 ultGround,toChest;
    uniform sampler2D smokeMask;
    float smokeGuard(vec2 g){return texture2D(smokeMask,(g-origin)/16.+.5).r;}
    float frontRadius(float angle){
      float open=1.-pow(1.-clamp(elapsed/.30,0.,1.),3.);
      return (6.40+.12*sin(angle*5.+elapsed))*open;
    }
  `;
  Object.assign(smokeMat.uniforms,{elapsed:smokeClock,origin:smokeOrigin,flow:{value:flowTexture}});
  smokeMat.fragmentShader=smokeField+`
    uniform sampler2D flow; varying vec2 st;
    void main(){
      vec2 p=14.*(st-.5);
      float noise=texture2D(flow,p*.18+vec2(-.12,.06)*elapsed).r;
      float behind=frontRadius(atan(p.y,p.x))-length(p);
      float foot=smoothstep(-.10,.42,behind+.65*(noise-.5));
      float alpha=foot*(.014+.17*noise)*(1.-smoothstep(.16,.83,elapsed))*smokeGuard(ultGround);
      gl_FragColor=vec4(vec3(.135,.14,.15),alpha);
    }`;
  const bankCount=12;
  const puffLayer=batch('smoke-puffs',T.NormalBlending,-1,bankCount+3*enemies.length,true,false);
  const puffMat=puffLayer.mesh.material, puffTexture=new T.Texture(images[names.length+1]);
  puffTexture.minFilter=T.LinearFilter;puffTexture.generateMipmaps=false;puffTexture.needsUpdate=true;
  smokePuffSheet.cells.forEach((cell,i)=>{tiles['puff'+i]=cell;});
  Object.assign(puffMat.uniforms,{elapsed:smokeClock,origin:smokeOrigin,flow:{value:flowTexture},puffs:{value:puffTexture}});
  puffMat.fragmentShader=smokeField+`
    uniform sampler2D puffs,flow;varying vec2 st;varying vec4 dye;
    void main(){
      vec4 puff=texture2D(puffs,st);
      vec2 p=ultGround-origin;
      float inside=smoothstep(-.16,.43,frontRadius(atan(p.y,p.x))-length(p));
      // The interrupt column rises independently of the expanding ground radius.
      float curls=texture2D(flow,p*.31+vec2(.07,-.058)*elapsed).r;
      float rolling=mix(.39,1.12,smoothstep(.35,.70,curls));
      float alpha=puff.a*dye.a*mix(rolling,1.,dye.r)*mix(inside,1.,dye.r)*smokeGuard(ultGround);
      vec3 shade=mix(vec3(.062,.066,.083),vec3(.65,.65,.66),smoothstep(.23,.79,puff.r+.16*(curls-.5)));
      gl_FragColor=vec4(shade,alpha*mix(.62,1.,smoothstep(.03,.16,elapsed)));
    }`;
  const puffInk=new T.Color(0), interruptInk=new T.Color(0xffffff);
  // The entire short cast has a repeatable emission schedule. Rebirth changes
  // all particle properties; the renderer only visits finite, precomputed lives.
  const cloudSlots=80, threadSlots=20, lives=[];
  function puffHash(slot,cycle,property){
    let n=Math.imul(slot+1,0x9e3779b1)^Math.imul(cycle+1,0x85ebca77)^Math.imul(property+1,0xc2b2ae3d);
    n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
    return ((n^(n>>>16))>>>0)/4294967296;
  }
  for(let slot=0;slot<cloudSlots+threadSlots;slot++){
    const thread=slot>=cloudSlots, outer=slot%4<2 || thread;
    let birth=-puffHash(slot,0,0)*1.45;
    for(let cycle=0;birth<4.48;cycle++){
      const h=k=>puffHash(slot,cycle,k);
      const duration=1.6+h(1);
      const angle=TAU*((slot*.618034+cycle*.312+h(2)*.105)%1);
      const r=outer?4.78+.48*h(3):3.85*Math.pow(h(3),.82);
      const life={slot,cycle,birth,duration,thread,outer,
        x:r*Math.cos(angle),z:r*Math.sin(angle)*.93+.80,dx:Math.cos(angle),dz:Math.sin(angle),
        side:h(4)-.5,rate:.70+h(5),phase:TAU*h(6),spin:(h(7)-.5)*1.3,
        size:(outer?2.90:2.85)+.32*h(8),growth:1.82+.55*h(9),
        tile:'puff'+Math.floor(h(10)*4),mirror:Number(h(11)>.5),opacity:.77+.17*h(12),
        stretch:.93+.24*h(13),fadeOffset:(h(15)-.5)*.42};
      lives.push(life);
      birth+=duration+.06+h(14)*(.10+.14*Math.max(0,birth));
    }
  }
  // Stable back-to-front order avoids flipping the blend at a crossing.
  lives.sort((a,b)=>a.z-b.z);
  const volume=batch('smoke-volume',T.NormalBlending,-1,cloudSlots+threadSlots,true,false);
  volume.mesh.userData.quadsPerColumn=1;
  const volumeMat=volume.mesh.material, tone=new T.Color();
  Object.assign(volumeMat.uniforms,puffMat.uniforms);
  volumeMat.vertexShader='varying float heightAboveFloor;\n'+volumeMat.vertexShader.replace(
    'gl_Position=projectionMatrix*viewMatrix*world;', `heightAboveFloor=world.y;gl_Position=projectionMatrix*viewMatrix*world;
    // Layer thick billboards between their visible face and their ground contact.
    float drop=.87*(world.y-.034);
    gl_Position.z=(projectionMatrix*viewMatrix*(world-vec4(0.,drop,drop,0.))).z;`);
  volumeMat.fragmentShader=smokeField+`
    uniform sampler2D puffs,flow; varying vec2 st; varying vec4 dye;
    varying float heightAboveFloor;
    void main(){
      vec2 uv=fract(st*2.), cell=st-.5*uv, p=ultGround-origin;
      vec2 wind=vec2(-.095,.036)*elapsed;
      float roll=texture2D(flow,.18*p+wind+fract(dye.g*.382)).r;
      float eddy=texture2D(flow,p.yx*.27+vec2(.061,-.13)*elapsed).r;
      vec2 curled=uv+.25*(vec2(roll,eddy)-.5);
      vec4 tex=texture2D(puffs,cell+clamp(curled,.005,.995)*.5);
      float fringe=1.-smoothstep(.28,.495,length(curled-.5));
      float erosion=smoothstep(3.30,5.08+.18*sin(dye.g),elapsed);
      if(dye.b<-.5)erosion*=.70;
      float intact=smoothstep(.03+.62*erosion,.22+.62*erosion,.66*roll+.34*eddy+.19*tex.r);
      float foot=smoothstep(-.55,.20,heightAboveFloor);
      float alpha=dye.a*tex.a*fringe*intact*foot*smokeGuard(ultGround);
      float light=smoothstep(.25,.78,tex.r+.35*(roll-.5)+.30*(uv.y-.5));
      vec3 coal=mix(vec3(.18,.19,.20),vec3(.055,.059,.064),dye.r);
      gl_FragColor=vec4(mix(coal,vec3(.76,.77,.75),light*.83),alpha);
    }`;
  let tailStart=-Infinity, heroMist=0, lastMistTime=0;
  const beastMist=new Float32Array(enemies.length);
  function drawVolume(t){
    beastMist.fill(0);
    const burst=1-Math.pow(1-clamp(t/.3,0,1),3);
    const rise=clamp((t-.028)/.30,0,1), disperse=clamp((t-3.30)/1.65,0,1);
    for(const c of lives){
      if(LOWQ && (c.thread || c.slot%2))continue;
      const age=(t-c.birth)/c.duration;
      if(age<0 || age>=1)continue;
      const a0=c.birth<0 ? clamp(-c.birth/c.duration,0,1) : 0;
      const u=age-a0*(1-rise), wave=c.phase+t*c.rate;
      const drift=u*(.68+.64*u), sway=Math.sin(wave+2*u)-Math.sin(c.phase+c.birth*c.rate);
      const thread=c.thread;
      const outward=(thread?1.93:.69)*u;
      const x=SMOKE.x+burst*c.x+c.dx*outward+1.18*drift+.30*u*sway-c.dz*c.side*u;
      const z=SMOKE.z+burst*c.z+c.dz*outward-.25*drift+.18*u*Math.sin(wave*1.34)+c.dx*c.side*u;
      const y=.25+(.38+(thread?1.88:1.48)*u+.43*disperse*u)*rise;
      const size=c.size*(1+(c.growth-1)*u)*(1+.12*disperse*u)*(.15+.85*burst);
      const opening=clamp(u/.15,0,1), exit=clamp((u-.5)*2,0,1);
      const envelope=opening*opening*(3-2*opening)*(1-exit*exit*(3-2*exit));
      const decay=clamp((t-3.30)/(1.61+c.fadeOffset),0,1);
      const thinning=1-decay*decay*(3-2*decay)*(thread?.71:1);
      const tail=clamp((5.26-t)/.76,0,1);
      const alpha=c.opacity*envelope*rise*thinning*tail*(thread?.31:1.12);
      if(alpha<.0001)continue;
      tone.setRGB(clamp(.5+z*.078-SMOKE.z*.078,0,1),c.slot*8+c.cycle,thread?-1:Number(c.outer));
      if(!thread)for(let i=0;i<enemies.length;i++){
        const e=enemies[i];
        if(e.dead || !e.root.visible)continue;
        const dx=e.x-x,dz=(e.z-e.y-.85)-(z-y);
        const cover=clamp(1-(dx*dx+.62*dz*dz)/(size*size*.53),0,1)*alpha;
        beastMist[i]=Math.min(1,beastMist[i]+cover);
      }
      const rotation=c.spin*u+.22*Math.sin(wave)*u+(thread?.66:0);
      stamp(volume,c.tile,x,y,z,size*(LOWQ?1.26:1)*(thread?.98:1.12),size*c.stretch*(thread?.29:1.10),
        rotation,true,tone,alpha,c.mirror,1-c.mirror,.12*sway*u,thread?.70:c.outer?.596:.43);
    }

  }
  const smokeRim=new T.Group();smokeRim.name='fx:shadow/smoke-rim';smokeRim.visible=false;scene.add(smokeRim);
  // Scarf and blades share pigment and skeleton. Draw their posed triangles
  // together over the smoke; the straw and cloth keep their textured material.
  const mineralGeo=new T.BufferGeometry(),indices=[];
  const rimParts=paperParts.map(p=>p.mesh);
  const fabric=rimParts.find(mesh=>mesh.material.map),steel=rimParts.find(mesh=>mesh.name==='BladeR');
  const mineralParts=rimParts.filter(mesh=>!mesh.material.map);
  const totalVertices=mineralParts.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
  for(const [name,stride] of [['position',3],['normal',3],['skinIndex',4],['skinWeight',4]]){
    const values=new Float32Array(totalVertices*stride);
    let offset=0;
    for(const mesh of mineralParts){
      const attr=mesh.geometry.attributes[name];
      for(let j=0;j<attr.count;j++){
        values[offset++]=attr.getX(j);values[offset++]=attr.getY(j);values[offset++]=attr.getZ(j);
        if(stride===4)values[offset++]=attr.getW(j);
      }
    }
    mineralGeo.setAttribute(name,new T.BufferAttribute(values,stride));
  }
  const uvValues=[],colours=[],kinds=[];
  let offset=0;
  for(const mesh of mineralParts){
    const {position,uv,color}=mesh.geometry.attributes;
    const scale=color?.normalized && color.array instanceof Uint8Array ? 1/255 : color?.normalized && color.array instanceof Uint16Array ? 1/65535 : 1;
    const kind=mesh.name.startsWith('Blade')?2:1;
    for(let i=0;i<position.count;i++){
      uvValues.push(uv.getX(i),uv.getY(i));
      colours.push(color?color.getX(i)*scale:1,color?color.getY(i)*scale:1,color?color.getZ(i)*scale:1);
      kinds.push(kind);
    }
    for(const index of mesh.geometry.index.array)indices.push(offset+index);
    offset+=position.count;
  }
  mineralGeo.setAttribute('uv',new T.Float32BufferAttribute(uvValues,2));
  mineralGeo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  mineralGeo.setAttribute('part',new T.Float32BufferAttribute(kinds,1));
  mineralGeo.setIndex(indices);
  const clearParts=[[fabric,fabric.geometry],[steel,mineralGeo]].map(([source,geometry])=>{
    const mat=source.material.clone(),compile=source.material.onBeforeCompile;
    const hat=source===fabric;
    mat.transparent=true;mat.depthWrite=false;
    mat.customProgramCacheKey=()=> 'smoke-clear-'+source.name;
    mat.onBeforeCompile=(shader,gl)=>{
      compile.call(source.material,shader,gl);
      shader.vertexShader=(hat?'':'attribute float part;')+'varying vec3 rest;varying float smokeHeight,steel;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        smokeHeight=(modelMatrix*vec4(transformed,1.)).y;
        steel=${hat?'0.':'step(1.5,part)'};
        rest=position;
        gl_Position.z-=.000003*gl_Position.w;`);
      shader.fragmentShader='varying vec3 rest;varying float smokeHeight,steel;\n'+shader.fragmentShader.replace('gl_FragColor = LinearTosRGB(gl_FragColor);',`
        gl_FragColor = LinearTosRGB(gl_FragColor);
        // Threshold the radius per fragment: the brim and crown can share a triangle.
        float brim=${hat?'smoothstep(.430,.443,length(rest.xz-vec2(0.,.054)))*step(1.8,rest.y)':'0.'};
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.84,.89,.92),max(steel*.48,brim*.76));
        gl_FragColor.a*=mix(mix(.23,.93,smoothstep(.12,1.05,smokeHeight)),1.,steel);`);
    };
    const copy=new T.SkinnedMesh(geometry,mat);copy.bind(source.skeleton,source.bindMatrix);
    copy.receiveShadow=source.receiveShadow;copy.matrixAutoUpdate=false;copy.frustumCulled=false;copy.renderOrder=3;smokeRim.add(copy);
    return {source,copy};
  });
  moonMat.uniforms.smokeLight=inSmoke;
  function lightSmokeRim(amount){
    smokeRim.visible=amount>0 && HEROES.nin.root.visible;
    if(!smokeRim.visible)return;
    smokeRim.userData.strength=amount;
    for(const {source,copy} of clearParts){
      copy.material.opacity=amount;
      // Unlit copies share the source's bakedFlash shader uniform instead.
      if(copy.material.emissive)copy.material.emissive.copy(source.material.emissive);
      copy.matrix.copy(source.matrixWorld);copy.matrixWorldNeedsUpdate=true;
    }
  }
  // Interleaved inner and outer banks break the radial symmetry. Hold plumes
  // continue the burst motion at a lower height and drift on different clocks.
  function drawPuffs(t,arrival){
    const spread=1-Math.pow(1-clamp(t/.30,0,1),2);
    const settle=clamp((t-.11)/.31,0,1), end=clamp((t-4)/.5,0,1);
    const strength=(1-.55*clamp((t-.3)/3.7,0,1))*(1-end);
    for(let i=0;i<bankCount;i++){
      if(LOWQ && i%4>=2)continue;
      const seed=i*2.39996, wave=Math.sin(seed*1.73);
      const a=seed+.24*Math.sin(seed+t*.68)+(.24+.10*wave)*spread;
      const r=(1.65+(i%4)*1.24+.46*wave+.40*(1-settle))*spread*(1-.64*end*end);
      const w=(2.23+.61*Math.sin(seed+.8))*(.36+.64*spread)*(1-.12*settle)*(1+.08*Math.sin(t*.92+seed));
      const h=w*(.63+.33*(1-settle)+.13*wave);
      const x=SMOKE.x+r*Math.cos(a), z=SMOKE.z+r*Math.sin(a);
      const y=.39*h+.08+(1-settle)*(.43+.26*wave)*spread+.08*Math.sin(seed+t*.64);
      const mirror=(i>>1)%2;
      stamp(puffLayer,'puff'+((i+(i>>2))%4),x,y,z+.8*y,w,h,.46*Math.sin(seed+t*.81)+.24*wave*spread,true,
        puffInk,(.97-.38*settle)*strength*(1-arrival)*(1-arrival),mirror,1-mirror);
    }
  }
  function drawInterrupt(cut,age){
    const t=age/.37, lift=1-Math.pow(1-t,2.4);
    const dx=Math.cos(cut.a),dz=Math.sin(cut.a);
    for(let i=0;i<3;i++){
      const reach=.63+i*.18+t*.38, size=1.23+.25*i+t*.49;
      stamp(puffLayer,'puff'+i,cut.x+reach*dx-.48*dz,.39+i*.39+lift*(.43+i*.53),cut.z+reach*dz+.48*dx,
        size*.71,size*1.08,.22*(i-1)+.13*t,true,interruptInk,1-t*t);
    }
  }
  // Only gameplay HUDs and charge warnings reserve space in the smoke.
  const smokeMask=new T.WebGLRenderTarget(768,768,{depthBuffer:false,stencilBuffer:false});
  for(const mat of [volumeMat,puffMat,smokeMat])mat.uniforms.smokeMask={value:smokeMask.texture};
  // Ink the visible beast surfaces together; the narrow cool ridge follows
  // mesh normals, while the existing HUD stencil protects gameplay colours.
  const beastMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexColors:true,
    uniforms:{origin:smokeOrigin,smokeMask:{value:smokeMask.texture},strength:{value:0}},
    vertexShader:`attribute float shellSide,localMist;varying float density,shellEdge,paleEye;varying vec2 ground;varying vec3 pigment;varying float grazing;
      void main(){
        vec4 w=instanceMatrix*vec4(position,1.);
        ground=w.xz-vec2(0.,w.y-.06);
        vec3 n=normalize(mat3(viewMatrix*instanceMatrix)*normal);grazing=abs(n.z);shellEdge=shellSide;density=localMist;
        // The normal eye is pale paper. Preserve that small landmark through
        // the mist so returning sight is visible against the dark hide.
        paleEye=float(position.x>.54 && position.x<.70 && position.y>.72 && position.y<.80 && color.r>.55);
        pigment=color;gl_Position=projectionMatrix*viewMatrix*w;
        vec2 offset=shellSide*n.xy/max(length(n.xy),.01)*vec2(.0029,.0046)*gl_Position.w;
        gl_Position.xy+=offset;
        vec3 shift=vec3(offset.x/projectionMatrix[0][0],offset.y/projectionMatrix[1][1],0.)*mat3(viewMatrix);
        ground+=shift.xz-vec2(0.,shift.y);
        gl_Position.z+=(shellSide*.008-.000003)*gl_Position.w;
        if(shellSide>.5){
          vec4 floorDepth=projectionMatrix*viewMatrix*vec4(ground.x,.06,ground.y,1.);
          gl_Position.z=max(gl_Position.z,floorDepth.z-.00003*gl_Position.w);
        }
      }`,
    fragmentShader:`uniform sampler2D smokeMask;uniform vec2 origin;uniform float strength;
      varying float density,shellEdge,paleEye;varying vec2 ground;varying vec3 pigment;varying float grazing;
      void main(){
        float guard=texture2D(smokeMask,(ground-origin)/16.+.5).r;
        vec3 ink=mix(.25*pigment,vec3(.51,.56,.58),max(shellEdge,.28*(1.-smoothstep(.025,.17,grazing))));
        ink=mix(ink,pigment*.83,paleEye*(1.-shellEdge));
        gl_FragColor=vec4(ink,mix(.86,.72,shellEdge)*density*strength*smoothstep(.96,1.,guard));
      }`
  });
  const beastSource=boars.values().next().value.geometry;
  const beastGeo=new T.BufferGeometry(), beastVertices=beastSource.attributes.position.count;
  for(const name of ['position','normal','color']){
    const attr=beastSource.attributes[name],data=new attr.array.constructor(attr.array.length*2);
    data.set(attr.array);data.set(attr.array,attr.array.length);
    beastGeo.setAttribute(name,new T.BufferAttribute(data,attr.itemSize,attr.normalized));
  }
  const sides=new Float32Array(beastVertices*2);sides.fill(1,beastVertices);
  beastGeo.setAttribute('shellSide',new T.BufferAttribute(sides,1));
  const bodyIndices=beastSource.index?Array.from(beastSource.index.array):Array.from({length:beastVertices},(_,i)=>i);
  const beastIndices=bodyIndices.slice();
  for(let i=0;i<bodyIndices.length;i+=3)for(const j of [0,2,1])beastIndices.push(beastVertices+bodyIndices[i+j]);
  beastGeo.setIndex(beastIndices);
  const localMist=new T.InstancedBufferAttribute(new Float32Array(enemies.length),1);
  beastGeo.setAttribute('localMist',localMist);
  const beasts=new T.InstancedMesh(beastGeo,beastMat,enemies.length);
  beasts.name='fx:shadow/smoke-beasts';beasts.frustumCulled=false;beasts.visible=false;
  beasts.renderOrder=2;scene.add(beasts);
  function lightSmokeBeasts(strength){
    beasts.count=0;
    for(const [i,e] of enemies.entries()){
      if(!beastMist[i] || e.tele.visible || e.flash>0)continue;
      const body=boars.get(e);localMist.setX(beasts.count,Math.min(1,beastMist[i]*3));
      body.updateWorldMatrix(true,false);beasts.setMatrixAt(beasts.count++,body.matrixWorld);
    }
    beasts.visible=strength>0 && beasts.count>0;
    localMist.needsUpdate=true;beasts.instanceMatrix.needsUpdate=true;beastMat.uniforms.strength.value=strength;
  }
  const guardPlane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{...smokeMat.uniforms,origin:smokeOrigin},depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:crowdHudShader.replace('smoothstep(.085,.115,max','smoothstep(.035,.05,max')+
      `uniform vec2 origin;varying vec2 q;void main(){
        vec2 ground=origin+(q-.5)*16.;
        gl_FragColor=vec4(vec3(clearStarHud(ground)),1.);
      }`
  }));
  // Reserve only the real charge strip and the charging boar's silhouette.
  // The smoke immediately beside either warning keeps its normal density.
  const warningStencils=new T.Group(), warningCopies=[];
  function warningStencil(centre){
    return new T.ShaderMaterial({
      uniforms:{origin:smokeOrigin,centre:{value:centre}},
      depthWrite:false,depthTest:false,side:T.DoubleSide,
      vertexShader:`uniform vec3 centre;uniform vec2 origin;
        void main(){vec4 w=modelMatrix*vec4(centre+(position-centre)*1.26,1.);
        gl_Position=vec4((w.xz-vec2(0.,w.y-.06)-origin)/8.,0.,1.);}`,
      fragmentShader:'void main(){gl_FragColor=vec4(0.,0.,0.,1.);}'
    });
  }
  const guardBody=warningStencil(new T.Vector3(0,.65,0)),guardStrip=warningStencil(new T.Vector3(.5,0,0));
  for(const [e,body] of boars){
    for(const source of [body,e.tele]){
      const mat=source===body?guardBody:guardStrip;
      const copy=new T.Mesh(source.geometry,mat);
      copy.frustumCulled=false;copy.matrixAutoUpdate=false;warningStencils.add(copy);
      warningCopies.push({e,source,copy});
    }
  }
  guardPlane.frustumCulled=false;
  function paintSmokeGuard(){
    const target=renderer.getRenderTarget(),clear=renderer.autoClear;
    try{
      renderer.autoClear=false;renderer.setRenderTarget(smokeMask);
      renderer.render(guardPlane,cam);
      let charging=false;
      for(const {e,source,copy} of warningCopies){
        copy.visible=e.tele.visible && e.root.visible;
        if(copy.visible){
          source.updateWorldMatrix(true,false);copy.matrix.copy(source.matrixWorld);
          copy.matrixWorldNeedsUpdate=true;charging=true;
        }
      }
      if(charging){warningStencils.updateMatrixWorld(true);renderer.render(warningStencils,cam);}
    }finally{renderer.setRenderTarget(target);renderer.autoClear=clear;}
  }
  // Draw at four times the display resolution so the eye remains legible at HUD size.
  function blindBadge(){
    const image=document.createElement('canvas');image.width=image.height=96;
    const pen=image.getContext('2d');
    pen.fillStyle='#10151a';pen.beginPath();pen.roundRect(3,4,90,88,9);pen.fill();
    pen.strokeStyle='#edf2ff';pen.lineWidth=7;pen.lineJoin='round';pen.lineCap='round';
    pen.beginPath();pen.moveTo(11,48);
    pen.quadraticCurveTo(44,8,85,48);pen.quadraticCurveTo(46,85,11,48);pen.closePath();pen.stroke();
    pen.fillStyle='#edf2ff';pen.beginPath();pen.arc(48,48,12,0,TAU);pen.fill();
    // The cross is centred on the eye and its strokes reach past the eye outline.
    pen.beginPath();pen.moveTo(21,19);pen.lineTo(75,77);pen.moveTo(75,19);pen.lineTo(21,77);
    pen.strokeStyle='#10151a';pen.lineWidth=11;pen.stroke();
    pen.strokeStyle='#ff8170';pen.lineWidth=6;pen.stroke();
    return new T.CanvasTexture(image);
  }
  const badgeGeo=new T.PlaneGeometry(1,1);
  const badgeOpacity=new T.InstancedBufferAttribute(new Float32Array(enemies.length),1);
  badgeGeo.setAttribute('fade',badgeOpacity);
  const badges=new T.InstancedMesh(badgeGeo,new T.ShaderMaterial({
    uniforms:{badge:{value:blindBadge()}},transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`attribute float fade;varying float opacity;varying vec2 st;
      void main(){opacity=fade;st=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D badge;varying float opacity;varying vec2 st;
      void main(){vec4 c=texture2D(badge,st);gl_FragColor=vec4(c.rgb,c.a*opacity);}`
  }),enemies.length);
  badges.name='fx:shadow/smoke-signs';badges.renderOrder=10;badges.frustumCulled=false;badges.visible=false;scene.add(badges);
  const hudRight=new T.Vector3(),hudUp=new T.Vector3(),badgeScale=new T.Vector3(),badgeMatrix=new T.Matrix4();
  const occupied=Array.from({length:enemies.length*3},()=>new T.Vector4());
  let occupiedCount=0;
  function reserve(x,y,halfWidth,halfHeight){
    occupied[occupiedCount++].set(x-halfWidth,y-halfHeight,x+halfWidth,y+halfHeight);
  }
  function freeBadge(x,y,h){
    for(let i=0;i<occupiedCount;i++){
      const box=occupied[i];
      if(x+h>box.x && x-h<box.z && y+h>box.y && y-h<box.w)return false;
    }
    return true;
  }
  function reserveEnemyHud(){
    occupiedCount=0;hudRight.set(1,0,0).applyQuaternion(cam.quaternion);hudUp.set(0,1,0).applyQuaternion(cam.quaternion);
    for(const e of enemies){
      if(!e.bars.visible)continue;
      const x=e.bars.position.dot(hudRight),y=e.bars.position.dot(hudUp);
      reserve(x,y+.01,.53,.117); // black base, 1.06 × .234
      if(e.mark>0)reserve(x+(Math.min(3,e.mark)-3)*.10,y+.24,.10*Math.min(3,e.mark)+.008,.108);
    }
  }
  function drawBlindBadge(e,life,age){
    const pos=e.bars.position,x=pos.dot(hudRight),y=pos.dot(hudUp)+.01;
    const size=.234*(e.elite?2.48:2.30),h=size*.5;
    const gap=.051,beside=.53+h+gap;
    const centre=cam.position.dot(hudRight),left=centre+cam.left/cam.zoom,right=centre+cam.right/cam.zoom;
    const barOnscreen=x+.53>=left && x-.53<=right;
    const fits=(candidate)=>!barOnscreen || (candidate-h>=left && candidate+h<=right);
    let bx=x-beside,by=y;
    // Reserve full-size boxes even during pop-in and blinking, so slots stay stable.
    if(!fits(bx) || !freeBadge(bx,by,h+.022)){
      bx=x+beside;
      if(!fits(bx) || !freeBadge(bx,by,h+.022)){
        bx=barOnscreen?clamp(x,left+h,right-h):x;by=y+.36+h+gap;
        // At the top of the viewport use rows below the bar.
        const ceiling=cam.position.dot(hudUp)+cam.top/cam.zoom;
        while(by+h<ceiling && !freeBadge(bx,by,h+.022))by+=size+gap;
        if(by+h>=ceiling){
          by=y-.117-h-gap;
          while(!freeBadge(bx,by,h+.022))by-=size+gap;
        }
      }
    }
    reserve(bx,by,h,h);
    const t=clamp(age/.1,0,1),scale=size*(.58+.42*(1-(1-t)**3)+.06*Math.sin(Math.PI*t));
    const blink=e.blind>0 && e.blind<.5 ?.82+.18*Math.cos((.5-e.blind)*TAU*4):1;
    corner.copy(pos).addScaledVector(hudRight,bx-x).addScaledVector(hudUp,by-y+.01);
    badgeMatrix.compose(corner,e.bars.quaternion,badgeScale.set(scale,scale,1));
    badgeOpacity.setX(badges.count,blink*life);badges.setMatrixAt(badges.count++,badgeMatrix);
  }
  const firstBlind=enemies.map(()=>0),lastBlind=enemies.map(()=>-Infinity);
  function drawSmokeSigns(){
    badges.count=0;
    if(inkSmoke && enemies.some((e,i)=>e.blind>0 || visualClock-lastBlind[i]<.15))reserveEnemyHud();
    if(inkSmoke)for(const [i,e] of enemies.entries()){
      if(e.dead || !e.root.visible){lastBlind[i]=-Infinity;continue;}
      if(e.blind>0){
        if(visualClock-lastBlind[i]>.15)firstBlind[i]=visualClock;
        lastBlind[i]=visualClock;
      }
      const age=4.5-SMOKE.t,life=1-(visualClock-lastBlind[i])/.15;
      if(life>0 && e.bars.visible)drawBlindBadge(e,life,visualClock-firstBlind[i]);
      const cut=smokeInterrupts[i];
      if(!LOWQ && cut.active && SMOKE.on && age>=0 && age<.37)drawInterrupt(cut,age);
    }
    badges.visible=badges.count>0;badgeOpacity.needsUpdate=true;badges.instanceMatrix.needsUpdate=true;
  }
  const goldOrder=new Map();
  function orderSmokeArcs(active){
    for(const [arc,order] of goldOrder)if(!active || !arc.visible || arc.material!==BK_MAT[1]){
      arc.renderOrder=order;goldOrder.delete(arc);
    }
    if(active)for(const {bk} of enemies)if(bk?.visible && bk.material===BK_MAT[1] && !goldOrder.has(bk)){
      goldOrder.set(bk,bk.renderOrder);bk.renderOrder=4;
    }
  }
  function resetSmoke(){
    orderSmokeArcs(false);
    for(const mesh of smokeSlots.keys())forgetSmoke(mesh);
    for(const cut of smokeInterrupts)cut.active=false;
    tailStart=-Infinity;heroMist=0;lastMistTime=visualClock;
    inSmoke.value=0;lightSmokeRim(0);beasts.visible=false;
    lastBlind.fill(-Infinity);badges.visible=false;
    for(const layer of [volume,smokeWash,puffLayer]){layer.begin();layer.end();}
  }
  function drawSmoke(){
    smokeWash.begin();puffLayer.begin();volume.begin();lightSmokeRim(0);inSmoke.value=0;beasts.visible=false;
    const blendStep=clamp((visualClock-lastMistTime)/.14,0,1);lastMistTime=visualClock;
    if(SMOKE.on)tailStart=visualClock+SMOKE.t;
    else if(visualClock<tailStart-.033 || heroKey!=='nin')tailStart=-Infinity;
    const age=SMOKE.on?4.5-SMOKE.t:4.5+visualClock-tailStart;
    orderSmokeArcs(inkSmoke && age<5.26);
    if(inkSmoke && age<5.26){
      smokeM.visible=false;
      for(const [i,e] of enemies.entries()){
        const bar=e.bars;
        warnings[i].set(e.tele.visible?e.x:1e4,e.z,Math.cos(e.la),Math.sin(e.la));
        visibleMarks[i]=e.mark;
        barGround[i].set(bar.visible?bar.position.x:1e4,bar.position.z-bar.position.y+.06);
      }
      smokeClock.value=age;
      smokeOrigin.value.set(SMOKE.x,SMOKE.z);
      const t=smokeClock.value;
      const progress=clamp((t-.073)/.31,0,1), arrival=progress*progress*(3-2*progress);
      const distance=Math.hypot(P.x-SMOKE.x,P.z-SMOKE.z);
      const radius=6.5*(1-Math.pow(1-clamp(t/.29,0,1),2));
      const inner=clamp((radius-distance)/1.05,0,1);
      const target=inner*inner*(3-2*inner)*arrival*clamp((5.02-t)/.82,0,1);
      heroMist+=clamp(target-heroMist,-blendStep,blendStep);
      // The body rim may finish fading after a teleport; the attack edge belongs only inside.
      inSmoke.value=distance<radius?heroMist:0;
      if(arrival<1)drawPuffs(t,arrival);
      drawVolume(t);
      lightSmokeRim(heroMist);
      lightSmokeBeasts(arrival*clamp((5.02-t)/.82,0,1));
      if(t<.83)for(let i=0;i<4;i++){
        const u=i%2,v=i>>1;
        corner.set(SMOKE.x+14*(u-.5),.030,SMOKE.z+14*(v-.5));
        smokeWash.vertex(corner,basicUV,u,v,ink,1);
      }
    }
    if(!inkSmoke || age>=5.26)heroMist=0;
    smokeWash.end();
    drawSmokeSigns();puffLayer.end();volume.end();
    if(inkSmoke && age<5.26)paintSmokeGuard();
  }

  const paint = pose;
  pose = function(dt) {
    const sparksBeforePose=sI;
    paint(dt);
    if(heroKey==='nin' && P.holding && !P.atk && !P.dodge && P.holdT>=.25){
      maskFlurryPool(sparks,sparksBeforePose,sI);maskFlurry(chargeLight);
    }else freeFlurry(chargeLight);
    // Photograph the posed lunge once per cast, including a mid-cast switch into C.
    if((style.id==='c' || style.id==='e') && sourceGhost && P.atk===shadowAttack){
      if(sourceGhost.printRevision!==sourceGhost.shadowGeneration) exposeEcho(sourceGhost);
      if(style.id==='c' && sourceGhost.contactRevision!==sourceGhost.shadowGeneration &&
         impacts.some(h=>h.kill && h.print===sourceGhost && h.printGeneration===sourceGhost.shadowGeneration))
        exposeEcho(sourceGhost,true);
    }
    // Capture the last displayed level before advancing the fade on an input frame.
    if(style.id==='e' && visualClock-veilHit<2 && buffer>0 && bufKind==='skill' && bufSlot===0 && shadowStock()>0)
      holdFinalVeil(visualClock+dt+.025);
    visualClock+=dt;
    if(style.id==='e') nightTint+=clamp((veilRage ? .55 : 0)-nightTint,-4*dt,4*dt);
    darkness=0; floor.begin(); radiance.begin();
    for (const m of silhouettes) m.visible=false;
    for(const layer of [pigment,gleam,front,warm]) layer.mesh.material.uniforms.inkUV.value=style.id==='a';
    front.mesh.layers.set(style.id==='b' ? 1 : 0);
    for (const layer of [pigment,front,warm]) layer.mesh.material.uniforms.iceMask.value=Number(style.id==='b');
    if (heroKey!=='nin' || hitLight.intensity>flashIntensity+.001){basicRelease(hitLight);freeFlurry(hitLight);release(hitLight);}
    flashIntensity=hitLight.intensity;
    marks.begin(); pigment.begin(); gleam.begin(); front.begin(); warm.begin();
    const attacking=heroKey==='nin' && P.atk && P.atk===shadowAttack;
    if(style.id==='b' || style.id==='e') enemies.forEach((e,i)=>warnings[i].set(e.tele.visible ? e.x : 1e4,e.z,Math.cos(e.la),Math.sin(e.la)));
    torso.getWorldPosition(chest);
    for (let i=0; i<hands.length; i++) {
      if (attacking) handBones[i].getWorldPosition(hands[i]);
      else hands[i].set(1e4,1e4,1e4);
    }
    for (const m of wakes) {
      if (P.atk===ultAttack && ultAttack && m.visible && strikeCount &&
          Math.hypot(m.position.x-strikes[strikeCount-1].mx,m.position.z-strikes[strikeCount-1].mz)<.15) tag(m,true);
      else if (!m.visible || (P.atk?.name==='chainhit' && !ultLegacy.has(m))) release(m);
      else if (attacking && Math.hypot(m.position.x-path.x-path.dx*.5,m.position.z-path.z-path.dz*.5)<.12) tag(m);
    }
    if (attacking) {
      if (enabled) { TR.mesh.visible=false; for (const m of slashes) m.visible=false; }
      sampleBlade();
    }
    if (enabled && !(tjsShadow && style.id==='e')) {
      style.path(clock-path.time);
      style.blade(attacking);
      for (const hit of impacts) style.impact(hit,clock-hit.time);
    }
    tjsShadow?.update(visualClock, impacts, hands, chest, heroKey==='nin' && style.id==='e');
    basicBlade.begin();basicMarks.begin();
    paintBasicBlade();paintBasicMarks();
    flurryInk.begin();flurryGround.begin();
    paintCharge();
    if(flurryMode!=='0' && flurrySwing(P.atk))paintFlurryBlade(P.atk);
    paintFlurryHits(flurryMode!=='0' && heroKey==='nin');
    flurryReflection.visible=false;
    for(const [enemy,remaining] of flurryVictims){
      if(enemy.matKey!=='flash'){flurryVictims.delete(enemy);continue;}
      setMat(enemy,flurryMode==='0'||remaining===2?M.flash:null);
      if(flurryMode!=='0' && remaining>0){
        if(remaining===1){
          const skin=sweepSkins.get(enemy),dx=Math.cos(skin.angle),dy=Math.sin(skin.angle);
          flurryAnchor.set(enemy.x,enemy.y+.78,enemy.z).applyMatrix4(cam.matrixWorldInverse);
          skin.plane.value.set(dx,dy,-dx*flurryAnchor.x-dy*flurryAnchor.y);
          skin.body.material=skin.material;
        }
        const finish=flurrySwing(P.atk) && P.atk.hitN===6;
        flurryReflection.intensity=finish?.63:.18;
        flurryReflection.distance=finish?2.88:1.85;
        const offset=finish?.72:0;
        flurryReflection.position.set(enemy.x+offset*Math.cos(P.aim),finish?.92:enemy.y+.88,enemy.z+offset*Math.sin(P.aim));
        flurryReflection.visible=true;
      }
      flurryVictims.set(enemy,Math.max(0,remaining-1));
    }
    flurryInk.end();flurryGround.end();
    for(const [enemy,remaining] of basicVictims){
      if(enemy.matKey!=='flash'){basicVictims.delete(enemy);continue;}
      setMat(enemy,remaining>0?M.flash:null);
      basicVictims.set(enemy,Math.max(0,remaining-1));
    }
    basicBlade.end();basicMarks.end();
    drawSmoke();
    ultMarks=false; drawUltimate();
    for (const g of shadowPrints) {
      const mat=prints.get(g), mesh=g.g.children[0];
      mesh.material=enabled ? mat : g.mat;
      mesh.visible=!enabled || (style.id==='a' && g.t<.25); mat.uniforms.progress.value=g.t/.25;
    }
    for (const [e,frames] of flashes) {
      if (e.matKey!=='flash') { flashes.delete(e); continue; }
      if (enabled) {
        setMat(e,e.state==='lunge' || e.state==='windup' ? M.warn : null);
        if (frames<2 && style.id!=='e') boars.get(e).material=quillFlash;
      }
      flashes.set(e,frames+1);
    }
    marks.end(); pigment.end(); gleam.end(); front.end(); warm.end(); floor.end(); radiance.end();
    groundGlow.visible=floor.mesh.visible && !LOWQ;
    if(ultMarks || (style.id==='b' && (front.mesh.visible || warm.mesh.visible)) || (style.id==='e' && darkness>0))
      outlineGeometry.setDrawRange(0,poseOutline.writeOutline(outlineBuffer,0,outline.position));
  };
  if (QP.get('shadowfx')==='tjs') {
    tjsShadow=createTjsShadowFx(T,scene,cam);
    window.SHADOW_TJS=tjsShadow;
  }
}
