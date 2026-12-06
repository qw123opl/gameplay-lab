// =====================================================================
// 近戰主原型：three.js，正交鏡頭鎖俯視 2.5D，模型全部程式生成
// =====================================================================
const T=THREE,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const eo=t=>1-(1-t)*(1-t),eio=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2,TAU=Math.PI*2;
function rng(seed){let s=seed>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
const view=document.getElementById('view');
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
view.appendChild(renderer.domElement);
const scene=new T.Scene();scene.fog=new T.Fog(0x2a2338,34,62);
const VH=10.5,cam=new T.OrthographicCamera(-12,12,VH/2,-VH/2,.1,120);
const CAMOFF=new T.Vector3(0,24,24);
const composer=new T.EffectComposer(renderer),bloom=new T.UnrealBloomPass(new T.Vector2(960,600),.7,.6,.72);
composer.addPass(new T.RenderPass(scene,cam));composer.addPass(bloom);
// 調色後製：飽和度、對比、色調、暗角、只留紅色
const GRADE=new T.ShaderPass({uniforms:{tDiffuse:{value:null},rage:{value:0},sat:{value:1},con:{value:1},vig:{value:.5},keep:{value:0},post:{value:0},tint:{value:new T.Vector3(1,1,1)}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform sampler2D tDiffuse;uniform float sat,con,vig,keep,post,rage;uniform vec3 tint;varying vec2 vUv;
 float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}float b4(vec2 a){return b2(.5*a)*.25+b2(a);}
 void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;float l=dot(c,vec3(.299,.587,.114));
  float red=smoothstep(.12,.32,c.r-max(c.g,c.b))*keep;vec3 g=mix(vec3(l),c,sat);c=mix(g,vec3(c.r,c.g*.35,c.b*.35),red);
  c=(c-.5)*con+.5;c*=tint;vec2 d=vUv-.5;c*=1.-vig*dot(d,d)*1.6;
  if(rage>0.){float l2=dot(c,vec3(.299,.587,.114));c=mix(c,vec3(l2*1.5+.04,l2*.5,l2*.46),rage*.36);c=mix(c,vec3(.55,0.,.02),clamp(rage*(dot(d,d)-.07)*3.4,0.,.8));} // 殺機：整體偏紅，四周壓成血紅
  if(post>0.)c=floor(c*post+b4(gl_FragCoord.xy)*.45+.28)/post;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`});
composer.addPass(GRADE);let hitScale=1;
let LOWQ=matchMedia('(pointer:coarse)').matches; // 觸控裝置預設省電畫質
function resize(){let w=view.clientWidth,h=view.clientHeight||w*.625;let px=(typeof LOOKS!='undefined'&&LOOKS[look]&&LOOKS[look].pixel)||0;if(px)px=clamp(Math.round(w/440),1,3);
 if(px){w=Math.round(w/px);h=Math.round(h/px);renderer.setPixelRatio(1)}else renderer.setPixelRatio(LOWQ?1:Math.min(devicePixelRatio||1,2));renderer.domElement.style.imageRendering=px?'pixelated':'auto';
 renderer.setSize(w,h,false);composer.setSize(w,h);const a=w/h,vh=Math.max(VH,15/a);cam.top=vh/2;cam.bottom=-vh/2;cam.left=-vh*a/2;cam.right=vh*a/2;cam.updateProjectionMatrix()}
addEventListener('resize',resize);

// ---------------- 材質（共用，換外觀時只改顏色） ----------------
const grad=new T.DataTexture(new Uint8Array([60,60,60,135,135,135,215,215,215,255,255,255]),4,1,T.RGBFormat);grad.minFilter=grad.magFilter=T.NearestFilter;grad.needsUpdate=true;
const toon=c=>new T.MeshToonMaterial({color:c,gradientMap:grad});
const M={cloth:toon(0x343a5e),clothDark:toon(0x23263f),mask:toon(0xefe3c4),horn:toon(0xd9c08a),scarf:new T.MeshToonMaterial({color:0xd42a36,gradientMap:grad,side:T.DoubleSide}),
 blade:new T.MeshStandardMaterial({color:0xdfe6ee,metalness:.9,roughness:.25,emissive:0x333a44}),hilt:toon(0xb98a3c),
 stone:toon(0x8e8b84),stoneDark:toon(0x5f5d58),eBody:toon(0x7d7a6a),eShell:toon(0x4a4840),eHorn:toon(0xe8dcc0),grass:toon(0x5f8f4e),
 eye:new T.MeshBasicMaterial({color:0xff4a2a}),eEye:new T.MeshBasicMaterial({color:0xffd23f}),lamp:new T.MeshBasicMaterial({color:0xffb347}),
 flash:new T.MeshBasicMaterial({color:0xffffff}),
 ground:new T.MeshStandardMaterial({color:0xffffff,roughness:.92,metalness:0})};
const OUT=new T.ShaderMaterial({uniforms:{t:{value:.035},c:{value:new T.Color(0x121216)}},side:T.BackSide,
 vertexShader:'uniform float t;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*t,1.);}',
 fragmentShader:'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}'});
function mesh(geo,mat,out=true){const m=new T.Mesh(geo,mat);m.castShadow=true;m.receiveShadow=true;m.userData.mat=mat;if(out){const o=new T.Mesh(geo,OUT);o.userData.outline=true;m.add(o)}return m}
// 以一端為樞紐、沿 +X 延伸的圓柱
function limbGeo(len,r0,r1,seg=8){const g=new T.CylinderGeometry(r1,r0,len,seg);g.rotateZ(-Math.PI/2);g.translate(len/2,0,0);return g}

// ---------------- 地面與場景 ----------------
function groundTex(kind){const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d'),r=rng(5);
 if(kind=='paper'){g.fillStyle='#ece3cf';g.fillRect(0,0,1024,1024);for(let i=0;i<40;i++){const x=r()*1024,y=r()*1024,rr=40+r()*140,gr=g.createRadialGradient(x,y,0,x,y,rr);gr.addColorStop(0,'rgba(40,36,30,.13)');gr.addColorStop(1,'rgba(40,36,30,0)');g.fillStyle=gr;g.fillRect(x-rr,y-rr,rr*2,rr*2)}
  for(let i=0;i<500;i++){g.strokeStyle='rgba(60,50,40,.12)';g.lineWidth=1;const x=r()*1024,y=r()*1024,a=r()*TAU;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*14,y+Math.sin(a)*14);g.stroke()}}
 else if(kind=='snow'){g.fillStyle='#e8eefc';g.fillRect(0,0,1024,1024);for(let i=0;i<70;i++){const x=r()*1024,y=r()*1024,rr=30+r()*120,gr=g.createRadialGradient(x,y,0,x,y,rr);gr.addColorStop(0,r()<.5?'rgba(120,140,200,.22)':'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(150,170,220,0)');g.fillStyle=gr;g.fillRect(x-rr,y-rr,rr*2,rr*2)}
  for(let i=0;i<60;i++){g.fillStyle='rgba(70,80,110,.5)';g.beginPath();g.ellipse(r()*1024,r()*1024,6+r()*16,4+r()*10,r()*3,0,TAU);g.fill()}}
 else if(kind=='lava'||kind=='lavaE'){const E=kind=='lavaE';g.fillStyle=E?'#000':'#2a2224';g.fillRect(0,0,1024,1024);
  if(!E)for(let i=0;i<900;i++){const v=30+r()*40|0;g.fillStyle=`rgba(${v+12},${v},${v},.5)`;g.beginPath();g.arc(r()*1024,r()*1024,4+r()*22,0,TAU);g.fill()}else for(let i=0;i<900;i++){r();r();r();r()}
  const rc=rng(77);for(let i=0;i<34;i++){let x=rc()*1024,y=rc()*1024,a=rc()*TAU;g.beginPath();g.moveTo(x,y);for(let k=0;k<9;k++){a+=(rc()-.5)*1.3;x+=Math.cos(a)*(22+rc()*30);y+=Math.sin(a)*(22+rc()*30);g.lineTo(x,y)}
   g.lineJoin='round';if(E){g.strokeStyle='rgba(255,70,10,.5)';g.lineWidth=16;g.stroke();g.strokeStyle='#ff7a1a';g.lineWidth=6;g.stroke();g.strokeStyle='#ffe08a';g.lineWidth=2;g.stroke()}else{g.strokeStyle='#0a0606';g.lineWidth=9;g.stroke()}}}
 else if(kind=='meadow'){g.fillStyle='#5e9a48';g.fillRect(0,0,1024,1024);for(let i=0;i<260;i++){g.fillStyle=['#6aa850','#548c40','#78b45a','#4f8540'][(r()*4)|0];g.beginPath();g.ellipse(r()*1024,r()*1024,20+r()*70,14+r()*44,r()*3,0,TAU);g.fill()}
  g.strokeStyle='#b89a68';g.lineWidth=120;g.lineCap='round';g.beginPath();g.moveTo(-50,520);g.bezierCurveTo(300,380,700,660,1074,520);g.stroke();g.strokeStyle='#c8ac7a';g.lineWidth=80;g.stroke();
  for(let i=0;i<500;i++){g.fillStyle=['#fff6d0','#f2a0b0','#ffe070','#ffffff'][(r()*4)|0];g.fillRect(r()*1024,r()*1024,5,5)}for(let i=0;i<1400;i++){g.fillStyle='rgba(40,80,30,.5)';g.fillRect(r()*1024,r()*1024,3,7)}}
 else{g.fillStyle='#17161c';g.fillRect(0,0,1024,1024);
  for(let row=0;row<13;row++)for(let k=-1;k<14;k++){const x=k*80+(row%2)*40,y=row*80,j=()=>(r()-.5)*10,v=58+r()*26|0;
   g.beginPath();g.moveTo(x+4+j(),y+4+j());g.lineTo(x+76+j(),y+4+j());g.lineTo(x+76+j(),y+76+j());g.lineTo(x+4+j(),y+76+j());g.closePath();
   g.fillStyle=`rgb(${v},${v-2},${v+10})`;g.fill();g.save();g.clip();g.fillStyle='rgba(255,255,255,.07)';g.fillRect(x,y,80,12);g.fillStyle='rgba(0,0,0,.14)';g.fillRect(x+56,y,24,80);
   if(r()<.25){g.fillStyle='rgba(70,110,60,.35)';g.beginPath();g.arc(x+r()*80,y+r()*80,10+r()*22,0,TAU);g.fill()}g.restore()}}
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(5,5);t.anisotropy=8;return t}
const TEX={stone:groundTex('stone'),paper:groundTex('paper'),snow:groundTex('snow'),lava:groundTex('lava'),meadow:groundTex('meadow')};
M.ground.emissiveMap=groundTex('lavaE');M.ground.emissive=new T.Color(0xffffff);M.ground.emissiveIntensity=0;
const ground=new T.Mesh(new T.PlaneGeometry(90,90),M.ground);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
const ARENA=10.5,lampLights=[];
(function props(){const r=rng(9);
 // 石燈
 for(const [x,z] of [[-6,-4.5],[6.5,-5],[-7,4.5],[7,5]]){const g=new T.Group();g.position.set(x,0,z);
  const a=mesh(new T.BoxGeometry(1,.3,1),M.stoneDark);a.position.y=.15;const b=mesh(new T.BoxGeometry(.5,1.1,.5),M.stone);b.position.y=.85;
  const w=mesh(new T.BoxGeometry(.56,.34,.56),M.lamp,false);w.position.y=1.5;w.castShadow=false;const cap=mesh(new T.ConeGeometry(.75,.5,4),M.stoneDark);cap.position.y=1.95;cap.rotation.y=Math.PI/4;
  const l=new T.PointLight(0xffa858,1,7.5,2);l.position.y=1.5;lampLights.push(l);g.add(a,b,w,cap,l);scene.add(g)}
 // 殘柱圍成場地
 for(let i=0;i<14;i++){const a=i/14*TAU+.2,h=.8+r()*2.6,p=mesh(new T.CylinderGeometry(.5,.58,h,8),r()<.5?M.stone:M.stoneDark);p.position.set(Math.cos(a)*(ARENA+2),h/2,Math.sin(a)*(ARENA+1.2)*.8);p.rotation.z=(r()-.5)*.12;scene.add(p)}
 // 碎石
 for(let i=0;i<26;i++){const s=.15+r()*.35,p=mesh(new T.DodecahedronGeometry(s,0),M.stoneDark);const a=r()*TAU,d=4+r()*12;p.position.set(Math.cos(a)*d,s*.5,Math.sin(a)*d*.8);p.rotation.set(r()*3,r()*3,r()*3);scene.add(p)}
 // 草
 const gg=new T.ConeGeometry(.05,.45,4);gg.translate(0,.22,0);const inst=new T.InstancedMesh(gg,M.grass,700),d=new T.Object3D();
 for(let i=0;i<700;i++){const cl=i%7==0;if(cl)props.c=[(r()-.5)*36,(r()-.5)*28];d.position.set(props.c[0]+(r()-.5)*.9,0,props.c[1]+(r()-.5)*.9);d.rotation.set((r()-.5)*.6,r()*3,(r()-.5)*.6);d.scale.setScalar(.7+r()*.9);d.updateMatrix();inst.setMatrixAt(i,d.matrix)}
 inst.receiveShadow=true;scene.add(inst);
})();
// 螢火
const flies=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0xffd27a,size:.14,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}));
(function(){const r=rng(2),p=new Float32Array(120*3);for(let i=0;i<120;i++){p[i*3]=(r()-.5)*40;p[i*3+1]=.4+r()*3;p[i*3+2]=(r()-.5)*30}flies.geometry.setAttribute('position',new T.BufferAttribute(p,3));flies.userData.base=p.slice()})();scene.add(flies);
// 燈光
const hemi=new T.HemisphereLight(0x8fa0ff,0x3a2a2a,.6);scene.add(hemi);
const sun=new T.DirectionalLight(0xffb070,1.05);sun.position.set(-14,20,8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:1,far:70});sun.shadow.bias=-.0006;scene.add(sun,sun.target);
const rim=new T.DirectionalLight(0x6fb6ff,.5);rim.position.set(10,8,-16);scene.add(rim);
const hitLight=new T.PointLight(0xffe2b0,0,7,2);scene.add(hitLight);

// ---------------- 主角：赤綾 ----------------
function buildHero(){
 const root=new T.Group(),body=new T.Group();root.add(body);
 const hips=new T.Group();hips.position.y=.8;body.add(hips);
 const leg=z=>{const p=new T.Group();p.position.set(0,0,z);p.rotation.z=-Math.PI/2;const l=mesh(limbGeo(.78,.11,.075),M.clothDark);const f=mesh(new T.BoxGeometry(.12,.26,.15),M.clothDark);f.position.set(.76,.07,0);p.add(l,f);hips.add(p);return p};
 const legL=leg(.13),legR=leg(-.13);
 const torso=new T.Group();hips.add(torso);
 const cg=new T.CylinderGeometry(.19,.46,.95,10,1);cg.translate(0,.3,0);const cloak=mesh(cg,M.cloth);torso.add(cloak);
 const chest=mesh(new T.SphereGeometry(.24,10,8),M.cloth);chest.position.y=.62;chest.scale.set(1,.8,1.25);torso.add(chest);
 const head=new T.Group();head.position.y=.98;torso.add(head);
 const hood=mesh(new T.SphereGeometry(.21,12,10),M.clothDark);head.add(hood);
 const mask=mesh(new T.SphereGeometry(.2,12,10,0,TAU,0,Math.PI),M.mask);mask.scale.set(.55,.95,.8);mask.position.x=.1;head.add(mask);
 const horn=mesh(new T.ConeGeometry(.055,.42,6),M.horn);horn.position.set(-.02,.3,0);horn.rotation.z=.55;head.add(horn);
 for(const z of[.07,-.07]){const e=new T.Mesh(new T.BoxGeometry(.03,.025,.07),M.eye);e.position.set(.215,.02,z);head.add(e)}
 const armL=new T.Group();armL.position.set(0,.66,.27);armL.rotation.z=-1.3;armL.add(mesh(limbGeo(.5,.075,.06),M.cloth));torso.add(armL);
 const wp=new T.Group();wp.position.set(0,.62,-.2);wp.rotation.order='YZX';torso.add(wp);
 wp.add(mesh(limbGeo(.5,.075,.06),M.cloth));
 const hilt=mesh(limbGeo(.26,.035,.035,6),M.hilt);hilt.position.x=.4;wp.add(hilt);
 const guard=mesh(new T.BoxGeometry(.05,.07,.2),M.hilt);guard.position.x=.64;wp.add(guard);
 const bs=new T.Shape();bs.moveTo(0,-.05);bs.lineTo(.85,-.06);bs.quadraticCurveTo(1.12,-.02,1.22,.14);bs.quadraticCurveTo(1.0,.06,.82,.05);bs.lineTo(0,.05);bs.closePath();
 const bg=new T.ExtrudeGeometry(bs,{depth:.025,bevelEnabled:false});bg.translate(0,0,-.0125);const blade=mesh(bg,M.blade,false);blade.position.x=.66;wp.add(blade);
 return{root,body,hips,torso,head,legL,legR,armL,wp};
}
let H=buildHero();scene.add(H.root);
// 綾巾：Verlet 繩鏈 + 緞帶網格
const SC={n:10,p:[],q:[]};for(let i=0;i<SC.n;i++){SC.p.push(new T.Vector3());SC.q.push(new T.Vector3())}
SC.geo=new T.BufferGeometry();SC.pos=new Float32Array(SC.n*2*3);SC.geo.setAttribute('position',new T.BufferAttribute(SC.pos,3));
(function(){const ix=[];for(let i=0;i<SC.n-1;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}SC.geo.setIndex(ix)})();
SC.mesh=new T.Mesh(SC.geo,M.scarf);SC.mesh.castShadow=true;SC.mesh.frustumCulled=false;scene.add(SC.mesh);
// 刀光拖尾
const TR={n:22};TR.pos=new Float32Array((TR.n+1)*2*3);TR.col=new Float32Array((TR.n+1)*2*3);TR.geo=new T.BufferGeometry();
TR.geo.setAttribute('position',new T.BufferAttribute(TR.pos,3));TR.geo.setAttribute('color',new T.BufferAttribute(TR.col,3));
(function(){const ix=[];for(let i=0;i<TR.n;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}TR.geo.setIndex(ix)})();
TR.mesh=new T.Mesh(TR.geo,new T.MeshBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false}));TR.mesh.frustumCulled=false;TR.mesh.visible=false;scene.add(TR.mesh);
let trailColor=new T.Color(1,.92,.75);
// ---------------- 主角二：旅人（照 05 清新獨立像素設計稿） ----------------
const dbl=c=>new T.MeshToonMaterial({color:c,gradientMap:grad,side:T.DoubleSide});
Object.assign(M,{hair:toon(0x1c1a22),skin:toon(0xf0c9a0),cape:dbl(0xe8d5a3),tunic:toon(0x3b4a6b),pants:toon(0x5a6478),leather:toon(0x7a4a2a),scarfR:dbl(0xa8413a),gold:toon(0xd8b040)});
function buildAdv(){
 const root=new T.Group(),body=new T.Group();root.add(body);
 const hips=new T.Group();hips.position.y=.62;body.add(hips);
 const leg=z=>{const p=new T.Group();p.position.set(0,0,z);p.rotation.z=-Math.PI/2;const th=mesh(limbGeo(.4,.13,.11),M.pants),bt=mesh(limbGeo(.26,.14,.15),M.leather);bt.position.x=.36;
  const cuff=mesh(new T.CylinderGeometry(.165,.165,.07,8),M.leather);cuff.rotation.z=Math.PI/2;cuff.position.x=.37;const f=mesh(new T.BoxGeometry(.13,.32,.22),M.leather);f.position.set(.58,.08,0);p.add(th,bt,cuff,f);hips.add(p);return p};
 const legL=leg(.14),legR=leg(-.14);
 const torso=new T.Group();hips.add(torso);
 const tg=new T.CylinderGeometry(.21,.3,.5,10);tg.translate(0,.25,0);torso.add(mesh(tg,M.tunic));
 const sk=new T.CylinderGeometry(.3,.38,.2,10);sk.translate(0,-.06,0);torso.add(mesh(sk,M.tunic));
 const belt=mesh(new T.CylinderGeometry(.315,.315,.08,10),M.leather);belt.position.y=.08;torso.add(belt);
 const bk=mesh(new T.BoxGeometry(.04,.09,.1),M.gold,false);bk.position.set(.31,.08,0);torso.add(bk);
 const strap=mesh(new T.TorusGeometry(.3,.03,6,18),M.leather);strap.rotation.x=Math.PI/2-.95;strap.position.y=.26;strap.scale.set(1,1.15,1);torso.add(strap);
 const bag=mesh(new T.BoxGeometry(.26,.24,.13),M.leather);bag.position.set(.02,.0,.37);bag.rotation.x=-.15;torso.add(bag);
 const flap=mesh(new T.BoxGeometry(.28,.12,.15),M.leather);flap.position.set(.02,.09,.375);torso.add(flap);
 const mt=new T.CylinderGeometry(.22,.4,.26,12,1,true,Math.PI*.15+Math.PI/2,Math.PI*1.7);const mantle=mesh(mt,M.cape,false);mantle.position.y=.4;torso.add(mantle);
 const nk=mesh(new T.CylinderGeometry(.2,.27,.16,10),M.scarfR);nk.position.y=.53;torso.add(nk);
 const knot=mesh(new T.ConeGeometry(.12,.24,4),M.scarfR);knot.position.set(.2,.42,0);knot.rotation.z=Math.PI+.4;torso.add(knot);
 const head=new T.Group();head.position.y=.84;torso.add(head);
 head.add(mesh(new T.SphereGeometry(.27,14,12),M.skin));
 const hg=new T.SphereGeometry(.3,14,12,0,TAU,0,Math.PI*.6);const hair=mesh(hg,M.hair);hair.rotation.z=.35;hair.position.set(-.02,.02,0);head.add(hair);
 const tr=rng(41);for(let i=0;i<14;i++){const a=i/14*TAU,up=.25+tr()*.9,c=mesh(new T.ConeGeometry(.09,.2+tr()*.12,5),M.hair);
  const dx=Math.cos(a)*Math.sin(up),dz=Math.sin(a)*Math.sin(up),dy=Math.cos(up);if(dx>.6&&dy<.6)continue;c.position.set(dx*.29-.03,dy*.29+.03,dz*.29);c.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(dx,dy+.25,dz).normalize());head.add(c)}
 for(const z of[.1,-.1]){const e=new T.Mesh(new T.BoxGeometry(.03,.09,.06),new T.MeshBasicMaterial({color:0x1c1a22}));e.position.set(.262,-.01,z);head.add(e)}
 const arm=()=>{const g=new T.Group();g.add(mesh(limbGeo(.4,.085,.075),M.tunic));const gl=mesh(new T.SphereGeometry(.09,8,6),M.leather);gl.position.x=.43;g.add(gl);return g};
 const armL=arm();armL.position.set(0,.42,.3);armL.rotation.z=-1.3;torso.add(armL);
 const wp=arm();wp.position.set(0,.42,-.28);wp.rotation.order='YZX';torso.add(wp);
 const hl=mesh(limbGeo(.2,.03,.03,6),M.leather);hl.position.x=.36;wp.add(hl);const gd=mesh(new T.BoxGeometry(.05,.06,.24),M.gold);gd.position.x=.57;wp.add(gd);
 const bs=new T.Shape();bs.moveTo(0,-.045);bs.lineTo(.72,-.04);bs.lineTo(.86,0);bs.lineTo(.72,.04);bs.lineTo(0,.045);bs.closePath();
 const bg=new T.ExtrudeGeometry(bs,{depth:.025,bevelEnabled:false});bg.translate(0,0,-.0125);const blade=mesh(bg,M.blade,false);blade.position.x=.6;wp.add(blade);
 return{root,body,hips,torso,head,legL,legR,armL,wp,hipY:.62,scarfA:new T.Vector3(-.22,.56,0),capeA:new T.Vector3(-.2,.5,0),scarfN:6,scarfMat:M.scarfR,trail:{y:1.04,z:-.28,b:.55,t:1.5}};
}
const HEROES={chi:H,adv:buildAdv()};scene.add(HEROES.adv.root);
// 旅人改造型：照 HAO 2026-11-10 給的設計稿（綠色連帽斗篷、深灰上衣、交叉皮帶、橄欖綠長褲、背包）
// 比例從約 3 頭身拉成約 4.7 頭身：腿加長、軀幹略拉長、頭縮小
{const A=HEROES.adv;A.hips.position.y=.82;A.legL.scale.x=A.legR.scale.x=1.32;A.torso.scale.y=1.1;A.head.scale.set(.72,.72/1.1,.72);A.trail.y=1.28;A.root.scale.setScalar(1.1);
 M.cape.color.setHex(0x4f7d3c);M.scarfR.color.setHex(0x3d6a30);M.tunic.color.setHex(0x3b3e46);M.pants.color.setHex(0x4b4a2c);M.leather.color.setHex(0x7a4a2a);
 const s2=mesh(new T.TorusGeometry(.3,.03,6,18),M.leather);s2.rotation.x=Math.PI/2+.95;s2.position.y=.26;s2.scale.set(1,1.15,1);A.torso.add(s2);
 const rg=mesh(new T.TorusGeometry(.05,.02,6,10),M.gold,false);rg.rotation.y=Math.PI/2;rg.position.set(.27,.27,0);A.torso.add(rg);
 const hd=mesh(new T.SphereGeometry(.24,10,8),M.cape);hd.scale.set(.75,.6,1.05);hd.position.set(-.2,.6,0);A.torso.add(hd);
 const pk=mesh(new T.BoxGeometry(.22,.36,.3),M.leather);pk.position.set(-.3,.3,.2);pk.rotation.y=.35;A.torso.add(pk);
 const pf=mesh(new T.BoxGeometry(.24,.12,.32),M.leather);pf.position.set(-.3,.47,.2);pf.rotation.y=.35;A.torso.add(pf)}
// 俠客版赤綾：比例與骨架不變，換外型語彙。斗笠、開衩長袍下擺、寬袖、腰帶與垂穗、直劍與劍穗、背後劍鞘
M.straw=toon(0xc9a86a);M.strawDark=toon(0x7a5f38);
{const X=buildHero();scene.add(X.root);HEROES.xia=X;
 Object.assign(X,{scarfA:new T.Vector3(-.16,.9,0),scarfN:10,scarfMat:M.scarf,trail:{y:1.42,z:-.2,b:.75,t:2.0}});
 // 斗笠（取代角）
 X.head.children.filter(c=>c.geometry&&c.geometry.type=='ConeGeometry').forEach(c=>X.head.remove(c));
 const hat=new T.Group();hat.position.set(-.02,.17,0);hat.rotation.z=-.14;X.head.add(hat);
 const hg=new T.ConeGeometry(.46,.2,18,1,true);hg.translate(0,.1,0);const hm=mesh(hg,M.straw);hm.material=M.straw;hat.add(hm);
 const under=new T.Mesh(new T.CircleGeometry(.455,18),M.strawDark);under.rotation.x=Math.PI/2;under.userData.mat=M.strawDark;hat.add(under);
 const knob=mesh(new T.CylinderGeometry(.03,.05,.06,6),M.strawDark,false);knob.position.y=.21;hat.add(knob);
 // 長袍下擺：前方開衩的喇叭筒
 const rg=new T.CylinderGeometry(.36,.6,.62,12,1,true,Math.PI/2+.5,TAU-1.0);rg.translate(0,-.42,0);X.torso.add(mesh(rg,M.cloth));
 // 寬袖
 for(const a of[X.armL,X.wp]){const s=mesh(limbGeo(.3,.08,.17,8),M.cloth);s.position.x=.2;a.add(s);const cuff=mesh(limbGeo(.05,.175,.175,8),M.clothDark,false);cuff.position.x=.5;a.add(cuff)}
 // 腰帶與垂穗
 const sash=mesh(new T.CylinderGeometry(.385,.41,.11,12),M.scarf);sash.position.y=.14;X.torso.add(sash);
 for(const dz of[.05,-.03]){const t=mesh(new T.BoxGeometry(.03,.42,.09),M.scarf,false);t.position.set(.37+dz*.3,-.1,.2+dz);t.rotation.x=.12;X.torso.add(t)}
 // 直劍：拆掉彎刀刀身，換窄長劍身與劍穗
 X.wp.children.filter(c=>c.geometry&&c.geometry.type=='ExtrudeGeometry').forEach(c=>X.wp.remove(c));
 const bs=new T.Shape();bs.moveTo(0,-.04);bs.lineTo(1.15,-.03);bs.lineTo(1.32,0);bs.lineTo(1.15,.03);bs.lineTo(0,.04);bs.closePath();
 const bg=new T.ExtrudeGeometry(bs,{depth:.02,bevelEnabled:false});bg.translate(0,0,-.01);const blade=mesh(bg,M.blade,false);blade.position.x=.66;X.wp.add(blade);
 const tas=mesh(new T.ConeGeometry(.05,.22,5),M.scarf,false);tas.position.set(.36,-.12,0);X.wp.add(tas);
 // 背後斜揹劍鞘
 const sc=mesh(new T.BoxGeometry(1.0,.08,.05),M.clothDark);sc.position.set(-.27,.42,0);sc.rotation.z=1.05;sc.rotation.y=.25;X.torso.add(sc);
 const cap=mesh(new T.BoxGeometry(.1,.1,.07),M.hilt,false);cap.position.set(-.27+Math.cos(1.05)*.5,.42+Math.sin(1.05)*.5,0);cap.rotation.z=1.05;X.torso.add(cap);
 X.root.visible=false}
const HERO_NAMES={ronin:'浪人',xian:'劍仙',nin:'刺客',biao:'鏢師',xia:'赤綾・斗笠版',chi:'赤綾・原版',adv:'旅人'};
function nextHero(){const ks=Object.keys(HERO_NAMES);setHero(ks[(ks.indexOf(heroKey)+1)%ks.length])}
// 浪人版：照 HAO 2026-11-10 給的浪人參考圖。骨架同赤綾。背後斗笠、髮髻、破爛藍袍、紅腰布（物理飄帶）、綁手綁腿、單手刀
Object.assign(M,{rRobe:toon(0x4f5f8c),rDark:toon(0x2c3145),band:toon(0xcdbfa2),rHair:toon(0x17151a),rSkin:toon(0xd9a47c)});
{const R=buildHero();scene.add(R.root);HEROES.ronin=R;const setM=(o,m)=>{o.material=m;o.userData.mat=m};
 Object.assign(R,{scarfA:new T.Vector3(.3,.1,.2),scarfN:8,scarfMat:M.scarf,trail:{y:1.42,z:-.2,b:.75,t:1.95}});
 // 頭：頭巾變頭髮、面具變臉、拿掉角，加髮髻和亂髮
 const hk=R.head.children;setM(hk[0],M.rHair);setM(hk[1],M.rSkin);R.head.remove(hk[2]);
 R.head.children.filter(c=>c.material==M.eye).forEach(e=>{e.material=new T.MeshBasicMaterial({color:0x17151a})});
 const knot=mesh(new T.SphereGeometry(.085,8,6),M.rHair);knot.position.set(-.08,.26,0);R.head.add(knot);
 const hr=rng(7);for(let i=0;i<9;i++){const c=mesh(new T.ConeGeometry(.045,.2+hr()*.1,4),M.rHair,false);const a=hr()*TAU;c.position.set(-.1+Math.cos(a)*.08,.3,Math.sin(a)*.1);c.rotation.set(Math.sin(a)*.9,0,.5+Math.cos(a)*.7);R.head.add(c)}
 // 身體：藍袍、白內襯領口
 const tk=R.torso.children.filter(c=>c.isMesh);tk.forEach(c=>setM(c,M.rRobe));
 const inner=mesh(new T.BoxGeometry(.06,.3,.15),M.band,false);inner.position.set(.2,.62,0);inner.rotation.z=-.2;R.torso.add(inner);
 // 破爛下擺：前開衩喇叭筒，底緣鋸齒
 const rg=new T.CylinderGeometry(.37,.64,.72,16,1,true,Math.PI/2+.45,TAU-.9);rg.translate(0,-.46,0);
 {const p=rg.attributes.position,jr=rng(19);for(let i=0;i<p.count;i++)if(p.getY(i)<-.7){p.setY(i,p.getY(i)+(i%2?.2:-.06)+jr()*.08)}rg.computeVertexNormals()}
 R.torso.add(mesh(rg,M.rRobe));
 // 半截破袖＋綁手
 for(const a of[R.armL,R.wp]){setM(a.children[0],M.band);const s=mesh(limbGeo(.3,.1,.2,8),M.rRobe);a.add(s)}
 // 綁腿
 for(const l of[R.legL,R.legR]){const w=mesh(limbGeo(.3,.1,.09,8),M.band);w.position.x=.44;l.add(w)}
 // 腰帶與紅布結（飄帶從這裡出去）
 const sash=mesh(new T.CylinderGeometry(.39,.42,.13,12),M.rDark);sash.position.y=.14;R.torso.add(sash);
 const kn=mesh(new T.BoxGeometry(.1,.14,.14),M.scarf,false);kn.position.set(.32,.12,.2);R.torso.add(kn);
 // 腰間刀鞘
 const sb=mesh(new T.BoxGeometry(.9,.075,.055),M.rDark);sb.position.set(-.22,.13,-.33);sb.rotation.z=.22;R.torso.add(sb);
 // 揹在背後的斗笠
 const hat=new T.Group();hat.position.set(-.3,.66,.04);hat.rotation.z=1.2;R.torso.add(hat);
 const hg=new T.ConeGeometry(.44,.16,18,1,true);hg.translate(0,.08,0);hat.add(mesh(hg,M.straw));
 const un=new T.Mesh(new T.CircleGeometry(.435,18),M.strawDark);un.rotation.x=Math.PI/2;un.userData.mat=M.strawDark;un.castShadow=true;hat.add(un);
 R.root.visible=false}
// ---- 共用小工具：把赤綾骨架改成人臉、換材質 ----
const setM=(o,m)=>{o.material=m;o.userData.mat=m};
function humanHead(R,hair,skin){const hk=R.head.children;setM(hk[0],hair);setM(hk[1],skin);R.head.remove(hk[2]);
 R.head.children.filter(c=>c.material==M.eye).forEach(e=>{e.material=new T.MeshBasicMaterial({color:0x17151a})})}
function swapBlade(R,pts,mat,x=.66){R.wp.children.filter(c=>c.geometry&&c.geometry.type=='ExtrudeGeometry').forEach(c=>R.wp.remove(c));
 const bs=new T.Shape();bs.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)bs.lineTo(pts[i][0],pts[i][1]);bs.closePath();
 const bg=new T.ExtrudeGeometry(bs,{depth:.02,bevelEnabled:false});bg.translate(0,0,-.01);const b=mesh(bg,mat,false);b.position.x=x;R.wp.add(b);return b}
const dblT=c=>new T.MeshToonMaterial({color:c,gradientMap:grad,side:T.DoubleSide});

// ---- 劍仙：白長髮（物理飄帶）、青白長袍、後擺披風（物理布料）、大袖、發光直劍 ----
Object.assign(M,{xWhite:toon(0xf1f3ee),xMint:toon(0x9fd4bd),xMintD:dblT(0xa9dcc6),xHair:dblT(0xe9edf2),xHairS:toon(0xe9edf2),xSkin:toon(0xf2d8c4),xJade:toon(0x5fb596),xGlow:new T.MeshBasicMaterial({color:0xb8f6ff})});
{const R=buildHero();scene.add(R.root);HEROES.xian=R;
 Object.assign(R,{scarfA:new T.Vector3(-.2,1.0,0),scarfN:10,scarfMat:M.xHair,capeA:new T.Vector3(-.2,.74,0),capeMat:M.xMintD,trail:{y:1.42,z:-.2,b:.7,t:2.05}});
 humanHead(R,M.xHairS,M.xSkin);
 const bun=mesh(new T.SphereGeometry(.09,8,6),M.xHairS);bun.position.set(-.04,.25,0);R.head.add(bun);
 const pin=mesh(new T.BoxGeometry(.03,.03,.34),M.xJade,false);pin.position.set(-.04,.27,0);R.head.add(pin);
 R.torso.children.filter(c=>c.isMesh).forEach(c=>setM(c,M.xWhite));
 const hem=new T.CylinderGeometry(.4,.66,.78,16,1,true,Math.PI/2+.3,TAU-.6);hem.translate(0,-.5,0);R.torso.add(mesh(hem,M.xWhite));
 const outer=new T.CylinderGeometry(.24,.5,.9,12,1,true,Math.PI/2+1.0,TAU-2.0);outer.translate(0,.3,0);R.torso.add(mesh(outer,M.xMint));
 for(const a of[R.armL,R.wp]){setM(a.children[0],M.xWhite);const s=mesh(limbGeo(.46,.09,.26,10),M.xMint);s.position.x=.08;a.add(s)}
 for(const l of[R.legL,R.legR])l.children.forEach(c=>setM(c,M.xWhite));
 const sash=mesh(new T.CylinderGeometry(.39,.42,.12,12),M.xJade);sash.position.y=.14;R.torso.add(sash);
 for(const z of[.12,-.1]){const t=mesh(new T.BoxGeometry(.03,.5,.06),M.xJade,false);t.position.set(.4,-.14,z);R.torso.add(t)}
 R.wp.children.filter(c=>c.material==M.hilt).forEach(c=>setM(c,M.xJade));
 swapBlade(R,[[0,-.035],[1.2,-.025],[1.36,0],[1.2,.025],[0,.035]],M.xGlow);
 const tas=mesh(new T.ConeGeometry(.045,.24,5),M.xJade,false);tas.position.set(.36,-.13,0);R.wp.add(tas);
 R.root.visible=false}

// ---- 刺客：黑紅緊身、兜帽蒙面、暗紅纏帶、雙匕首，攻擊距離較短 ----
Object.assign(M,{nBlack:toon(0x25232b),nDark:toon(0x16151b),nRed:dblT(0x8e2233),nRedS:toon(0x8e2233),nSkin:toon(0xd8a482)});
{const R=buildHero();scene.add(R.root);HEROES.nin=R;
 Object.assign(R,{scarfA:new T.Vector3(-.15,.9,0),scarfN:7,scarfMat:M.nRed,reach:.82,trail:{y:1.42,z:-.2,b:.7,t:1.4}});
 const hk=R.head.children;setM(hk[0],M.nBlack);setM(hk[1],M.nDark);R.head.remove(hk[2]);hk[0].scale.set(1.12,1.1,1.12);
 const eyes=mesh(new T.BoxGeometry(.04,.07,.2),M.nSkin,false);eyes.position.set(.19,.03,0);R.head.add(eyes);
 R.head.children.filter(c=>c.material==M.eye).forEach(e=>{e.material=new T.MeshBasicMaterial({color:0x17151a})});
 const peak=mesh(new T.ConeGeometry(.12,.26,5),M.nBlack);peak.position.set(-.16,.14,0);peak.rotation.z=1.3;R.head.add(peak);
 const tk=R.torso.children.filter(c=>c.isMesh);tk.forEach(c=>setM(c,M.nBlack));tk[0].scale.set(.74,1,.74);
 for(const z of[.16,-.16]){const t=mesh(new T.ConeGeometry(.12,.5,4),M.nDark,false);t.position.set(-.2,-.2,z);t.rotation.z=Math.PI-.25;R.torso.add(t)}
 const sash=mesh(new T.CylinderGeometry(.3,.32,.14,10),M.nRedS);sash.position.y=.16;R.torso.add(sash);
 const band=(par,x,r)=>{const b=mesh(new T.CylinderGeometry(r,r,.07,8),M.nRedS,false);b.rotation.z=Math.PI/2;b.position.x=x;par.add(b)};
 for(const a of[R.armL,R.wp]){setM(a.children[0],M.nBlack);band(a,.22,.078);band(a,.34,.072)}
 for(const l of[R.legL,R.legR]){l.children.forEach(c=>setM(c,M.nBlack));band(l,.2,.108);band(l,.46,.096);band(l,.6,.09)}
 const dg=[[0,-.045],[.34,-.06],[.52,0],[.34,.06],[0,.045]];
 swapBlade(R,dg,M.blade,.6);R.wp.children.filter(c=>c.material==M.hilt).forEach(c=>{setM(c,M.nDark)});
 {const bs=new T.Shape();bs.moveTo(dg[0][0],dg[0][1]);for(let i=1;i<dg.length;i++)bs.lineTo(dg[i][0],dg[i][1]);bs.closePath();const g=new T.ExtrudeGeometry(bs,{depth:.02,bevelEnabled:false});g.translate(0,0,-.01);const b=mesh(g,M.blade,false);b.position.x=.5;R.armL.add(b)}
 R.root.visible=false}

// ---- 鏢師：壯碩棉襖、頭帶（物理飄帶）、背旗、長柄刀，攻擊距離較長 ----
Object.assign(M,{bCoat:toon(0xb07c36),bVest:toon(0x5d4228),bPants:toon(0x2e2c30),bSkin:toon(0xc99668),bHair:toon(0x1a171a),bBand:dblT(0x7a4a2a),bFlag:dblT(0xc9a04a),bWood:toon(0x4a3524)});
{const R=buildHero();scene.add(R.root);HEROES.biao=R;
 Object.assign(R,{scarfA:new T.Vector3(-.2,1.02,0),scarfN:5,scarfMat:M.bBand,reach:1.22,trail:{y:1.42,z:-.2,b:1.5,t:2.55}});
 humanHead(R,M.bHair,M.bSkin);
 const bun=mesh(new T.SphereGeometry(.08,8,6),M.bHair);bun.position.set(-.06,.24,0);R.head.add(bun);
 const hb=mesh(new T.CylinderGeometry(.215,.215,.07,12),M.bVest,false);hb.position.y=.07;R.head.add(hb);
 const beard=mesh(new T.BoxGeometry(.08,.1,.2),M.bHair,false);beard.position.set(.14,-.13,0);R.head.add(beard);
 const tk=R.torso.children.filter(c=>c.isMesh);setM(tk[0],M.bCoat);setM(tk[1],M.bVest);tk[0].scale.set(1.12,.8,1.22);tk[0].position.y=.1;tk[1].scale.set(1.25,.95,1.6);
 const skirt=new T.CylinderGeometry(.47,.54,.3,12,1,true);skirt.translate(0,-.12,0);R.torso.add(mesh(skirt,M.bCoat));
 const belt=mesh(new T.CylinderGeometry(.5,.5,.1,12),M.bVest);belt.position.y=.1;belt.scale.z=1.2;R.torso.add(belt);
 const pouch=mesh(new T.BoxGeometry(.2,.2,.14),M.bVest);pouch.position.set(.2,.0,.52);R.torso.add(pouch);
 for(const a of[R.armL,R.wp]){setM(a.children[0],M.bCoat);a.children[0].scale.set(1,1.5,1.5);const br=mesh(limbGeo(.2,.1,.09,8),M.bVest);br.position.x=.3;a.add(br)}
 R.armL.position.z=.36;R.wp.position.z=-.3;
 for(const l of[R.legL,R.legR]){l.children.forEach(c=>setM(c,M.bPants));const bag=mesh(limbGeo(.46,.15,.16,8),M.bPants);l.add(bag);const bt=mesh(limbGeo(.3,.11,.1,8),M.bVest);bt.position.x=.46;l.add(bt)}
 // 背旗
 const pole=mesh(limbGeo(1.25,.022,.022,5),M.bWood,false);pole.position.set(-.28,.3,-.12);pole.rotation.z=1.75;R.torso.add(pole);
 const fs=new T.Shape();fs.moveTo(0,0);fs.lineTo(.62,-.1);fs.lineTo(.4,-.26);fs.lineTo(.6,-.46);fs.lineTo(0,-.42);fs.closePath();
 const flag=new T.Mesh(new T.ShapeGeometry(fs),M.bFlag);flag.castShadow=true;flag.userData.mat=M.bFlag;flag.position.set(-.5,1.5,-.12);flag.rotation.y=Math.PI+.25;R.torso.add(flag);
 // 長柄刀：拆掉原刀柄護手，換長桿與寬刃
 R.wp.children.filter(c=>c.material==M.hilt).forEach(c=>R.wp.remove(c));
 const shaft=mesh(limbGeo(1.75,.028,.028,6),M.bWood);shaft.position.x=-.25;R.wp.add(shaft);
 swapBlade(R,[[0,-.03],[.18,-.2],[.62,-.24],[.74,-.02],[.5,.05],[0,.04]],M.blade,1.42);
 R.root.visible=false}

const DEF_KIT=['定位：均衡（和浪人同一套打法）。','技能「看破」：擺出架勢半秒，被衝撞會自動反擊。'];
M.bCoat.color.setHex(0x9c7238);


Object.assign(HEROES.chi,{scarfA:new T.Vector3(-.16,.9,0),scarfN:10,scarfMat:M.scarf,trail:{y:1.42,z:-.2,b:.75,t:1.95}});
let heroKey='chi';
// 披風：寬版 Verlet 布條，寬度方向沿角色側向
const CP={n:8,p:[],q:[]};for(let i=0;i<CP.n;i++){CP.p.push(new T.Vector3());CP.q.push(new T.Vector3())}
CP.cols=5;CP.geo=new T.BufferGeometry();CP.pos=new Float32Array(CP.n*CP.cols*3);CP.geo.setAttribute('position',new T.BufferAttribute(CP.pos,3));
(function(){const ix=[],c=CP.cols;for(let i=0;i<CP.n-1;i++)for(let k=0;k<c-1;k++){const a=i*c+k;ix.push(a,a+1,a+c,a+1,a+c+1,a+c)}CP.geo.setIndex(ix)})();
CP.mesh=new T.Mesh(CP.geo,M.cape);CP.mesh.castShadow=true;CP.mesh.frustumCulled=false;CP.mesh.visible=false;scene.add(CP.mesh);
function setHero(k){heroKey=k;H=HEROES[k];for(const n in HEROES)HEROES[n].root.visible=n==k;SC.mesh.material=H.scarfMat;SC.init=false;CP.init=false;CP.mesh.visible=!!H.capeA;CP.mesh.material=H.capeMat||M.cape;SC.mesh.visible=k!='adv';
 const b=document.getElementById('heroBtn');if(b){b.textContent='角色：'+HERO_NAMES[k];}if(typeof heroChanged=='function')heroChanged();}
function capeSim(dt){
 const fx=Math.cos(P.aim),fz=Math.sin(P.aim),sx=-fz,sz=fx;v3.copy(H.capeA);H.torso.localToWorld(v3);
 if(!CP.init){CP.init=true;for(let i=0;i<CP.n;i++){CP.p[i].set(v3.x-fx*i*.03,v3.y-i*.13,v3.z-fz*i*.03);CP.q[i].copy(CP.p[i])}}
 if(hitstop<=0){for(let i=1;i<CP.n;i++){const p=CP.p[i],q=CP.q[i];v3b.copy(p).sub(q).multiplyScalar(.9);q.copy(p);p.add(v3b);p.y-=22*dt*dt;p.x-=fx*dt*.5;p.z-=fz*dt*.5}
  CP.p[0].copy(v3);for(let it=0;it<4;it++)for(let i=1;i<CP.n;i++){const a=CP.p[i-1],b=CP.p[i];v3b.copy(b).sub(a);const d=v3b.length()||1e-4;b.copy(a).addScaledVector(v3b,.14/d);
   const lx=(b.x-P.x)*fx+(b.z-P.z)*fz,lim=-.22-i*.065;if(lx>lim){b.x-=(lx-lim)*fx;b.z-=(lx-lim)*fz}if(b.y<.1)b.y=.1}}
 for(let i=0;i<CP.n;i++){const p=CP.p[i],w=lerp(.3,.55,Math.min(1,i/4));
  for(let k=0;k<CP.cols;k++){const ph=(k/(CP.cols-1)-.5)*2.5,a=Math.sin(ph)*w,f=(1-Math.cos(ph))*w*.75,o=(i*CP.cols+k)*3;CP.pos[o]=p.x+sx*a+fx*f;CP.pos[o+1]=p.y+(1-Math.cos(ph))*.04;CP.pos[o+2]=p.z+sz*a+fz*f}}
 CP.geo.attributes.position.needsUpdate=true;CP.geo.computeVertexNormals();
}


// ---------------- 敵人：石魈 ----------------
function buildEnemy(){
 const root=new T.Group(),body=new T.Group();root.add(body);
 const b=mesh(new T.SphereGeometry(.62,12,10),M.eBody);b.position.y=.62;b.scale.set(1.1,.82,.95);body.add(b);
 for(let i=0;i<6;i++){const s=mesh(new T.ConeGeometry(.16,.5,5),M.eShell);const x=-.42+(i>>1)*.36,z=(i%2?.2:-.2);s.position.set(x,1.12-Math.abs(x)*.25,z);s.rotation.z=.25+x*.5;s.rotation.x=z*1.2;body.add(s)}
 const h=mesh(new T.ConeGeometry(.09,.5,6),M.eHorn);h.position.set(.62,.95,0);h.rotation.z=-.7;body.add(h);
 for(const z of[.2,-.2]){const e=new T.Mesh(new T.SphereGeometry(.065,8,6),M.eEye);e.position.set(.62,.7,z);body.add(e)}
 const jaw=mesh(new T.BoxGeometry(.3,.1,.5),M.eShell);jaw.position.set(.5,.42,0);body.add(jaw);
 const legs=[];for(const [x,z] of[[.3,.3],[.3,-.3],[-.3,.3],[-.3,-.3]]){const l=mesh(new T.CylinderGeometry(.11,.09,.34,6),M.eBody);l.position.set(x,.17,z);root.add(l);legs.push(l)}
 return{root,body,legs};
}
function mkEnemy(x,z,seed){const m=buildEnemy();scene.add(m.root);return Object.assign(m,{x,z,vx:0,vz:0,y:0,vy:0,face:Math.PI,hp:3,flash:0,squash:0,dead:0,respawn:0,tiltX:0,tiltZ:0,tvx:0,tvz:0,time:seed,walk:0,seed})}
const enemies=[mkEnemy(4.5,-1.5,1),mkEnemy(6,2.5,2),mkEnemy(-4.5,3,3),mkEnemy(-6.5,-3,4),mkEnemy(1,-5.5,5)];
function setFlash(e,on){e.root.traverse(o=>{if(o.isMesh&&!o.userData.outline&&o.userData.mat)o.material=on?M.flash:o.userData.mat})}

// ---------------- 特效池 ----------------
const sparkGeo=new T.BoxGeometry(.07,.07,.34),sparks=[];
for(let i=0;i<90;i++){const m=new T.Mesh(sparkGeo,new T.MeshBasicMaterial({color:0xffe0a0,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false}));m.visible=false;scene.add(m);sparks.push({m,life:0,t:0,v:new T.Vector3()})}
const rings=[];for(let i=0;i<5;i++){const m=new T.Mesh(new T.RingGeometry(.82,1,40),new T.MeshBasicMaterial({color:0xffd9a0,blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false}));m.rotation.x=-Math.PI/2;m.visible=false;scene.add(m);rings.push({m,t:0,life:0,size:1})}
const dustGeo=new T.SphereGeometry(.16,6,5),dusts=[];for(let i=0;i<40;i++){const m=new T.Mesh(dustGeo,new T.MeshBasicMaterial({color:0xb9b2a6,transparent:true,opacity:.5,depthWrite:false}));m.visible=false;scene.add(m);dusts.push({m,t:0,life:0,v:new T.Vector3()})}
let sI=0,rI=0,dI=0,sparkTint=[0xffe0a0,0xffffff,0xff9a4a];
function spark(x,y,z,vx,vy,vz,life){const s=sparks[sI++%sparks.length];s.m.position.set(x,y,z);s.v.set(vx,vy,vz);s.t=0;s.life=life;s.m.material.color.setHex(sparkTint[(paintRandom()*3)|0]);s.m.visible=true}
function ring(x,z,size,y=.06){const r=rings[rI++%rings.length];r.m.position.set(x,y,z);r.t=0;r.life=.35;r.size=size;r.m.visible=true}
function dust(x,z,vx,vz){const d=dusts[dI++%dusts.length];d.m.position.set(x,.15,z);d.v.set(vx,.6,vz);d.t=0;d.life=.55;d.m.visible=true}

// ---------- 音效（Web Audio 即時合成，無外部檔案） ----------
let AC=null,master=null,noiseBuf=null,soundOn=true;
function ensureAudio(){
 if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)();
  const comp=AC.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=6;
  master=AC.createGain();master.gain.value=0.7;master.connect(comp);comp.connect(AC.destination);
  noiseBuf=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 }catch(e){AC=null}}
 if(AC&&AC.state==='suspended')AC.resume();
}
function env(g,t,peak,attack,dur){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+attack);g.gain.exponentialRampToValueAtTime(0.0001,t+dur)}
function noise({dur,type='bandpass',f0,f1,q=1,gain=.4,attack=.004,delay=0}){
 const t=AC.currentTime+delay,src=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();
 src.buffer=noiseBuf;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur);
 env(g,t,gain,attack,dur);src.connect(f);f.connect(g);g.connect(master);src.start(t,Math.random()*0.5);src.stop(t+dur+0.05)}
function tone({type='sine',f0,f1,dur,gain=.4,attack=.003,delay=0}){
 const t=AC.currentTime+delay,o=AC.createOscillator(),g=AC.createGain();o.type=type;
 o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);
 env(g,t,gain,attack,dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+0.05)}
const SFX={
 swing(kind){ // 揮拳／斬擊破風聲：帶通噪音往上掃
  if(kind==='light')noise({dur:.12,f0:900,f1:3400,q:1.4,gain:.22,attack:.02});
  else if(kind==='finisher')noise({dur:.17,f0:600,f1:2600,q:1.2,gain:.3,attack:.03});
  else{noise({dur:.24,f0:350,f1:2200,q:1,gain:.38,attack:.04});tone({type:'triangle',f0:180,f1:90,dur:.2,gain:.08})}},
 miss(){noise({dur:.2,f0:1400,f1:500,q:.7,gain:.07,attack:.05})}, // 揮空：輕柔尾音
 hit(){ // 一般命中：短促悶擊
  tone({f0:190,f1:60,dur:.11,gain:.7});tone({type:'triangle',f0:110,f1:45,dur:.09,gain:.3});
  noise({dur:.05,type:'lowpass',f0:3200,f1:700,gain:.35})},
 heavy(lv=0){ // 重擊：更低更長的轟
  tone({f0:130-lv*25,f1:30,dur:.34+lv*.15,gain:.95});tone({type:'triangle',f0:75,f1:26,dur:.42+lv*.15,gain:.5});
  noise({dur:.28+lv*.1,type:'lowpass',f0:1800,f1:110,gain:.6});noise({dur:.04,type:'highpass',f0:4500,f1:2500,gain:.25})},
 armor(){tone({type:'square',f0:300,f1:260,dur:.07,gain:.08});noise({dur:.05,type:'lowpass',f0:2000,f1:600,gain:.25})},
 wall(){ // 撞牆：金屬感火花 + 悶響
  noise({dur:.09,type:'highpass',f0:6000,f1:3000,gain:.3});tone({type:'square',f0:1500,f1:950,dur:.07,gain:.08});
  tone({type:'triangle',f0:2300,f1:2100,dur:.3,gain:.07,delay:.01});tone({f0:95,f1:38,dur:.22,gain:.6})},
 dodge(){noise({dur:.24,f0:1700,f1:420,q:.6,gain:.16,attack:.02})},
 chargeReady(){tone({type:'triangle',f0:880,f1:1320,dur:.1,gain:.12})},
 chargeFull(){tone({type:'triangle',f0:1320,f1:1760,dur:.12,gain:.12});tone({type:'triangle',f0:1980,f1:1980,dur:.1,gain:.06,delay:.05})},
 sheath(){tone({type:'square',f0:1900,f1:1500,dur:.04,gain:.05});tone({type:'triangle',f0:900,f1:600,dur:.07,gain:.07,delay:.03})},
 backstab(){tone({type:'triangle',f0:1500,f1:700,dur:.09,gain:.14});noise({dur:.05,type:'highpass',f0:5000,f1:3000,gain:.2})},
 windup(){noise({dur:.16,f0:300,f1:900,q:1,gain:.1,attack:.06})},
 warn(){tone({type:'square',f0:520,f1:520,dur:.07,gain:.07});tone({type:'square',f0:520,f1:520,dur:.07,gain:.07,delay:.13})},
 lunge(){noise({dur:.2,f0:500,f1:1600,q:1,gain:.3,attack:.02});tone({type:'sawtooth',f0:140,f1:70,dur:.18,gain:.08})},
 hurt(){tone({type:'sawtooth',f0:240,f1:70,dur:.22,gain:.22});tone({f0:150,f1:50,dur:.15,gain:.5});noise({dur:.1,type:'lowpass',f0:2500,f1:400,gain:.3})},
 perfect(){tone({type:'triangle',f0:1100,f1:2400,dur:.22,gain:.13});tone({type:'sine',f0:1650,f1:3300,dur:.25,gain:.06,delay:.04})},
 interrupt(){tone({type:'square',f0:900,f1:300,dur:.15,gain:.07})},
};
function play(name,...a){if(!soundOn)return;ensureAudio();if(!AC)return;try{SFX[name](...a)}catch(e){}}
function toggleSound(){soundOn=!soundOn;if(soundOn){ensureAudio();play('chargeReady')}}


// =====================================================================
// 手感核心：時序、輕重落差、分級頓幀、吸附、韌性、閃避、敵人出招
// 數值來源：melee-lab 的「A 重量派」（前搖 ×1.15），都是起始值
// =====================================================================
const CFG={suMul:1.15,hsMul:1};
const MOVES={
 light:   {su:.085,ac:.06,rc:.17,chain:.3, reach:2.5,arc:1.5,dmg:12,knock:7.5,maxL:.9, poise:12,anim:0,heavy:0},
 light2:  {su:.085,ac:.06,rc:.17,chain:.3, reach:2.5,arc:1.5,dmg:12,knock:7.5,maxL:.9, poise:12,anim:1,heavy:0},
 finisher:{su:.17, ac:.07,rc:.30,chain:.45,reach:2.9,arc:1.5,dmg:24,knock:15, maxL:1.6,poise:28,anim:2,heavy:1},
 charged: {su:.07, ac:.09,rc:.42,chain:.6, reach:3.5,arc:1.9,dmg:32,knock:20, maxL:3.0,poise:45,anim:2,heavy:2},
 // 角色專屬招式
 iai:     {su:.1,  ac:.08,rc:.4, chain:.55,reach:1.5,arc:0,  dmg:34,knock:12, maxL:5.2,poise:50,anim:0,heavy:2,pierce:1},  // 浪人蓄力：居合，穿過一直線
 counter: {su:.03, ac:.07,rc:.28,chain:.3, reach:3.2,arc:1.7,dmg:40,knock:17, maxL:.5, poise:90,anim:1,heavy:2},           // 浪人看破成功後的反擊
 cast:    {su:.07, ac:.05,rc:.2, chain:.25,reach:0,  arc:0,  dmg:0, knock:0,  maxL:0,  poise:0, anim:0,heavy:0,proj:'fly'}, // 劍仙技能：飛劍
 wave:    {su:.09, ac:.08,rc:.36,chain:.5, reach:0,  arc:0,  dmg:0, knock:0,  maxL:0,  poise:0, anim:1,heavy:1,proj:'wave'},// 劍仙蓄力：劍氣
 backstab:{su:.05, ac:.06,rc:.26,chain:.3, reach:2.6,arc:1.7,dmg:34,knock:9,  maxL:.3, poise:45,anim:1,heavy:1},           // 刺客技能：影襲
 flurry:  {su:.06, ac:.34,rc:.3, chain:.62,reach:2.3,arc:1.3,dmg:8, knock:2.5,maxL:1.4,poise:9, anim:0,heavy:0,hits:6,gap:.055}, // 刺客蓄力：亂舞
 dashstab:{su:.045,ac:.07,rc:.2, chain:.26,reach:2.7,arc:1.0,dmg:18,knock:9,  maxL:3.0,poise:22,anim:0,heavy:1},           // 刺客：閃避後立刻攻擊的突刺
 draw:    {su:.045,ac:.07,rc:.22,chain:.3, reach:3.3,arc:2.0,dmg:26,knock:12, maxL:2.4,poise:34,anim:1,heavy:1},           // 浪人：納刀狀態下的第一刀「拔刀」
 tsubame: {su:.08, ac:.32,rc:.3, chain:.62,reach:3.1,arc:4,  dmg:17,knock:8,  maxL:.6, poise:22,anim:0,heavy:1,hits:2,gap:.16,spin:1}, // 浪人技能二：燕返，轉身兩刀掃全周
 chainhit:{su:.02, ac:.05,rc:.1, chain:.15,reach:2.7,arc:1.9,dmg:20,knock:5,  maxL:0,  poise:30,anim:1,heavy:1},           // 刺客奧義的每一擊
 slam:    {su:.34, ac:.08,rc:.5, chain:.78,reach:4.2,arc:4,  dmg:26,knock:15, maxL:0,  poise:70,anim:2,heavy:2,ring:5.2},  // 鏢師技能：震地
};
const PROJ={fly:{dmg:13,knock:4,poise:14,heavy:0},wave:{dmg:30,knock:16,poise:45,heavy:2}};
const DEF_STYLE={speed:6.2,skill:{name:'看破',type:'parry',cd:3.5}};
const ST=()=>H.style||DEF_STYLE;
const P={x:-1,z:.5,vx:0,vz:0,aim:0,time:0,walk:0,moving:0,atk:null,combo:0,comboT:0,recoil:0,dustT:0,freeze:0,hp:100,hurtT:0,iframe:0,regenT:0,
 dodge:null,dodgeCd:0,cd:[0,0],qi:0,lock:0,lockSpd:0,invuln:0,guard:0,guardAge:9,sheathed:false,idleT:0,spinX:0,parry:0,sinceDodge:9,holding:false,holdT:0,chargeCue:0,flashT:0,flashing:false};
let hitstop=0,shake=0,slowmo=0,trauma=0,zoomP=0,buffer=0,bufKind=null,bufAim=null,look=0,attacker=null,kills=0;
const kick=new T.Vector3(),keys={};let touchDir=null;
const WIND=[[2.0,.25],[-2.0,.1],[0,2.5]],STRK=[[-1.9,-.05],[1.9,-.05],[0,-.8]],IDLE=[-.5,-.45];
function weaponAt(k,p){
 if(p<.3){const q=eo(p/.3);return[lerp(IDLE[0],WIND[k][0],q),lerp(IDLE[1],WIND[k][1],q)]}
 if(p<.48){const q=eo((p-.3)/.18);return[lerp(WIND[k][0],STRK[k][0],q),lerp(WIND[k][1],STRK[k][1],q)]}
 const q=(p-.48)/.52,e=eio(q),w=Math.exp(-6*q)*Math.sin(q*16);
 return[lerp(STRK[k][0],IDLE[0],e)+(k==2?0:.35*w*Math.sign(STRK[k][0]-WIND[k][0])),lerp(STRK[k][1],IDLE[1],e)+(k==2?-.2*w:0)]}
// 把「前搖／判定／後搖」的實際時間映射到姿勢曲線 0–1
function atkP(a){return a.t<a.su?.3*a.t/a.su:a.t<a.su+a.ac?.3+.18*(a.t-a.su)/a.ac:.48+.52*Math.min(1,(a.t-a.su-a.ac)/a.rc)}
const angd=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

// 敵人狀態
M.warn=new T.MeshBasicMaterial({color:0xff3a2a});
function setMat(e,mat){e.root.traverse(o=>{if(o.isMesh&&!o.userData.outline&&o.userData.mat)o.material=mat||o.userData.mat})}
function resetEnemy(e,x,z,elite){Object.assign(e,{x,z,vx:0,vz:0,y:0,vy:0,face:Math.PI,elite:!!elite,hp:elite?160:100,maxHp:elite?160:100,poise:elite?80:36,poiseMax:elite?80:36,poiseT:0,broken:0,
 flash:0,squash:0,dead:0,respawn:0,tiltX:0,tiltZ:0,tvx:0,tvz:0,walk:0,freeze:0,fAmp:0,fDx:0,fDz:0,state:'idle',stT:0,la:0,cd:1.5+Math.random()*2.5,stun:0,lungeHit:false,matKey:null,blind:0,slow:0,tauntT:0,mark:0,markT:0});
 e.root.scale.setScalar(elite?1.3:1)}
enemies.forEach((e,i)=>{resetEnemy(e,e.x,e.z,i==2);
 const g=new T.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);g.translate(.5,0,0);e.tele=new T.Mesh(g,new T.MeshBasicMaterial({color:0xff3a2a,transparent:true,opacity:0,depthWrite:false,fog:false}));e.tele.visible=false;scene.add(e.tele);
 const bar=(c,y)=>{const m=new T.Mesh(new T.PlaneGeometry(1,.09),new T.MeshBasicMaterial({color:c,depthTest:false,fog:false,transparent:true}));m.position.y=y;m.renderOrder=10;return m};
 e.bars=new T.Group();e.bHp=bar(0xe0463a,.07);e.bPo=bar(0xe8dcb0,-.05);const bg=bar(0x000000,.01);bg.scale.set(1.06,2.6,1);bg.material.opacity=.55;bg.renderOrder=9;e.bars.add(bg,e.bHp,e.bPo);scene.add(e.bars);
 // 刺客的破綻標記：血條上方三個紅菱形
 e.mk=[0,1,2].map(i=>{const m=bar(0xff3048,.24);m.scale.set(.13,1.5,1);m.position.x=(i-1)*.2;m.rotation.z=Math.PI/4;e.bars.add(m);return m})});
const chargeLight=new T.PointLight(0xffd9a0,0,6,2);scene.add(chargeLight);

// ---------------- 輸入 ----------------
function attackDown(aim){ensureAudio();P.holding=true;P.holdT=0;P.chargeCue=0;buffer=.32;bufKind='combo';bufAim=aim==null?null:aim}
function attackUp(){if(!P.holding)return;P.holding=false;if(P.holdT>=.4){buffer=.32;bufKind='charged';P.tier=P.holdT>=.9?2:1}P.holdT=0;chargeLight.intensity=0}
function dodgeDown(){ensureAudio();buffer=.2;bufKind='dodge'}
function skillDown(i){ensureAudio();buffer=.25;bufKind='skill';bufSlot=i==null?0:i}let bufSlot=0;
function inputDir(){let ix=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),iz=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
 if(touchDir){ix=touchDir.x;iz=touchDir.z}const l=Math.hypot(ix,iz);return l?{x:ix/l,z:iz/l}:null}
addEventListener('keydown',e=>{const tag=(e.target&&e.target.tagName)||'';if(/^Digit[0-9]$/.test(e.code)){setLook((+e.code.slice(5)+9)%10);return}
 if(e.code=='KeyH'){nextHero();return}if(heroKey=='nin'&&e.code=='KeyT'&&!e.repeat){setRisk(RISKS[(RISKS.indexOf(NIN.risk)+1)%RISKS.length]);return}if(heroKey=='nin'&&e.code=='KeyG'&&!e.repeat){TUNE.ghost=TUNE.ghost?0:1;syncTune();return}if(e.code=='KeyM'){toggleSound();return}
 if(['Space','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)&&tag!='BUTTON')e.preventDefault();if(e.code=='Space'&&tag=='BUTTON')return;
 if(e.repeat)return;keys[e.code]=1;if(e.code=='Space'||e.code=='KeyJ')attackDown(null);if(e.code=='ShiftLeft'||e.code=='ShiftRight'||e.code=='KeyK')dodgeDown();if(e.code=='KeyL'||e.code=='KeyE')skillDown(0);if(e.code=='KeyI'||e.code=='KeyQ')skillDown(1);if(e.code=='KeyO'||e.code=='KeyR')skillDown('ult')});
addEventListener('keyup',e=>{keys[e.code]=0;if(e.code=='Space'||e.code=='KeyJ')attackUp()});
addEventListener('blur',()=>{for(const k in keys)keys[k]=0;attackUp()});
const ray=new T.Raycaster(),gp=new T.Plane(new T.Vector3(0,1,0),0),hitP=new T.Vector3();
view.addEventListener('contextmenu',e=>e.preventDefault());
renderer.domElement.addEventListener('pointerdown',ev=>{if(ev.pointerType!='mouse')return;view.focus();if(ev.button==2){dodgeDown();return}
 const r=view.getBoundingClientRect();ray.setFromCamera({x:(ev.clientX-r.left)/r.width*2-1,y:-((ev.clientY-r.top)/r.height*2-1)},cam);
 attackDown(ray.ray.intersectPlane(gp,hitP)?Math.atan2(hitP.z-P.z,hitP.x-P.x):null)});
addEventListener('pointerup',ev=>{if(ev.pointerType=='mouse'&&ev.button==0)attackUp()});

// ---------------- 攻擊、命中 ----------------
function canAttack(){return!P.dodge&&P.parry<=0&&P.lock<=0&&P.guard<=0&&(!P.atk||P.atk.t>=P.atk.chainT)}
// 技能：每個角色兩招加一個奧義。use() 可以回傳數字來覆寫冷卻
function trySkill(slot){const S=ST(),ult=slot=='ult',k=ult?S.ult:S.skills&&S.skills[slot];if(!k)return true;
 if(P.dodge||P.lock>0||(P.atk&&P.atk.t<P.atk.su+P.atk.ac))return false;
 const shadow=heroKey==='nin'&&slot===0;
 const blocked=shadow ? shadowStock()<1 : P.cd[slot]>0;
 if(ult ? P.qi<100 : blocked)return true;if(k.can&&!k.can())return true;
 P.combo=0;P.parry=0;P.guard=0;const r=k.use();if(ult)P.qi=0;else P.cd[slot]=typeof r=='number'?r:k.cd;hud();return true}
function canDodge(){const S=ST();if(S.dodgeOk&&!S.dodgeOk())return false;return!P.dodge&&P.dodgeCd<=0&&P.lock<=0&&(!P.atk||P.atk.t>=P.atk.su+P.atk.ac)}
function startAttack(kind){
 const S=ST();let name=S.pickMove?S.pickMove(kind):null;if(name===false)return;
 if(name){if(kind=='charged')P.combo=0}else if(kind=='charged'){name=S.charged||'charged';P.combo=0}else if(S.dashAtk&&P.sinceDodge<.2){name='dashstab';P.combo=1}else{const i=P.combo%3;name=i==0?'light':i==1?'light2':'finisher';P.combo++}
 beginMove(name,kind=='charged'?P.tier:0);
}
function beginMove(name,tier){
 const S=ST(),m=Object.assign({},MOVES[name],S.mv&&S.mv[name]);
 const d=inputDir();if(bufAim!=null)P.aim=bufAim;else if(d)P.aim=Math.atan2(d.z,d.x);
 // 吸附：轉向前方最近的敵人，前衝剛好停在身前
 let tg=null,best=1e9;for(const e of enemies){if(e.dead)continue;const dx=e.x-P.x,dz=e.z-P.z,dist=Math.hypot(dx,dz),da=Math.abs(angd(Math.atan2(dz,dx),P.aim));
  if(dist<5.2&&(da<1.1||dist<2.2)){const sc=dist+da*1.5;if(sc<best){best=sc;tg=e}}}
 let lungeD=m.maxL*.55;if(tg){const dx=tg.x-P.x,dz=tg.z-P.z;P.aim=Math.atan2(dz,dx);lungeD=clamp(Math.hypot(dx,dz)-1.55*(H.reach||1)*(tg.elite?1.2:1),0,m.maxL)}
 if(m.pierce)lungeD=m.maxL;
 const su=m.su*CFG.suMul*(S.su||1),rc=m.rc*(S.rc||1),ac=Math.max(m.ac,(m.hits||1)*(m.gap||0));
 P.atk={m,name,k:m.anim,t:0,su,ac,rc,dur:su+ac+rc,chainT:Math.min(su+ac+rc,m.chain+su-m.su),hitN:0,hits:m.hits||1,gap:m.gap||.06,lungeD,target:tg,tier:tier||0,sx:P.x,sz:P.z};
 P.comboT=P.atk.dur+.55;if(m.heavy)play('windup');
}
function startDodge(){const S=ST(),D=S.dodge||{},d=inputDir()||{x:-Math.cos(P.aim),z:-Math.sin(P.aim)};P.parry=0;if(S.onDodge&&S.onDodge(d))return;
 P.dodge={t:0,dur:D.dur||.3,spd:D.spd||15,dx:d.x,dz:d.z,blink:!!D.blink,slide:!!D.slide};P.iframe=D.blink?.24:.26;if(S.dodgeIf)P.iframe=S.dodgeIf(P.iframe);P.dodgeCd=D.cd||.5;P.atk=null;P.aim=Math.atan2(d.z,d.x);play('dodge');
 for(const e of enemies)if(!e.dead&&e.state=='lunge'&&!e.lungeHit&&Math.hypot(e.x-P.x,e.z-P.z)<(S.pfRange?S.pfRange():3.2)){e.lungeHit=true;dodgeSaved(S)}
 if(D.blink){ring(P.x,P.z,1);P.x+=d.x*3.8;P.z+=d.z*3.8;P.dodge.dur=.14;ring(P.x,P.z,1);SC.init=false;CP.init=false;return} // 劍仙：瞬步
 for(let i=0;i<4;i++)dust(P.x,P.z,-d.x*2+(Math.random()-.5)*2,-d.z*2+(Math.random()-.5)*2)}
function perfectDodge(){slowmo=.5;play('perfect');banner('完美閃避',1);ring(P.x,P.z,1.6);P.qi=Math.min(100,P.qi+15);const S=ST();if(S.onPerfect)S.onPerfect();hud()}
function contact(e){const S=ST();if(P.invuln>0)return;if(S.onContact&&S.onContact(e))return;if(P.iframe>0){dodgeSaved(S);return}hurtPlayer(e)}
// 閃過一次攻擊：角色可以用 pfOk 決定這次算不算「完美」，不算的話只是普通閃過
function dodgeSaved(S){if(S.onSave)S.onSave();if(!S.pfOk||S.pfOk())perfectDodge();else banner('閃過')}
function doHits(a){
 const m=a.m,big=m.heavy;if(m.fn){m.fn(a);return}play('swing',big==2?'charged':big?'finisher':'light');let any=false;
 if(m.proj){spawnProj(m.proj);return}
 if(big&&a.hitN<=1){const off=m.arc>3?0:1.5,fx=P.x+Math.cos(P.aim)*off,fz=P.z+Math.sin(P.aim)*off;ring(fx,fz,m.ring||(big==2?3.4:2.4));for(let i=0;i<10;i++){const an=i/10*TAU;dust(fx+Math.cos(an)*.5,fz+Math.sin(an)*.5,Math.cos(an)*2.2,Math.sin(an)*2.2)}trauma=Math.min(1,trauma+(m.ring?.5:.25))}
 const R=H.reach||1;
 if(m.pierce){ // 居合：瞬間穿到終點，沿途一直線都算命中
  const ex=a.sx+Math.cos(P.aim)*a.lungeD,ez=a.sz+Math.sin(P.aim)*a.lungeD,L=a.lungeD||1;
  for(const e of enemies){if(e.dead)continue;const t=clamp(((e.x-a.sx)*(ex-a.sx)+(e.z-a.sz)*(ez-a.sz))/(L*L),0,1),px=a.sx+(ex-a.sx)*t,pz=a.sz+(ez-a.sz)*t;
   if(Math.hypot(e.x-px,e.z-pz)<m.reach*(e.elite?1.25:1)){hitEnemy(e,a,P.aim+(((e.x-px)*-Math.sin(P.aim)+(e.z-pz)*Math.cos(P.aim))>0?.9:-.9));any=true}}
  for(let i=0;i<8;i++){const t=i/8;dust(a.sx+(ex-a.sx)*t,a.sz+(ez-a.sz)*t,0,0);spark(a.sx+(ex-a.sx)*t,.9,a.sz+(ez-a.sz)*t,Math.cos(P.aim)*6,1,Math.sin(P.aim)*6,.25)}
  P.x=ex;P.z=ez;SC.init=false}
 else for(const e of enemies){if(e.dead)continue;const dx=e.x-P.x,dz=e.z-P.z,d=Math.hypot(dx,dz);
  if(d<m.reach*R+.5*(e.elite?1.3:1)&&(m.arc>3||Math.abs(angd(Math.atan2(dz,dx),P.aim))<m.arc)){hitEnemy(e,a,Math.atan2(dz,dx));any=true}}
 if(!any)play('miss');
}
// 飛行物：飛劍（去了會回來，來回各打一次）、劍氣（寬、直線飛到底）
const PJ=[];
function spawnProj(kind){
 let p=PJ.find(q=>!q.on);if(!p){p={mesh:new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xb8f6ff,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false,fog:false}))};scene.add(p.mesh);PJ.push(p)}
 Object.assign(p,{on:true,kind,x:P.x+Math.cos(P.aim)*.8,z:P.z+Math.sin(P.aim)*.8,dx:Math.cos(P.aim),dz:Math.sin(P.aim),t:0,back:false,hit:new Set(),spin:0});
 p.mesh.visible=true;if(kind=='fly')p.mesh.scale.set(1.5,.06,.12);else p.mesh.scale.set(.3,.7,3.2);play('lunge')}
function updateProj(dt){
 for(const p of PJ){if(!p.on)continue;p.t+=dt;const fly=p.kind=='fly',sp=fly?17:15;
  if(fly&&!p.back&&p.t>.5){p.back=true;p.hit.clear()}
  if(p.back){const dx=P.x-p.x,dz=P.z-p.z,d=Math.hypot(dx,dz)||1;p.dx=dx/d;p.dz=dz/d;if(d<.9){p.on=false;p.mesh.visible=false;continue}}
  else if(!fly&&p.t>.75){p.on=false;p.mesh.visible=false;continue}
  p.x+=p.dx*sp*dt;p.z+=p.dz*sp*dt;p.spin+=dt*(fly?26:0);
  p.mesh.position.set(p.x,fly?1.1:.8,p.z);p.mesh.rotation.y=-Math.atan2(p.dz,p.dx)+p.spin;if(!fly)p.mesh.material.opacity=.85*(1-p.t/.75)+.1;else p.mesh.material.opacity=.95;
  const r=fly?1.15:1.7;for(const e of enemies){if(e.dead||p.hit.has(e))continue;if(Math.hypot(e.x-p.x,e.z-p.z)<r*(e.elite?1.25:1)){p.hit.add(e);hitEnemy(e,{m:PROJ[p.kind],tier:0,remote:true},Math.atan2(p.dz,p.dx))}}
  if(Math.hypot(p.x,p.z/.8)>ARENA+3&&!fly){p.on=false;p.mesh.visible=false}}
}
function hitEnemy(e,a,ang){
 const m=a.m,heavy=m.heavy>0,c=Math.cos(ang),s=Math.sin(ang);let flinch=false,broke=false;e.poiseT=2.2;
 // 背刺：攻擊方向和敵人面向同向，代表是從背後打
 const S0=ST(),info={back:!a.remote&&S0.backstab&&Math.abs(angd(ang,e.face))<(S0.backArc||1.05),dmg:1,poise:1,add:0,brk:false};if(S0.onHit&&!a.noHook)S0.onHit(e,a,info);const back=info.back;
 if(e.broken<=0){e.poise-=m.poise*(e.state=='recover'?2:1)*(a.tier==2?1.4:1)*(back?2:1)*info.poise;if(e.poise<=0||info.brk){broke=true;e.broken=1.8;e.poise=0}else if(!heavy)flinch=true}
 let dmg=m.dmg*(a.tier==2?1.3:1);if(e.broken>0)dmg*=1.3;if(back)dmg*=1.6;dmg=dmg*info.dmg+info.add;e.hp-=dmg;if(!a.noQi)P.qi=Math.min(100,P.qi+dmg*.4);const kill=e.hp<=0,k=flinch&&!kill?.35:1;
 e.vx+=c*m.knock*k;e.vz+=s*m.knock*k;const ti=flinch?4:heavy?16:9;e.tvz+=-c*ti;e.tvx+=s*ti;
 if(broke||kill||m.heavy==2)e.vy=Math.max(e.vy,m.heavy==2?8:6.5);
 e.flash=.12;e.squash=flinch?.15:.45;
 let stop=(flinch?.05:m.heavy==2?.15:heavy?.11:.065)*CFG.hsMul+(kill?.07:0);
 if(!a.remote)P.freeze=Math.max(P.freeze,stop);e.freeze=stop*1.15;e.fAmp=flinch?.05:heavy?.16:.1;e.fDx=c;e.fDz=s;
 trauma=Math.min(1,trauma+(flinch?.12:heavy?.6:.3));kick.x+=c*(heavy?.5:.16);kick.z+=s*(heavy?.5:.16);if(heavy||broke)zoomP=m.heavy==2?.08:.05;if(kill){slowmo=.35;kills++;hud()}
 if(!a.remote)P.recoil=heavy?1.5:flinch?.6:1;hitLight.position.set(e.x,1.4,e.z);hitLight.intensity=(heavy?2.2:flinch?.6:1.3)*hitScale;
 ring(e.x,e.z,heavy?1.6:flinch?.6:1,.9);const n=flinch?5:heavy?22:12;for(let i=0;i<n;i++){const an=ang+(Math.random()-.5)*1.7,sp=4+Math.random()*9*(heavy?1.3:1);spark(e.x,.9,e.z,Math.cos(an)*sp,2+Math.random()*6,Math.sin(an)*sp,.3+Math.random()*.3)}
 play(flinch?'armor':heavy?'heavy':'hit',m.heavy==2?1:0);
 if(back){for(let i=0;i<8;i++){const an=ang+(Math.random()-.5)*.6;spark(e.x,1,e.z,Math.cos(an)*13,3+Math.random()*3,Math.sin(an)*13,.35)}play('backstab');if(heavy)banner('背刺',1);zoomP=Math.max(zoomP,.04)}
 if(broke)banner('破韌！');
 if(S0.afterHit&&!a.noHook)S0.afterHit(e,a,kill,broke);hud();
 if((heavy||broke)&&(e.state=='windup'||e.state=='lunge')){e.state='idle';e.stun=1.1;e.cd=2;if(attacker==e)attacker=null;play('interrupt');banner('打斷！')}
 if(kill){e.dead=.0001;e.respawn=2.4;e.state='idle';if(attacker==e)attacker=null}
}
function parryCounter(e){P.parry=0;P.iframe=.4;slowmo=.45;play('perfect');banner('看破',1);ring(P.x,P.z,1.8);trauma=Math.min(1,trauma+.3);hitLight.position.set(P.x,1.4,P.z);hitLight.intensity=2*hitScale;
 e.state='recover';e.stT=1.2;e.vx=e.vz=0;if(attacker==e)attacker=null;P.aim=Math.atan2(e.z-P.z,e.x-P.x);bufAim=null;P.atk=null;P.cd[0]=Math.min(P.cd[0],1);P.qi=Math.min(100,P.qi+20);beginMove('counter',0)}
function hurtPlayer(e){if(P.hurtT>0)return;const S=ST(),mul=S.dmgTaken?S.dmgTaken():1;
 if((S.armor&&P.atk&&P.atk.m.heavy&&P.atk.t<P.atk.su)||(S.armorNow&&S.armorNow())){P.hp-=8*mul;P.hurtT=.35;P.regenT=3;P.flashT=.08;trauma=Math.min(1,trauma+.3);play('armor');banner('霸體',1);if(P.hp<=0){P.hp=100;banner('倒下了，生命回滿重來')}hud();return}
 P.hp-=18*mul;P.hurtT=.6;P.freeze=.1;P.atk=null;P.regenT=3;P.flashT=.1;P.vx+=Math.cos(e.la)*9;P.vz+=Math.sin(e.la)*9;trauma=Math.min(1,trauma+.55);play('hurt');
 if(P.hp<=0){P.hp=100;banner('倒下了，生命回滿重來')}hud()}

// ---------------- 更新 ----------------
const v3=new T.Vector3(),v3b=new T.Vector3();
function update(rdt){
 hitLight.intensity*=Math.exp(-rdt*16);trauma=Math.max(0,trauma-rdt*1.7);kick.multiplyScalar(Math.exp(-rdt*13));zoomP*=Math.exp(-rdt*9);
 if(slowmo>0)slowmo-=rdt;const dt=rdt*(slowmo>0?.3:1);
 updatePlayer(dt);for(const e of enemies)updateEnemy(e,dt);updateProj(dt);updateKits(dt);hitstop=P.freeze;
 for(const s of sparks){if(!s.m.visible)continue;s.t+=dt;if(s.t>s.life){s.m.visible=false;continue}s.v.y-=22*dt;s.m.position.addScaledVector(s.v,dt);if(s.m.position.y<.05){s.m.position.y=.05;s.v.y*=-.35;s.v.x*=.6;s.v.z*=.6}
  v3.copy(s.m.position).add(s.v);s.m.lookAt(v3);const k=1-s.t/s.life;s.m.scale.set(k,k,.4+k*1.2);s.m.material.opacity=k}
 for(const r of rings){if(!r.m.visible)continue;r.t+=dt;const q=r.t/r.life;if(q>=1){r.m.visible=false;continue}const s=r.size*(.3+eo(q)*1.4);r.m.scale.set(s,s,s);r.m.material.opacity=(1-q)*.9}
 for(const d of dusts){if(!d.m.visible)continue;d.t+=dt;const q=d.t/d.life;if(q>=1){d.m.visible=false;continue}d.m.position.addScaledVector(d.v,dt);d.v.multiplyScalar(Math.exp(-dt*4));d.m.scale.setScalar(.6+q*1.8);d.m.material.opacity=.45*(1-q)}
}
function updatePlayer(dt){
 if(P.holding){P.holdT+=dt;if(P.holdT>=.4&&P.chargeCue<1){P.chargeCue=1;play('chargeReady')}if(P.holdT>=.9&&P.chargeCue<2){P.chargeCue=2;play('chargeFull');ring(P.x,P.z,1.2)}}
 if(P.freeze>0){P.freeze-=dt;return}
 P.time+=dt;P.sinceDodge+=dt;P.iframe-=dt;P.hurtT-=dt;P.dodgeCd-=dt;P.flashT-=dt;if(P.parry>0)P.parry-=dt;if(P.lock>0)P.lock-=dt;if(P.invuln>0)P.invuln-=dt;if(P.guard>0)P.guard-=dt;P.guardAge+=dt;
 for(let i=0;i<2;i++)if(P.cd[i]>0){const b=P.cd[i];P.cd[i]-=dt;if(P.cd[i]<=0||Math.ceil(b)!=Math.ceil(P.cd[i]))hud()}
 const S=ST(),SPD=(S.speed||6.2)*(S.spdMul?S.spdMul():1);if(S.tick)S.tick(dt);P.recoil*=Math.exp(-dt*12);if(P.recoil<.02)P.recoil=0;
 if(P.regenT>0)P.regenT-=dt;else if(P.hp<100&&!(S.noRegen&&S.noRegen())){P.hp=Math.min(100,P.hp+12*dt);hud()}
 const d=inputDir(),charging=P.holding&&P.holdT>=.25&&!P.atk&&!P.dodge;
 if(P.dodge){const g=P.dodge;g.t+=dt;const sp=g.blink?0:g.spd*(1-g.t/g.dur*.6);P.x+=g.dx*sp*dt;P.z+=g.dz*sp*dt;P.vx=g.dx*4;P.vz=g.dz*4;if(g.t>=g.dur){P.dodge=null;P.sinceDodge=0}}
 else{const spd=P.atk?(P.atk.t<P.atk.su?1.1:.6):charging?2.2:P.parry>0?0:P.lock>0?P.lockSpd:P.guard>0?1.6:SPD,ix=d?d.x:0,iz=d?d.z:0;P.vx=lerp(P.vx,ix*spd,Math.min(1,dt*14));P.vz=lerp(P.vz,iz*spd,Math.min(1,dt*14));
  P.x+=P.vx*dt;P.z+=P.vz*dt;if(d&&!P.atk&&P.lock<=0){P.aim+=angd(Math.atan2(d.z,d.x),P.aim)*Math.min(1,dt*18)}}
 const sp=Math.hypot(P.vx,P.vz);P.moving=P.dodge?0:clamp(sp/SPD,0,1);P.walk+=dt*sp*1.7*(S.stride||1);
 if(P.moving>.6&&!P.atk){P.dustT-=dt;if(P.dustT<=0){P.dustT=.16;dust(P.x-Math.cos(P.aim)*.3,P.z-Math.sin(P.aim)*.3,-Math.cos(P.aim),-Math.sin(P.aim))}}
 const a=P.atk;if(a){a.t+=dt;
  if(a.t<a.su&&a.target&&!a.target.dead)P.aim+=angd(Math.atan2(a.target.z-P.z,a.target.x-P.x),P.aim)*Math.min(1,dt*10);
  const l0=a.su*.55,l1=a.su+a.ac;if(!a.m.pierce&&a.t>l0&&a.t<=l1){const v=a.lungeD/(l1-l0);P.x+=Math.cos(P.aim)*v*dt;P.z+=Math.sin(P.aim)*v*dt}
  if(a.hitN<a.hits&&a.t>=a.su+a.hitN*a.gap){a.hitN++;doHits(a)}if(P.atk==a&&a.t>=a.dur)P.atk=null}
 if(buffer>0){buffer-=dt;if(bufKind=='dodge'){if(canDodge()){startDodge();buffer=0}}else if(bufKind=='skill'){if(trySkill(bufSlot))buffer=0}else if(canAttack()){startAttack(bufKind);buffer=0}}
 if(P.comboT>0)P.comboT-=dt;else if(!P.atk)P.combo=0;
 const pd=Math.hypot(P.x,P.z/.8);if(pd>ARENA){P.x*=ARENA/pd;P.z*=ARENA/pd}
}
function updateEnemy(e,dt){
 if(e.freeze>0){e.freeze-=dt;return}
 if(e.slow>0){e.slow-=dt;dt*=.6}
 e.time+=dt;e.tvx+=(-e.tiltX*130-e.tvx*9)*dt;e.tiltX+=e.tvx*dt;e.tvz+=(-e.tiltZ*130-e.tvz*9)*dt;e.tiltZ+=e.tvz*dt;
 if(e.y>0||e.vy>0){e.y+=e.vy*dt;e.vy-=30*dt;if(e.y<=0){e.y=0;e.vy=0;if(!e.dead){e.squash=.5;trauma=Math.min(1,trauma+.15);for(let i=0;i<5;i++){const a=i/5*TAU;dust(e.x,e.z,Math.cos(a)*1.6,Math.sin(a)*1.6)}}}}
 if(e.dead){e.dead+=dt;e.respawn-=dt;e.x+=e.vx*dt;e.z+=e.vz*dt;e.vx*=Math.exp(-dt*5);e.vz*=Math.exp(-dt*5);
  if(e.respawn<=0){const a=Math.random()*TAU;resetEnemy(e,Math.cos(a)*8.5,Math.sin(a)*6.5,e.elite)}return}
 if(e.broken>0){e.broken-=dt;if(e.broken<=0)e.poise=e.poiseMax}else{e.poiseT-=dt;if(e.poiseT<=0)e.poise=Math.min(e.poiseMax,e.poise+40*dt)}
 if(e.stun>0)e.stun-=dt;e.flash-=dt;e.squash*=Math.exp(-dt*10);
 const blind=e.blind>0;if(blind){e.blind-=dt;if(e.state=='windup'){e.state='idle';if(attacker==e)attacker=null}}if(e.tauntT>0)e.tauntT-=dt;if(e.markT>0){e.markT-=dt;if(e.markT<=0)e.mark=0}
 // 目標：平常追玩家；被鏢旗嘲諷時改追旗子；被煙幕致盲時原地發呆
 const TG=(e.tauntT>0&&FLAG.on)?FLAG:P,dx=TG.x-e.x,dz=TG.z-e.z,d=Math.hypot(dx,dz),toP=Math.atan2(dz,dx),dp=Math.hypot(P.x-e.x,P.z-e.z),can=e.stun<=0&&e.broken<=0&&e.y<=0&&e.flash<=0&&!blind;let tx=0,tz=0;
 if(e.state=='idle'){if(can){if(d>2.7){tx=dx/d*1.7;tz=dz/d*1.7}e.face+=angd(toP,e.face)*Math.min(1,dt*(heroKey=='nin'?TUNE.turn:5));e.cd-=dt;
   if(e.cd<=0&&d<5.5&&!attacker){attacker=e;e.state='windup';e.stT=.6;e.la=toP;play('warn')}}}
 else if(e.state=='windup'){if(e.broken>0||e.stun>0){e.state='idle';if(attacker==e)attacker=null}else{e.stT-=dt;e.la+=clamp(angd(toP,e.la),-2.2*dt,2.2*dt);e.face=e.la;
   if(e.stT<=0){e.state='lunge';e.stT=.26;e.lungeHit=false;play('lunge')}}}
 else if(e.state=='lunge'){e.stT-=dt;e.x+=Math.cos(e.la)*18*dt;e.z+=Math.sin(e.la)*18*dt;
  if(!e.lungeHit&&dp<1.15*(e.elite?1.3:1)){e.lungeHit=true;contact(e)}
  if(e.stT<=0){e.state='recover';e.stT=.9;if(attacker==e)attacker=null}}
 else if(e.state=='recover'){e.stT-=dt;if(e.stT<=0){e.state='idle';e.cd=2.2+Math.random()*2.5}}
 e.vx+=(tx-e.vx)*Math.min(1,dt*4);e.vz+=(tz-e.vz)*Math.min(1,dt*4);e.x+=e.vx*dt;e.z+=e.vz*dt;
 const ed=Math.hypot(e.x,e.z/.8);if(ed>ARENA){e.x*=ARENA/ed;e.z*=ARENA/ed;if(e.state=='lunge'){e.state='recover';e.stT=1.2;e.stun=.8;if(attacker==e)attacker=null}}
 // 敵人彼此不重疊
 for(const o of enemies){if(o==e||o.dead)continue;const ox=e.x-o.x,oz=e.z-o.z,od=Math.hypot(ox,oz);if(od<1.5&&od>.001){e.x+=ox/od*(1.5-od)*.5;e.z+=oz/od*(1.5-od)*.5}}
 e.walk+=Math.hypot(e.vx,e.vz)*dt*5;
}

// ---------------- 姿勢（身體動態） ----------------
const paintRandom=rng(0x375e);
function pose(dt){
 const S=ST(),m=P.moving,w=P.walk,a=P.atk;let yaw=IDLE[0],pitch=IDLE[1],kx=1,ky=1,lean=m*.14+(S.crouch?.16+m*.14:0),hop=0,stepF=0,stepB=0,twist=0,roll=0;
 const bob=S.float?.1+Math.sin(P.time*2.6)*.05:m?Math.abs(Math.sin(w))*.07*(S.heavyStep?1.5:1):Math.sin(P.time*2.2)*.015,charging=P.holding&&P.holdT>=.25&&!a&&!P.dodge;
 if(a){const p=atkP(a),k=a.k,hv=(a.m.heavy==2?1.9:a.m.heavy?1.6:1)*(S.hv||1);[yaw,pitch]=weaponAt(k,p);
  if(p<.3){const q=eo(p/.3);ky=1-.1*hv*q;kx=1+.07*hv*q;lean=-.13*hv*q;stepB=.4*q;if(k==2)hop=.3*q}
  else if(p<.48){const q=eo((p-.3)/.18);ky=lerp(1-.1*hv,1.08,q);kx=lerp(1+.07*hv,.95,q);lean=lerp(-.13*hv,.26*hv,q);stepF=.55*q;stepB=.4*(1-q);if(k==2)hop=.3*(1-q)}
  else{const q=(p-.48)/.52,o=Math.exp(-5*q);ky=1+.08*o*Math.cos(q*14);kx=1-.05*o*Math.cos(q*14);lean=.26*hv*Math.exp(-4*q)*Math.cos(q*9);stepF=.55*(1-eio(q))}
  twist=yaw*.38}
 else if(charging){const c=Math.min(1,P.holdT/.9);[yaw,pitch]=weaponAt(2,.3*eo(c));ky=1-.16*c;kx=1+.1*c;lean=-.1*c;stepB=.4*c;yaw+=Math.sin(P.time*40)*.03*c}
 if(P.parry>0){yaw=1.05;pitch=.95;ky=.93;kx=1.04;lean=-.06;stepB=.35}
 if(S.crouch){ky*=.9;kx*=1.03}
 if(P.dodge&&P.dodge.blink){ky=1.12;kx=.85}else if(P.dodge&&P.dodge.slide){ky=.8;kx=1.08;lean=.32;stepF=.5;stepB=.3}else if(P.dodge){const q=P.dodge.t/P.dodge.dur;roll=-TAU*eio(q);ky=.62;kx=1.15;yaw=-1.2;pitch=-.2;hop=Math.sin(q*Math.PI)*.25}
 if(S.pose){const o={yaw,pitch,kx,ky,lean,hop,roll,stepF,stepB,twist};S.pose(o,a);({yaw,pitch,kx,ky,lean,hop,roll,stepF,stepB,twist}=o)}
 const spinA=a&&a.m.spin?-TAU*a.m.spin*clamp((a.t-a.su)/a.ac,0,1):0;
 if(P.recoil){lean-=.1*P.recoil;yaw+=Math.sin(P.time*70)*.07*P.recoil}
 if(P.hurtT>.35)lean-=.35;
 const vib=P.freeze>0?Math.sign(Math.sin(performance.now()*.19))*.03:0;
 H.root.position.set(P.x+vib,hop,P.z);H.root.rotation.y=-P.aim+spinA+P.spinX;
 H.body.scale.set(kx,ky,kx);H.body.rotation.z=-lean+roll;H.body.position.set(-.14*P.recoil,bob*ky+(P.dodge&&!P.dodge.blink&&!P.dodge.slide?.45:0),0);
 H.torso.rotation.y=twist;H.wp.rotation.y=yaw-twist;H.wp.rotation.z=pitch;
 H.legL.rotation.z=-Math.PI/2+Math.sin(w)*.75*m+stepF;H.legR.rotation.z=-Math.PI/2-Math.sin(w)*.75*m-stepB;
 if(S.dual&&a){H.armL.rotation.set(0,-(yaw-twist)*.85,pitch*.6)}else if(S.float){H.armL.rotation.set(0,.5,.9+Math.sin(P.time*2.6)*.06)}else H.armL.rotation.set(0,0,-1.3-Math.sin(w)*.5*m);H.head.rotation.y=-twist*.6;
 const fl=P.flashT>0||(P.hurtT>0&&((P.time*20)|0)%2==0);if(fl!=P.flashing){P.flashing=fl;H.root.traverse(o=>{if(o.isMesh&&!o.userData.outline&&o.userData.mat)o.material=fl?M.flash:o.userData.mat})}
 H.root.updateMatrixWorld(true);
 // 蓄力光
 if(charging){const c=Math.min(1,P.holdT/.9);v3.set(1.2,0,0);H.wp.localToWorld(v3);chargeLight.position.copy(v3);chargeLight.intensity=(.4+2.2*c)*(P.holdT>=.4?1:.4)*hitScale;if(paintRandom()<c*.5)spark(v3.x,v3.y,v3.z,(paintRandom()-.5)*3,2+paintRandom()*2,(paintRandom()-.5)*3,.25)}else chargeLight.intensity*=.8;
 // 敵人
 for(const e of enemies){const fz=e.freeze>0?Math.sign(Math.sin(performance.now()*.19))*e.fAmp*Math.min(1,e.freeze*14):0;
  const wind=e.state=='windup'?1-e.stT/.6:0,lg=e.state=='lunge',show=!(e.dead>.5);
  e.root.visible=show;e.root.position.set(e.x+e.fDx*fz-Math.cos(e.la)*.35*wind,e.y,e.z+e.fDz*fz-Math.sin(e.la)*.35*wind);e.root.rotation.y=-e.face;
  const sq=e.squash+wind*.35-(lg?.3:0)+(e.state=='recover'?.12:0),ds=e.dead?clamp(1-e.dead/.5,0,1):1;e.body.scale.set((1+sq*.5)*ds,(1-sq*.45)*ds,(1+sq*.5)*ds);
  const c=Math.cos(e.face),s=Math.sin(e.face),br=e.broken>0?Math.sin(e.time*9)*.12:0;e.body.rotation.z=(e.tiltZ*c+e.tiltX*s)*.9+wind*.35-(lg?.3:0)+br;e.body.rotation.x=(e.tiltX*c-e.tiltZ*s)*.9;
  e.body.position.y=Math.sin(e.time*5)*.02;e.legs.forEach((l,i)=>{l.position.y=.17+Math.max(0,Math.sin(e.walk+i*1.6))*.08;l.visible=e.y<.3});
  const mk=e.flash>0?'flash':(wind>0&&((e.time*14)|0)%2)||lg?'warn':null;if(mk!=e.matKey){e.matKey=mk;setMat(e,mk?M[mk]:null)}
  e.tele.visible=show&&(wind>0||lg);if(e.tele.visible){e.tele.position.set(e.x,.06,e.z);e.tele.rotation.y=-e.la;e.tele.scale.set(5.2,1,1.3*(e.elite?1.3:1));e.tele.material.opacity=lg?.5:.12+.3*wind}
  e.bars.visible=show&&!e.dead;if(e.bars.visible){e.bars.position.set(e.x,(e.elite?2.5:2)+e.y,e.z);e.bars.quaternion.copy(cam.quaternion);
   const h=clamp(e.hp/e.maxHp,0,1),po=e.broken>0?1:clamp(e.poise/e.poiseMax,0,1);e.bHp.scale.x=Math.max(.001,h);e.bHp.position.x=-(1-h)/2;e.bPo.scale.x=Math.max(.001,po);e.bPo.position.x=-(1-po)/2;e.bPo.material.color.setHex(e.broken>0?0x8fe8ff:0xe8dcb0);e.mk.forEach((m,i)=>m.visible=i<e.mark)}}
 ninDraw(dt);
 // 綾巾
v3.copy(H.scarfA);H.torso.localToWorld(v3);const SN=H.scarfN;
 if(!SC.init){SC.init=true;for(let i=0;i<SN;i++){SC.p[i].set(v3.x-i*.12,v3.y,v3.z);SC.q[i].copy(SC.p[i])}}
 if(P.freeze<=0){for(let i=1;i<SN;i++){const p=SC.p[i],q=SC.q[i];v3b.copy(p).sub(q).multiplyScalar(.94);q.copy(p);p.add(v3b);p.y-=3.2*dt*dt*8;p.x-=Math.cos(P.aim)*dt*.25;p.z-=Math.sin(P.aim)*dt*.25;p.y+=Math.sin(P.time*7+i)*.002;if(p.y<.08)p.y=.08}
  SC.p[0].copy(v3);for(let it=0;it<3;it++)for(let i=1;i<SN;i++){const a=SC.p[i-1],b=SC.p[i];v3b.copy(b).sub(a);const d=v3b.length()||1e-4;b.copy(a).addScaledVector(v3b,.17/d)}}
 for(let i=0;i<SC.n;i++){const p=SC.p[Math.min(i,SN-1)],wd=lerp(.11,.04,i/(SC.n-1));SC.pos.set([p.x,p.y+wd,p.z,p.x,p.y-wd,p.z],i*6)}
 SC.geo.attributes.position.needsUpdate=true;SC.geo.computeVertexNormals();
 if(H.capeA)capeSim(dt);
 // 刀光拖尾
 TR.mesh.visible=false;
 if(a&&!a.m.noTrail){const p=atkP(a),k=a.k;if(p>.3&&p<.8){const p1=Math.min(p,.5),fade=clamp(1-(p-.48)/.3,0,1),ca=Math.cos(-P.aim),sa=Math.sin(-P.aim),big=a.m.heavy==2?1.3:1;
  for(let i=0;i<=TR.n;i++){const t=i/TR.n,pp=lerp(.3,p1,t),[yw,pt]=weaponAt(k,pp),dx=Math.cos(pt)*Math.cos(yw),dy=Math.sin(pt),dz=-Math.cos(pt)*Math.sin(yw);
   for(let j=0;j<2;j++){const L=(j?H.trail.t*big:H.trail.b),lx=dx*L,ly=H.trail.y+dy*L,lz=H.trail.z+dz*L,o=(i*2+j)*3;TR.pos[o]=P.x+lx*ca+lz*sa;TR.pos[o+1]=Math.max(.06,ly);TR.pos[o+2]=P.z-lx*sa+lz*ca;
    const al=fade*t*t*(j?1.25:.25)*(a.m.heavy?1:.7);TR.col[o]=trailColor.r*al;TR.col[o+1]=trailColor.g*al;TR.col[o+2]=trailColor.b*al}}
  TR.geo.attributes.position.needsUpdate=true;TR.geo.attributes.color.needsUpdate=true;TR.mesh.visible=true}}
 const fp=flies.geometry.attributes.position.array,fb=flies.userData.base;for(let i=0;i<120;i++){fp[i*3]=fb[i*3]+Math.sin(P.time*.4+i)*.6;fp[i*3+1]=fb[i*3+1]+Math.sin(P.time*.9+i*2)*.3}flies.geometry.attributes.position.needsUpdate=true;
 // 鏡頭：固定俯角；trauma² 震動 + 沿受力方向踢擊 + 重擊縮放
 camT.x=lerp(camT.x,P.x*.55,Math.min(1,dt*4));camT.z=lerp(camT.z,P.z*.55,Math.min(1,dt*4));
 const amp=trauma*trauma*.45,sx=(paintRandom()*2-1)*amp+kick.x,sy=(paintRandom()*2-1)*amp,sz=kick.z;
 cam.position.set(camT.x+CAMOFF.x+sx,CAMOFF.y+sy,camT.z+CAMOFF.z+sz);cam.lookAt(camT.x+sx,sy,camT.z+sz);
 const z=(LOOKS[look].zoom||1)*(1+zoomP);if(Math.abs(cam.zoom-z)>1e-4){cam.zoom=z;cam.updateProjectionMatrix()}
 sun.target.position.set(camT.x,0,camT.z);sun.position.set(camT.x+sunOff.x,sunOff.y,camT.z+sunOff.z);
}
const camT={x:0,z:0},sunOff=new T.Vector3(-14,20,8);


// =====================================================================
// 四俠客的完整打法（依典故設計）。每個角色：兩個技能、一個奧義、專屬被動、專屬閃避
// 掛鉤：pickMove 選招、onHit／afterHit 命中前後、onContact 被撞到時、onDodge 取代閃避、tick 每幀、pose 姿勢
// =====================================================================
const LAT=[];function later(t,fn){LAT.push({t,fn})}
function nearest(x,z,maxD,skip){let b=null,bd=maxD;for(const e of enemies){if(e.dead||e==skip)continue;const d=Math.hypot(e.x-x,e.z-z);if(d<bd){bd=d;b=e}}return b}
function strike(e,st,ang,o){hitEnemy(e,Object.assign({m:st,tier:0,name:st.name},o),ang)}
function hitCircle(x,z,r,st,o){let n=0;for(const e of enemies){if(e.dead)continue;const d=Math.hypot(e.x-x,e.z-z);if(d<r+(e.elite?.5:.3)){strike(e,st,d>.2?Math.atan2(e.z-z,e.x-x):P.aim,o);n++}}return n}
function onLine(x0,z0,x1,z1,w){const L2=(x1-x0)**2+(z1-z0)**2||1,out=[];for(const e of enemies){if(e.dead)continue;const t=clamp(((e.x-x0)*(x1-x0)+(e.z-z0)*(z1-z0))/L2,0,1);if(Math.hypot(e.x-(x0+(x1-x0)*t),e.z-(z0+(z1-z0)*t))<w*(e.elite?1.25:1))out.push(e)}return out}
function inArena(x,z){const d=Math.hypot(x,z/.8);return d>ARENA?[x*ARENA/d,z*ARENA/d]:[x,z]}
function tp(x,z){if(heroKey=='nin'&&TUNE.ghost)ghost(.32);ring(P.x,P.z,1.1);[P.x,P.z]=inArena(x,z);P.vx=P.vz=0;SC.init=false;CP.init=false;ring(P.x,P.z,1.1)}
function glow(color,sx,sy,sz,op=.9){const m=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color,transparent:true,opacity:op,blending:T.AdditiveBlending,depthWrite:false,fog:false}));m.scale.set(sx,sy,sz);m.visible=false;m.frustumCulled=false;scene.add(m);return m}
function behind(tg){const a=Math.atan2(tg.z-P.z,tg.x-P.x),r=1.5*(tg.elite?1.25:1);tp(tg.x+Math.cos(a)*r,tg.z+Math.sin(a)*r);P.aim=Math.atan2(tg.z-P.z,tg.x-P.x);bufAim=P.aim}
const FLAG={on:false,x:0,z:0,t:0},SMOKE={on:false,x:0,z:0,t:0};

// ---------------- 浪人 ----------------
// 典故：居合（刀在鞘中一拔即斬）、《五輪書》講的「先」與拍子（等對方先動再制之）、傳說中的燕返
HEROES.ronin.style={speed:6.2,canSheath:1,charged:'iai',dodge:{dur:.2,spd:17,cd:.4,slide:1},
 pickMove(kind){if(P.sheathed){P.sheathed=false;if(kind=='charged'){P.tier=2;return null}P.combo=1;return'draw'}return null},
 tick(dt){if(P.atk||P.dodge||P.parry>0||P.lock>0){P.idleT=0;if(P.atk)P.sheathed=false}else if(!P.sheathed){P.idleT+=dt;if(P.idleT>=.9)sheathe()}},
 onPerfect(){sheathe()},
 onContact(e){if(P.parry>0){parryCounter(e);return true}},
 skills:[{name:'看破',cd:3.5,use(){P.parry=.5;P.atk=null;play('chargeReady');ring(P.x,P.z,.9)}},
  {name:'燕返',cd:5,use(){beginMove('tsubame',0)}}],
 ult:{name:'一閃',use(){ // 穿過一直線，敵人定住，收刀的瞬間才全部中刀
  const tg=nearest(P.x,P.z,9),d=inputDir();if(tg)P.aim=Math.atan2(tg.z-P.z,tg.x-P.x);else if(d)P.aim=Math.atan2(d.z,d.x);
  const x0=P.x,z0=P.z,[x1,z1]=inArena(x0+Math.cos(P.aim)*9.5,z0+Math.sin(P.aim)*9.5),list=onLine(x0,z0,x1,z1,1.7),ang=P.aim;
  for(let i=0;i<=14;i++){const t=i/14;spark(x0+(x1-x0)*t,1,z0+(z1-z0)*t,Math.cos(ang)*8,.5,Math.sin(ang)*8,.4);if(i%3==0)dust(x0+(x1-x0)*t,z0+(z1-z0)*t,0,0)}
  P.x=x1;P.z=z1;P.vx=P.vz=0;SC.init=false;P.atk=null;P.lock=.8;P.lockSpd=0;P.invuln=1;P.sheathed=false;P.ultPose=.8;slowmo=.3;banner('一閃',1);play('lunge');trauma=Math.min(1,trauma+.4);
  for(const e of list){e.freeze=.75;e.fAmp=.03;if(e.state!='idle'){e.state='idle';if(attacker==e)attacker=null}e.stun=1.2}
  later(.6,()=>{sheathe();for(const e of list)if(!e.dead)strike(e,{dmg:58,knock:14,poise:300,heavy:2,name:'issen'},ang+(Math.random()<.5?1.2:-1.2),{remote:true,noQi:true});if(list.length){trauma=1;slowmo=.3}})}},
 pose(o,a){if(P.ultPose>0||(P.sheathed&&!a&&!P.dodge&&P.parry<=0)){o.yaw=-2.55;o.pitch=-.2;o.ky*=P.ultPose>0?.86:.96;o.lean+=P.ultPose>0?.2:.05;o.stepF=P.ultPose>0?.5:0}},
 lore:'居合是刀還在鞘裡就決勝負的技術；《五輪書》談「先」與拍子，講的是看穿對手的節奏再出手。',
 kit:['<b>納刀／拔刀</b>：停手約一秒會自動收刀。收刀狀態的第一刀是「拔刀」，更快、更廣、更痛。打幾下就收手，比一直連按更強。','<b>蓄力・居合</b>：穿過前方一直線。收刀狀態下直接是滿蓄威力。','<b>技能一・看破</b>：架勢半秒，被撞到會自動反擊。','<b>技能二・燕返</b>：轉身連斬兩刀，掃到周圍一整圈。','<b>奧義・一閃</b>：衝過一長條直線，敵人先被定住，收刀的瞬間才一起中刀。','<b>閃避・摺足</b>：貼地滑步，短而快。完美閃避會立刻回到收刀狀態。']};
function sheathe(){if(P.sheathed||!ST().canSheath)return;P.sheathed=true;P.idleT=0;play('sheath');v3.set(.2,.1,-.25);H.torso.localToWorld(v3);for(let i=0;i<4;i++)spark(v3.x,v3.y,v3.z,(Math.random()-.5)*3,2,(Math.random()-.5)*3,.2)}

// ---------------- 劍仙 ----------------
// 典故：呂洞賓飛劍、劍俠小說裡的御劍與身劍合一。核心是「劍可以離手」
const SW={out:false,mode:'',x:0,z:0,dx:1,dz:0,t:0,spin:0,dist:0,maxD:6,flash:0,hit:new Set(),mesh:glow(0xb8f6ff,1.5,.07,.14,.95)};
const RAIN={t:0,next:0,drops:[]};for(let i=0;i<8;i++)RAIN.drops.push({m:glow(0xc8fbff,.12,2.6,.12,.9),t:0,on:false,x:0,z:0});
function swBlade(v){HEROES.xian.wp.children.forEach(c=>{if(c.geometry&&c.geometry.type=='ExtrudeGeometry')c.visible=v})}
function swHome(){SW.out=false;SW.mesh.visible=false;swBlade(true)}
const SWS=[{dmg:10,knock:4,poise:10,heavy:0},{dmg:20,knock:10,poise:26,heavy:1},{dmg:32,knock:16,poise:50,heavy:2}];
const swStrike=lv=>a=>{const r=[2.3,2.9,3.7][lv],n=hitCircle(SW.x,SW.z,r,SWS[lv],{remote:true});ring(SW.x,SW.z,r*.8,.9);SW.flash=1;play('swing',lv==2?'charged':lv?'finisher':'light');if(!n)play('miss')};
Object.assign(MOVES,{
 cmd1:{su:.06,ac:.05,rc:.15,chain:.22,reach:0,arc:0,dmg:0,knock:0,maxL:0,poise:0,anim:0,heavy:0,noTrail:1,fn:swStrike(0)},
 cmd2:{su:.06,ac:.05,rc:.15,chain:.22,reach:0,arc:0,dmg:0,knock:0,maxL:0,poise:0,anim:1,heavy:0,noTrail:1,fn:swStrike(0)},
 cmd3:{su:.1, ac:.06,rc:.26,chain:.36,reach:0,arc:0,dmg:0,knock:0,maxL:0,poise:0,anim:2,heavy:1,noTrail:1,fn:swStrike(1)},
 swArray:{su:.12,ac:.08,rc:.36,chain:.5,reach:0,arc:0,dmg:0,knock:0,maxL:0,poise:0,anim:2,heavy:2,noTrail:1,fn:swStrike(2)}});
HEROES.xian.style={speed:6.6,float:1,charged:'wave',dodge:{blink:1,cd:.6},
 mv:{light:{reach:3.1,arc:1.0,dmg:10,poise:9,knock:5},light2:{reach:3.1,arc:1.0,dmg:10,poise:9,knock:5},finisher:{reach:3.4,arc:1.1,dmg:20,poise:22}},
 pickMove(kind){if(!SW.out)return null;if(kind=='charged')return'swArray';const i=P.combo%3;P.combo++;return i==0?'cmd1':i==1?'cmd2':'cmd3'},
 skills:[{name:'御劍',cd:.5,use(){
   if(!SW.out){const tg=nearest(P.x,P.z,9),d=inputDir();if(d)P.aim=Math.atan2(d.z,d.x);if(tg&&Math.abs(angd(Math.atan2(tg.z-P.z,tg.x-P.x),P.aim))<1.2)P.aim=Math.atan2(tg.z-P.z,tg.x-P.x);
    Object.assign(SW,{out:true,mode:'fly',x:P.x,z:P.z,dx:Math.cos(P.aim),dz:Math.sin(P.aim),dist:0,t:0,maxD:tg&&Math.abs(angd(Math.atan2(tg.z-P.z,tg.x-P.x),P.aim))<.1?Math.min(9,Math.hypot(tg.x-P.x,tg.z-P.z)+.4):6.5});SW.hit.clear();swBlade(false);SW.mesh.visible=true;play('lunge');P.atk=null}
   else if(SW.mode!='ret'){SW.mode='ret';SW.hit.clear();play('lunge')}}},
  {name:'身劍合一',cd:4,use(){P.atk=null;P.iframe=.3;
   if(SW.out){tp(SW.x,SW.z);swHome();hitCircle(P.x,P.z,2.9,{dmg:24,knock:13,poise:36,heavy:1,name:'merge'},{});ring(P.x,P.z,2.6);trauma=Math.min(1,trauma+.3);play('heavy')}
   else{const x0=P.x,z0=P.z,[x1,z1]=inArena(x0+Math.cos(P.aim)*4.4,z0+Math.sin(P.aim)*4.4),l=onLine(x0,z0,x1,z1,1.3);tp(x1,z1);for(const e of l)strike(e,{dmg:16,knock:6,poise:18,heavy:0,name:'merge'},P.aim,{});play('swing','finisher')}}}],
 ult:{name:'劍雨',use(){RAIN.t=2.6;RAIN.next=0;banner('劍雨',1);play('chargeFull')}},
 pose(o,a){if(SW.out&&!a){o.yaw=.2;o.pitch=.5}},
 lore:'呂洞賓的飛劍傳說、劍俠小說裡的御劍與「身劍合一」：劍不必握在手上，人和劍可以互換位置。',
 kit:['<b>技能一・御劍</b>：把劍射出去，劍會<b>留在那裡懸浮</b>，並慢慢飄向附近敵人。再按一次召回，回程也會傷敵。','<b>劍在外面時</b>：普攻變成「劍訣」，人在遠處比手勢，傷害發生在<b>劍的位置</b>，可以邊走邊打。蓄力變成大範圍「劍陣」。','<b>技能二・身劍合一</b>：劍在外面時，瞬移到劍的位置並炸開一圈；劍在手上時則是向前穿刺瞬移。','<b>蓄力・劍氣</b>（劍在手上）：放出一道寬的劍氣。','<b>奧義・劍雨</b>：約兩秒半內劍光不斷落在附近敵人身上，期間可以自由行動。','<b>閃避・瞬步</b>：直接閃現。姿態懸浮離地。']};

// ---------------- 刺客 ----------------
// 典故：《史記・刺客列傳》專諸藏劍於魚腹、荊軻圖窮匕見；唐傳奇聶隱娘。核心是「藏」與「一擊」
const smokeM=new T.Mesh(new T.SphereGeometry(1,14,10,0,TAU,0,Math.PI/2),new T.MeshBasicMaterial({color:0x8d8799,transparent:true,opacity:.5,depthWrite:false,fog:false}));smokeM.visible=false;scene.add(smokeM);
HEROES.nin.style={speed:7.4,crouch:1,dual:1,backstab:1,dashAtk:1,stride:1.25,su:.8,rc:.75,charged:'flurry',dodge:{dur:.24,spd:19,cd:.3},
 mv:{light:{hits:2,gap:.07,dmg:7,poise:7,knock:4},light2:{hits:2,gap:.07,dmg:7,poise:7,knock:4},finisher:{dmg:20,poise:22,knock:11}},
 pickMove(kind){if(kind=='charged'||P.sinceDodge<.2)return null;const i=P.combo%4;P.combo++;return['light','light2','light','finisher'][i]},
 spdMul(){return SMOKE.on&&Math.hypot(P.x-SMOKE.x,P.z-SMOKE.z)<4?1.25:1},
 backArc:1.05,
 onDodge(){if(TUNE.chg>0)NIN.chg-=1;if(NIN.inDodge&&!NIN.saved&&TUNE.wlock>0)NIN.pflock=TUNE.wlock;NIN.chained=NIN.pflock>0;NIN.dAge=0;NIN.saved=false;NIN.inDodge=true;return false} /* 連滾時上一滾沒閃到東西也算空翻 */,onSave(){NIN.saved=true},
 pfOk(){return NIN.pflock<=0&&NIN.dAge<=TUNE.pwin},pfRange(){return TUNE.noif&&NIN.chained?0:Math.min(3.2,1.15+18*TUNE.pwin)},dodgeIf(v){return TUNE.noif&&NIN.chained?0:v}, // noif：空翻鎖定期間再滾（連滾）沒有無敵
  // 衝撞速度 18，窗口越短，開始翻滾時敵人要越近才算
 dodgeOk(){return TUNE.chg<=0||NIN.chg>=1}, // 充能制：沒有存量就不能翻滾
 onPerfect(){if(TUNE.chg>0)NIN.chg=Math.min(TUNE.chg,NIN.chg+TUNE.chgPf);if(NIN.risk=='dodge')grant('完美閃避')},
 onHit(e,a,info){if(a.remote)return;if(e.blind>0||NIN.edge>0)info.back=true; // 看不見你的敵人、或殺機狀態中，每一刀都算背刺
  info.dmg*=info.back?TUNE.back/1.6:TUNE.front;NIN.back=info.back; // 背刺倍率可調（引擎內建 1.6）；非背刺打折
  if(e.mark>=3&&a.m.heavy>0){e.mark=0;info.add+=30;info.brk=true;slowmo=Math.max(slowmo,.2);banner('匕見',1);play('backstab');for(let i=0;i<14;i++){const an=Math.random()*TAU;spark(e.x,1,e.z,Math.cos(an)*10,4+Math.random()*4,Math.sin(an)*10,.4)}}
  else if(!(a.hitN>1)){e.mark=Math.min(3,e.mark+(info.back?2:1));e.markT=6}},
 afterHit(e,a,kill){if(kill&&NIN.back){refundShadow();play('chargeFull')}}, // 背刺擊殺回補一格影襲
 skills:[{name:'影襲',cd:4,use(){const tg=nearest(P.x,P.z,TUNE.tpr);for(let i=0;i<6;i++)dust(P.x,P.z,(Math.random()-.5)*3,(Math.random()-.5)*3);
   if(tg)behind(tg);else tp(P.x+Math.cos(P.aim)*TUNE.tpr*.45,P.z+Math.sin(P.aim)*TUNE.tpr*.45);P.iframe=.3;play('dodge');beginMove('backstab',0);
   if(TUNE.shadowchg>1){
     NIN.shadowStored--;
     return P.cd[0]>0 ? P.cd[0] : TUNE.tcd;
   }
 }},
  {name:'煙幕',cd:9,use(){Object.assign(SMOKE,{on:true,x:P.x,z:P.z,t:4.5});play('dodge');ring(P.x,P.z,3.6);
   for(const e of enemies)if(!e.dead&&Math.hypot(e.x-P.x,e.z-P.z)<6.5){e.blind=4.5;if(e.state=='windup'||e.state=='lunge'){e.state='idle';if(attacker==e)attacker=null}}}}],
 ult:{name:'千里不留行',use(){P.chain={n:6,t:0,prev:null};P.atk=null;P.lock=2;P.lockSpd=0;P.invuln=2.2;banner('千里不留行',1);play('chargeFull')}},
 tick(dt){ninTick(dt);const c=P.chain;if(!c)return;c.t-=dt;if(c.t>0)return;
  if(c.n<=0){P.chain=null;P.lock=.12;P.invuln=.4;return}
  const tg=nearest(P.x,P.z,13,c.prev)||nearest(P.x,P.z,13);if(!tg){P.chain=null;P.lock=0;P.invuln=.3;return}
  behind(tg);c.prev=tg;c.n--;c.t=.17;P.lock=.5;beginMove('chainhit',0);P.atk.noQi=true},
 lore:'專諸把劍藏在魚腹、荊軻把匕首捲在地圖裡：刺客的本事不在硬拼，而在藏到最後一刻。奧義名取自李白〈俠客行〉「十步殺一人，千里不留行」。',
 kit:['<b>背刺</b>：敵人腳下的弧線是牠的背。站進弧線那一側出手就是背刺（弧線變金色代表現在出手算背刺）：傷害 1.6 倍、削韌 2 倍。<b>不是背刺的攻擊傷害打六折</b>。','<b>收割</b>：用背刺打死敵人，<b>影襲立刻回補一格</b>。正面擊殺不回補。','<b>險境・完美閃避</b>：衝撞撞到的瞬間翻滾。觸發時回補一格影襲並進入幾秒<b>「殺機」</b>：畫面變紅，期間每一刀都算背刺，畫面下方有倒數。','<b>破綻</b>：每次命中在敵人頭上累積一個紅菱形（背刺一次給兩個），最多三個。三個滿了之後，下一記重擊觸發<b>「匕見」</b>：額外傷害並直接破韌。','<b>連段</b>：普攻改成四段，前三段是雙匕首各兩下，第四段收尾。','<b>技能一・影襲</b>：穿到最近敵人的另一側重擊。','<b>技能二・煙幕</b>：原地放煙，周圍敵人四秒半內<b>看不見你</b>，會停止出招，而且這段時間你每一刀都算背刺。','<b>奧義・千里不留行</b>：連續瞬移到敵人背後刺六次，期間無敵。','<b>閃避</b>：衝刺遠、冷卻短；閃避結束瞬間按攻擊變成突刺。']};


// ---------------- 刺客實驗：「快」與「險」 ----------------
// 快：速度相關數值全部進 TUNE，面板滑桿和網址參數都能改。
// 險：背刺才有全額傷害、背刺擊殺回補一格影襲；另外三種「險境」擇一，觸發時回補一格影襲並給幾秒「殺機」（每刀都算背刺）。
const RISKS=['dodge','off'],RISK_NAME={dodge:'完美閃避',off:'關閉'};
const RISK_DESC={dodge:'在敵人衝撞撞到你的瞬間翻滾，觸發完美閃避就算險境。風險是時機：按太早會被撞。',
 off:'沒有險境，只剩「背刺擊殺回補一格影襲」。拿來當對照組。'};
const shadowDefault=Number(document.documentElement.dataset.shadowCharges)||1;
const TUNE_DEF={shadowchg:shadowDefault,spd:9,su:.6,rc:.55,dspd:23,dcd:.2,tpr:11,tcd:3,pwin:.26,wlock:0,noif:0,chg:3,chgT:1.5,chgPf:1,front:.6,back:1.6,arc:1.05,edge:3,turn:5,ghost:1,mark:1};
const TUNE=Object.assign({},TUNE_DEF),NIN={risk:'dodge',shadowStored:shadowDefault,shadowCap:shadowDefault,edge:0,back:false,ghostT:0,hudTxt:'',rage:0,dAge:9,saved:false,inDodge:false,pflock:0,chg:3,pipKey:''};
const SLIDERS=[ // [鍵, 名稱, 最小, 最大, 間距, 分組, 顯示]
 ['spd','移動速度',4,14,.1,0],['su','出招前搖倍率',.2,1.4,.05,0],['rc','收招硬直倍率',.2,1.4,.05,0],['dspd','閃避衝刺速度',10,32,.5,0],['dcd','閃避冷卻（秒）',0,1.5,.05,0],['tpr','影襲瞬身距離',3,16,.5,0],['tcd','影襲冷卻（秒）',1,10,.5,0],
 ['front','非背刺傷害倍率',.2,1,.05,1],['back','背刺傷害倍率',1,3,.1,1],['arc','背後判定角度',.5,1.6,.05,1,v=>Math.round(v*2*180/Math.PI)+'°'],['edge','殺機持續（秒）',0,6,.5,1],['turn','敵人轉身速度',1,10,.5,1],
 ['pwin','完美閃避窗口（秒）',.04,.26,.01,1],['wlock','空翻後鎖定（秒）',0,3,.1,1],['noif','連滾取消無敵（0／1）',0,1,1,1],
 ['chg','翻滾存幾次（0＝不限）',0,5,1,1],['chgT','每次充能（秒）',.4,4,.1,1],['chgPf','完美閃避還幾次',0,3,1,1]];
// 三組速度參考值：一鍵套用，之後仍可用滑桿微調。網址 ?preset=steady|fast|blitz
if(document.documentElement.hasAttribute('data-shadow-charges')) SLIDERS.push(['shadowchg','影襲充能上限',1,5,1,0]);
const PRESETS={steady:{name:'穩',spd:7.4,su:.8,rc:.75,dspd:19,dcd:.3,tpr:9,tcd:4},fast:{name:'快',spd:9,su:.6,rc:.55,dspd:23,dcd:.2,tpr:11,tcd:3},blitz:{name:'極快',spd:11,su:.4,rc:.35,dspd:28,dcd:.1,tpr:13,tcd:2}};
// 完美閃避太容易觸發的三個解法，一次只套一個。網址 ?plan=now|a|b|c
const NOCHG={chg:0,chgT:1.5,chgPf:1},PLANS={
 e:Object.assign({name:'充能 2 格／1.2 秒',dcd:.2,pwin:.26,wlock:0,noif:0},{chg:2,chgT:1.2,chgPf:1}),
 f:Object.assign({name:'充能 3 格／1.5 秒',dcd:.2,pwin:.26,wlock:0,noif:0},{chg:3,chgT:1.5,chgPf:1}),
 g:Object.assign({name:'充能 3 格／2.5 秒',dcd:.2,pwin:.26,wlock:0,noif:0},{chg:3,chgT:2.5,chgPf:1}),
 now:Object.assign({name:'不限次數（舊）',dcd:.2,pwin:.26,wlock:0,noif:0},NOCHG),a:Object.assign({name:'A 冷卻拉長',dcd:.7,pwin:.26,wlock:0,noif:0},NOCHG),b:Object.assign({name:'B 窗口變嚴',dcd:.2,pwin:.1,wlock:0,noif:0},NOCHG),
 c:Object.assign({name:'C 連滾不算完美',dcd:.2,pwin:.26,wlock:.5,noif:0},NOCHG),d:Object.assign({name:'D 連滾不算也不無敵',dcd:.2,pwin:.26,wlock:.5,noif:1},NOCHG)};
const CHG_DESC='翻滾要消耗一格存量（血條下方的菱形），用完就不能滾，存量會一格一格慢慢充回來。完美閃避會立刻還一格，所以拿來閃招是賺的，拿來趕路是虧的。';
const PLAN_DESC={e:CHG_DESC,f:CHG_DESC,g:CHG_DESC,now:'翻滾不限次數，冷卻 0.2 秒、完美窗口 0.26 秒。連滾時無敵時間會接起來，等於一直無敵。',a:'翻滾冷卻拉到 0.7 秒，完美閃避的判定不變。不能連滾，用翻滾趕路會變慢。',b:'冷卻維持 0.2 秒，但只有翻滾開始後 0.1 秒內閃到的才算完美，之後閃到只是普通閃過。趕路不受影響。',
 c:'冷卻和窗口都維持，趕路不受影響。但翻滾如果什麼都沒閃到，接下來 0.5 秒內再滾就算閃到也不算完美。',d:'和 C 一樣，另外連滾（空翻後 0.5 秒內再滾）沒有無敵時間。'};
function setPlan(k){const p=PLANS[k];if(!p)return;for(const n in p)if(n!='name')TUNE[n]=p[n];NIN.pflock=0;NIN.chg=TUNE.chg;NIN.pipKey='';syncTune()}
function setPreset(k){const p=PRESETS[k];if(!p)return;for(const n in p)if(n!='name')TUNE[n]=p[n];syncTune()}
// cd[0] is the time until the next charge. Spending another keeps that timer.
function shadowStock(){
 return TUNE.shadowchg===1 ? Number(P.cd[0]<=0) : NIN.shadowStored;
}
function refundShadow(){
 if(TUNE.shadowchg>1) NIN.shadowStored=Math.min(TUNE.shadowchg,NIN.shadowStored+1);
 if(TUNE.shadowchg===1 || NIN.shadowStored===TUNE.shadowchg) P.cd[0]=0;
}
function syncShadowCap(){
 const cap=clamp(Math.round(TUNE.shadowchg)||1,1,5),old=NIN.shadowCap;
 TUNE.shadowchg=cap;
 if(cap===old)return;
 const count=old===1 ? Number(P.cd[0]<=0) : NIN.shadowStored;
 NIN.shadowStored=clamp(count+Math.max(0,cap-old),0,cap);
 if(heroKey==='nin' && NIN.shadowStored===cap) P.cd[0]=0;
 NIN.shadowCap=cap;
}
function grant(why){refundShadow();NIN.edge=Math.max(NIN.edge,TUNE.edge);banner('險境・'+why,1);play('chargeFull');ring(P.x,P.z,2.2);hud()}
function ninTick(dt){
 if(TUNE.shadowchg>1 && NIN.shadowStored<TUNE.shadowchg && P.cd[0]<=1e-9){
   NIN.shadowStored++;
   P.cd[0]=NIN.shadowStored===TUNE.shadowchg ? 0 : P.cd[0]+TUNE.tcd;
   hud();
 }
 if(NIN.edge>0)NIN.edge-=dt;NIN.dAge+=dt;if(NIN.pflock>0)NIN.pflock-=dt;
 if(TUNE.chg>0){NIN.chg=Math.min(TUNE.chg,NIN.chg+dt/TUNE.chgT);const full=Math.floor(NIN.chg+1e-6),fr=Math.round((NIN.chg-full)*10)*10,key=TUNE.chg+'|'+full+'|'+fr;
  if(key!=NIN.pipKey){NIN.pipKey=key;let h='';for(let i=0;i<TUNE.chg;i++)h+=i<full?'<i class="full"></i>':'<i style="--f:'+(i==full?fr:0)+'%"></i>';dashPips.innerHTML=h;dashPips.classList.toggle('empty',full<1)}}
 if(NIN.inDodge&&!P.dodge){NIN.inDodge=false;if(!NIN.saved&&TUNE.wlock>0)NIN.pflock=TUNE.wlock} // 空翻（什麼都沒閃到）：鎖住完美閃避一段時間
 const t='險境：'+RISK_NAME[NIN.risk]+(NIN.pflock>0?'　空翻，完美閃避鎖定 '+NIN.pflock.toFixed(1):'');if(t!=NIN.hudTxt){NIN.hudTxt=t;ninHudEl.textContent=t}}
// 殘影：把刺客目前的姿勢複製成一個半透明的影子，留在原地淡出
const GH=[];{for(let i=0;i<12;i++){const mat=new T.MeshBasicMaterial({color:0xff5a78,transparent:true,opacity:0,depthWrite:false,fog:false}),pairs=[];
  const cl=src=>{let d;if(src.isMesh){if(src.userData.outline)return null;d=new T.Mesh(src.geometry,mat)}else d=new T.Group();pairs.push([src,d]);for(const c of src.children){const k=cl(c);if(k)d.add(k)}return d};
  const g=cl(HEROES.nin.root);g.visible=false;scene.add(g);GH.push({g,mat,pairs,t:0,life:0})}}
let ghI=0;function ghost(life){const G=GH[ghI++%GH.length];for(const[s,d]of G.pairs){d.position.copy(s.position);d.quaternion.copy(s.quaternion);d.scale.copy(s.scale);d.visible=s.visible}G.t=0;G.life=life;G.mat.opacity=.4;G.g.visible=true}
// 敵人的背：腳下一段弧線標出背刺判定的範圍；玩家站進去而且夠近時變金色
const BK_MAT=[new T.MeshBasicMaterial({color:0x9fe8ff,transparent:true,opacity:.7,depthWrite:false,fog:false,side:T.DoubleSide}),new T.MeshBasicMaterial({color:0xffd23f,transparent:true,opacity:1,depthWrite:false,fog:false,side:T.DoubleSide})];
function backGeo(){const g=new T.RingGeometry(1.12,1.42,28,1,Math.PI-TUNE.arc,TUNE.arc*2);g.rotateX(-Math.PI/2);return g}
function buildMarks(){for(const e of enemies){if(e.bk){e.root.remove(e.bk);e.bk.geometry.dispose()}e.bk=new T.Mesh(backGeo(),BK_MAT[0]);e.bk.position.y=.05;e.bk.visible=false;e.root.add(e.bk)}}
function ninDraw(dt){const nin=heroKey=='nin';
 for(const e of enemies){if(!e.bk)continue;e.bk.visible=nin&&!!TUNE.mark&&!e.dead;if(!e.bk.visible)continue;
  const d=Math.hypot(e.x-P.x,e.z-P.z),ok=d<4.5&&(e.blind>0||NIN.edge>0||Math.abs(angd(Math.atan2(e.z-P.z,e.x-P.x),e.face))<TUNE.arc);e.bk.material=BK_MAT[ok?1:0]}
 // 殺機的畫面回饋：整個畫面偏紅（進出各有一小段漸變），下方中央大倒數
 const on=nin&&NIN.edge>0;NIN.rage=lerp(NIN.rage,on?1:0,Math.min(1,dt*(on?14:5)));if(NIN.rage<.004)NIN.rage=0;GRADE.uniforms.rage.value=NIN.rage;
 if(on!=NIN.boxOn){NIN.boxOn=on;edgeBox.classList.toggle('on',on)}
 if(on){const n=Math.max(0,NIN.edge).toFixed(1);if(n!=NIN.numTxt){NIN.numTxt=n;edgeNum.textContent=n}edgeFill.style.width=clamp(NIN.edge/Math.max(.1,TUNE.edge),0,1)*100+'%'}
 if(nin&&TUNE.ghost){NIN.ghostT-=dt;const a=P.atk;if(NIN.ghostT<=0&&(P.dodge||(NIN.edge>0&&P.moving>.5)||(a&&a.name=='dashstab'&&a.t<a.su+a.ac))){NIN.ghostT=P.dodge?.05:.07;ghost(P.dodge?.24:.3)}}}
// 把 TUNE 套到刺客的打法上，並同步面板
function applyTune(){syncShadowCap();const S=HEROES.nin.style;dashPips.classList.toggle('on',heroKey=='nin'&&TUNE.chg>0);NIN.chg=Math.min(NIN.chg,TUNE.chg);S.speed=TUNE.spd;S.su=TUNE.su;S.rc=TUNE.rc;S.dodge.spd=TUNE.dspd;S.dodge.cd=TUNE.dcd;S.skills[0].cd=TUNE.tcd;S.backArc=TUNE.arc;
}
function setRisk(r){NIN.risk=RISKS.includes(r)?r:'dodge';NIN.edge=0;syncTune()}
function syncTune(){applyTune();for(const b of document.getElementById('riskBar').children)b.setAttribute('aria-pressed',b.dataset.r==NIN.risk);document.getElementById('riskDesc').textContent=RISK_DESC[NIN.risk];
 for(const s of SLIDERS){const el=document.getElementById('tn-'+s[0]);el.value=TUNE[s[0]];el.nextElementSibling.textContent=s[6]?s[6](TUNE[s[0]]):TUNE[s[0]]}
 for(const b of document.getElementById('presetBar').children){const p=PRESETS[b.dataset.p];b.setAttribute('aria-pressed',Object.keys(p).every(n=>n=='name'||TUNE[n]==p[n]))}
 {let cur='';for(const b of document.getElementById('planBar').children){const p=PLANS[b.dataset.p],on=Object.keys(p).every(n=>n=='name'||TUNE[n]==p[n]);b.setAttribute('aria-pressed',on);if(on)cur=PLAN_DESC[b.dataset.p]}document.getElementById('planDesc').textContent=cur||'自訂數值。'}
 document.getElementById('ghostBtn').setAttribute('aria-pressed',!!TUNE.ghost);document.getElementById('markBtn').setAttribute('aria-pressed',!!TUNE.mark)}
function tuneQuery(){const q=['hero=nin','risk='+NIN.risk];for(const k in TUNE_DEF)if(TUNE[k]!=TUNE_DEF[k])q.push(k+'='+TUNE[k]);return'?'+q.join('&')}
const dashPips=document.getElementById('dashPips'),ninHudEl=document.getElementById('ninHud'),edgeBox=document.getElementById('edgeBox'),edgeNum=document.getElementById('edgeNum'),edgeFill=document.getElementById('edgeFill');
{const rb=document.getElementById('riskBar');for(const r of RISKS){const b=document.createElement('button');b.dataset.r=r;b.textContent=RISK_NAME[r];b.onclick=()=>setRisk(r);rb.appendChild(b)}
 for(const k in PLANS){const b=document.createElement('button');b.dataset.p=k;b.textContent=PLANS[k].name;b.onclick=()=>setPlan(k);document.getElementById('planBar').appendChild(b)}
 for(const k in PRESETS){const b=document.createElement('button');b.dataset.p=k;b.textContent='預設：'+PRESETS[k].name;b.onclick=()=>setPreset(k);document.getElementById('presetBar').appendChild(b)}
 for(const s of SLIDERS){const l=document.createElement('label');l.innerHTML=`<span>${s[1]}</span><input type="range" id="tn-${s[0]}" min="${s[2]}" max="${s[3]}" step="${s[4]}"><output></output>`;document.getElementById(s[5]?'slRisk':'slFast').appendChild(l);
  l.querySelector('input').addEventListener('input',ev=>{TUNE[s[0]]=+ev.target.value;if(s[0]=='arc')buildMarks();syncTune()})}
 document.getElementById('ghostBtn').onclick=()=>{TUNE.ghost=TUNE.ghost?0:1;syncTune()};document.getElementById('markBtn').onclick=()=>{TUNE.mark=TUNE.mark?0:1;syncTune()};
 document.getElementById('tuneReset').onclick=()=>{Object.assign(TUNE,TUNE_DEF);buildMarks();syncTune()};
 document.getElementById('tuneCopy').onclick=()=>{const u=location.origin+location.pathname+tuneQuery(),o=document.getElementById('tuneOut');o.textContent=u;try{navigator.clipboard.writeText(u)}catch(e){}};
 const q=new URLSearchParams(location.search);if(PRESETS[q.get('preset')]){const p=PRESETS[q.get('preset')];for(const n in p)if(n!='name')TUNE[n]=p[n]}if(PLANS[q.get('plan')]){const p=PLANS[q.get('plan')];for(const n in p)if(n!='name')TUNE[n]=p[n]}for(const k in TUNE_DEF)if(q.has(k)&&isFinite(+q.get(k)))TUNE[k]=+q.get(k);if(q.has('risk'))NIN.risk=RISKS.includes(q.get('risk'))?q.get('risk'):'dodge'}

// ---------------- 鏢師 ----------------
// 典故：鏢局走鏢、鏢旗、喊鏢「合吾」，以及「鏢」本身（暗器）。核心是「守住一塊地」
Object.assign(M,{});
const flagG=new T.Group();{const pole=mesh(new T.CylinderGeometry(.035,.035,2.6,6),M.bWood,false);pole.position.y=1.3;flagG.add(pole);
 const fs=new T.Shape();fs.moveTo(0,0);fs.lineTo(.9,-.14);fs.lineTo(.6,-.36);fs.lineTo(.88,-.64);fs.lineTo(0,-.6);fs.closePath();const fl=new T.Mesh(new T.ShapeGeometry(fs),M.bFlag);fl.castShadow=true;fl.position.set(0,2.55,0);flagG.add(fl);flagG.userData.fl=fl;
 const zr=new T.RingGeometry(4.05,4.25,48);zr.rotateX(-Math.PI/2);const zm=new T.Mesh(zr,new T.MeshBasicMaterial({color:0xe2b24c,transparent:true,opacity:.7,depthWrite:false,fog:false,side:T.DoubleSide}));zm.position.y=.07;flagG.add(zm);flagG.userData.zone=zm;
 flagG.visible=false;scene.add(flagG)}
function backFlag(v){HEROES.biao.torso.children.forEach(c=>{if(c.material==M.bFlag||(c.userData.mat==M.bWood&&c.parent==HEROES.biao.torso))c.visible=v})}
const inZone=()=>FLAG.on&&Math.hypot(P.x-FLAG.x,P.z-FLAG.z)<4.2;
const DARTS=[];function dart(ang){let d=DARTS.find(q=>!q.on);if(!d){d={m:glow(0xffe9b0,.5,.05,.09,1)};DARTS.push(d)}Object.assign(d,{on:true,x:P.x+Math.cos(ang)*.7,z:P.z+Math.sin(ang)*.7,dx:Math.cos(ang),dz:Math.sin(ang),t:0});d.m.visible=true;d.m.rotation.y=-ang}
Object.assign(MOVES,{darts:{su:.08,ac:.05,rc:.22,chain:.3,reach:0,arc:0,dmg:0,knock:0,maxL:0,poise:0,anim:1,heavy:0,noTrail:1,fn(){for(const o of[-.2,0,.2])dart(P.aim+o);play('swing','light')}}});
HEROES.biao.style={speed:5.3,su:1.3,rc:1.15,armor:1,hv:1.25,heavyStep:1,stride:.85,
 mv:{light:{arc:2.0,dmg:16,poise:18,knock:10},light2:{arc:2.0,dmg:16,poise:18,knock:10},finisher:{arc:2.2,dmg:30,poise:40,knock:18},charged:{arc:2.6,dmg:42,poise:65,knock:24}},
 pickMove(kind){return kind=='charged'&&P.tier==1?'darts':null},
 onDodge(){P.guard=.55;P.guardAge=0;P.dodgeCd=.85;P.atk=null;play('armor');return true}, // 鏢師不閃，改成架擋
 onContact(e){if(P.guard<=0||Math.abs(angd(Math.atan2(e.z-P.z,e.x-P.x),P.aim))>1.75)return false;const a=Math.atan2(e.z-P.z,e.x-P.x);if(attacker==e)attacker=null;
  if(P.guardAge<.2){e.state='idle';e.stun=1.8;e.broken=1.8;e.poise=0;e.vx=Math.cos(a)*15;e.vz=Math.sin(a)*15;e.vy=5.5;e.flash=.12;P.guard=0;P.dodgeCd=.2;P.qi=Math.min(100,P.qi+20);slowmo=.3;trauma=Math.min(1,trauma+.5);banner('鐵壁',1);play('perfect');play('heavy');ring(P.x,P.z,2);hitLight.position.set(P.x,1.4,P.z);hitLight.intensity=2*hitScale;hud()}
  else{P.hp-=3;e.state='recover';e.stT=1;e.vx=Math.cos(a)*7;e.vz=Math.sin(a)*7;trauma=Math.min(1,trauma+.25);banner('架擋');play('armor');P.flashT=.05;hud()}return true},
 armorNow(){return!!P.sweep||(inZone()&&!!P.atk)},dmgTaken(){return inZone()?.5:1},
 skills:[{name:'震地',cd:6,use(){beginMove('slam',0)}},
  {name:'插旗',cd:14,use(){Object.assign(FLAG,{on:true,x:P.x,z:P.z,t:9});flagG.position.set(P.x,0,P.z);flagG.visible=true;backFlag(false);P.atk=null;banner('合吾！',1);play('heavy');ring(P.x,P.z,5);trauma=Math.min(1,trauma+.5);
   for(const e of enemies)if(!e.dead&&Math.hypot(e.x-P.x,e.z-P.z)<6){if(e.state=='windup'||e.state=='lunge'){e.state='idle';if(attacker==e)attacker=null}e.stun=.9;e.tauntT=9;e.flash=.1;const a=Math.atan2(e.z-P.z,e.x-P.x);e.vx+=Math.cos(a)*5;e.vz+=Math.sin(a)*5}}}],
 ult:{name:'橫掃千軍',use(){P.sweep={t:1.5,next:.05};P.atk=null;P.lock=1.5;P.lockSpd=3.2;banner('橫掃千軍',1);play('windup')}},
 tick(dt){if(inZone()&&P.hp<100){P.hp=Math.min(100,P.hp+6*dt)}
  const s=P.sweep;if(!s)return;s.t-=dt;s.next-=dt;P.spinX-=dt*15;P.lock=Math.max(P.lock,.05);
  if(s.t<=0){P.sweep=null;P.spinX=0;P.lock=.3;P.lockSpd=0;hitCircle(P.x,P.z,4*H.reach,{dmg:36,knock:20,poise:90,heavy:2,name:'sweepEnd'},{noQi:true});ring(P.x,P.z,5);trauma=1;play('heavy',1);return}
  if(s.next<=0){s.next=.2;hitCircle(P.x,P.z,3.4*H.reach,{dmg:11,knock:3,poise:16,heavy:0,name:'sweep'},{noQi:true});ring(P.x,P.z,3.2,.6);play('swing','finisher')}},
 pose(o,a){if(P.guard>0){o.yaw=1.5;o.pitch=.08;o.ky*=.92;o.kx*=1.06;o.lean=-.05;o.stepB=.3}if(P.sweep){o.yaw=0;o.pitch=-.05;o.ky*=.95;o.lean=.1}},
 lore:'鏢局替人押送財貨，鏢旗就是招牌，走鏢時喊「合吾」是亮明身分、先禮後兵。「鏢」字本身也是暗器。',
 kit:['<b>架擋（取代閃避）</b>：鏢師不翻滾。按閃避鍵舉桿擋住正面的衝撞。在被撞到前 0.2 秒內才按，觸發<b>「鐵壁」</b>：把對方彈飛、直接破韌。','<b>霸體</b>：重擊和技能前搖中被打不會中斷。','<b>蓄力</b>：短蓄（聽到第一聲提示就放）是<b>擲鏢</b>，扇形丟出三支；滿蓄是大橫掃。','<b>技能一・震地</b>：砸地震飛周圍一圈。','<b>技能二・插旗</b>：把鏢旗插在地上並喊「合吾」，打斷並嘲諷周圍敵人，牠們會改去撞旗子。九秒內你站在旗圈裡：受傷減半、持續回血、所有攻擊都有霸體，圈內敵人變慢。','<b>奧義・橫掃千軍</b>：持桿旋轉一秒半，邊走邊掃，最後一下把所有人震飛。']};
const DEF_SKILLS=HEROES.ronin.style;
for(const k of['xia','chi','adv'])HEROES[k].style=Object.assign({},DEF_SKILLS,{kit:['和浪人同一套打法（納刀拔刀、看破、燕返、一閃），只是外型不同，留著對照用。'],lore:''});

// ---------------- 場上物件的更新 ----------------
function resetKits(){swHome();FLAG.on=false;flagG.visible=false;backFlag(true);SMOKE.on=false;smokeM.visible=false;RAIN.t=0;RAIN.drops.forEach(d=>{d.on=false;d.m.visible=false});DARTS.forEach(d=>{d.on=false;d.m.visible=false});
 LAT.length=0;Object.assign(P,{chain:null,sweep:null,lock:0,invuln:0,guard:0,spinX:0,sheathed:false,idleT:0,ultPose:0,parry:0,atk:null,combo:0});P.cd[0]=P.cd[1]=0;NIN.shadowStored=TUNE.shadowchg;for(const e of enemies){e.blind=0;e.tauntT=0;e.mark=0}}
function updateKits(dt){
 for(let i=LAT.length-1;i>=0;i--){LAT[i].t-=dt;if(LAT[i].t<=0){const f=LAT[i].fn;LAT.splice(i,1);f()}}
 if(P.ultPose>0)P.ultPose-=dt;
 for(const g of GH){if(!g.g.visible)continue;g.t+=dt;if(g.t>=g.life){g.g.visible=false;continue}g.mat.opacity=.4*(1-g.t/g.life)}
 // 飛劍
 if(SW.out){SW.t+=dt;const dP=Math.hypot(P.x-SW.x,P.z-SW.z);
  if(SW.mode=='fly'){const st=18*dt;SW.x+=SW.dx*st;SW.z+=SW.dz*st;SW.dist+=st;SW.spin+=dt*30;if(SW.dist>=SW.maxD||Math.hypot(SW.x,SW.z/.8)>ARENA){SW.mode='hover';SW.t=0}}
  else if(SW.mode=='hover'){SW.spin+=dt*(3+SW.flash*40);const tg=nearest(SW.x,SW.z,4);if(tg){const dx=tg.x-SW.x,dz=tg.z-SW.z,d=Math.hypot(dx,dz);if(d>1.1){SW.x+=dx/d*2.6*dt;SW.z+=dz/d*2.6*dt}}if(SW.t>10||dP>14){SW.mode='ret';SW.hit.clear()}}
  else{const d=dP||1;SW.dx=(P.x-SW.x)/d;SW.dz=(P.z-SW.z)/d;SW.x+=SW.dx*22*dt;SW.z+=SW.dz*22*dt;SW.spin+=dt*30;if(dP<1){swHome();play('sheath')}}
  SW.flash*=Math.exp(-dt*8);
  if(SW.out){if(SW.mode!='hover')for(const e of enemies){if(e.dead||SW.hit.has(e))continue;if(Math.hypot(e.x-SW.x,e.z-SW.z)<1.2*(e.elite?1.25:1)){SW.hit.add(e);strike(e,PROJ.fly,Math.atan2(SW.dz,SW.dx),{remote:true})}}
   SW.mesh.position.set(SW.x,1.05+Math.sin(SW.t*4)*.08,SW.z);SW.mesh.rotation.y=SW.spin;const s=1+SW.flash*.8;SW.mesh.scale.set(1.5*s,.07,.14*s)}}
 // 劍雨
 if(RAIN.t>0){RAIN.t-=dt;RAIN.next-=dt;if(RAIN.next<=0){RAIN.next=.1;const d=RAIN.drops.find(q=>!q.on);if(d){const pool=enemies.filter(e=>!e.dead&&Math.hypot(e.x-P.x,e.z-P.z)<10),tg=pool[(Math.random()*pool.length)|0];
    d.on=true;d.t=0;d.x=tg?tg.x+(Math.random()-.5)*.8:P.x+(Math.random()-.5)*9;d.z=tg?tg.z+(Math.random()-.5)*.8:P.z+(Math.random()-.5)*7;d.m.visible=true}}
  if(RAIN.t<=0){hitCircle(P.x,P.z,5.5,{dmg:24,knock:16,poise:60,heavy:2,name:'rainEnd'},{remote:true,noQi:true});ring(P.x,P.z,5.5);trauma=Math.min(1,trauma+.6);play('heavy',1)}}
 for(const d of RAIN.drops){if(!d.on)continue;d.t+=dt;const q=d.t/.14;d.m.position.set(d.x,Math.max(1.3,7-q*5.7),d.z);if(q>=1){d.on=false;d.m.visible=false;hitCircle(d.x,d.z,1.3,{dmg:8,knock:3,poise:10,heavy:0,name:'rain'},{remote:true,noQi:true});ring(d.x,d.z,1,.9)}}
 // 煙幕
 if(SMOKE.on){SMOKE.t-=dt;const q=clamp(SMOKE.t/4.5,0,1),r=3.8*(1-Math.pow(q,8)*.6);smokeM.visible=true;smokeM.position.set(SMOKE.x,0,SMOKE.z);smokeM.scale.set(r,1.5+Math.sin(P.time*3)*.15,r);smokeM.material.opacity=.6*Math.min(1,SMOKE.t*1.5);
  if(Math.random()<dt*14){const a=Math.random()*TAU,rr=Math.random()*3.4;dust(SMOKE.x+Math.cos(a)*rr,SMOKE.z+Math.sin(a)*rr,Math.cos(a)*.4,Math.sin(a)*.4)}
  if(SMOKE.t<=0){SMOKE.on=false;smokeM.visible=false}}
 // 鏢旗
 if(FLAG.on){FLAG.t-=dt;flagG.userData.fl.rotation.y=Math.sin(P.time*5)*.25;flagG.userData.zone.material.opacity=(.45+.25*Math.sin(P.time*4))*Math.min(1,FLAG.t);
  for(const e of enemies)if(!e.dead&&Math.hypot(e.x-FLAG.x,e.z-FLAG.z)<4.2)e.slow=.15;
  if(FLAG.t<=0){FLAG.on=false;flagG.visible=false;if(heroKey=='biao')backFlag(true);ring(FLAG.x,FLAG.z,2)}}
 // 飛鏢
 for(const d of DARTS){if(!d.on)continue;d.t+=dt;d.x+=d.dx*23*dt;d.z+=d.dz*23*dt;d.m.position.set(d.x,1,d.z);let hit=false;
  for(const e of enemies){if(e.dead)continue;if(Math.hypot(e.x-d.x,e.z-d.z)<.95*(e.elite?1.25:1)){strike(e,{dmg:9,knock:5,poise:12,heavy:0,name:'dart'},Math.atan2(d.dz,d.dx),{remote:true});hit=true;break}}
  if(hit||d.t>.42){d.on=false;d.m.visible=false}}
}

// ---------------- 外觀 ----------------
const BASEC={cloth:0x4a5694,clothDark:0x2f3560,mask:0xefe3c4,horn:0xd9c08a,scarf:0xd42a36,hilt:0xb98a3c,stone:0x8e8b84,stoneDark:0x5f5d58,eBody:0x7d7a6a,eShell:0x4a4840,eHorn:0xe8dcc0,grass:0x5f8f4e,eye:0xff4a2a,eEye:0xffd23f,lamp:0xffb347};
const LOOKS=[
 {name:'暮色庭院',desc:'卡通渲染加黑描邊，夕陽暖光對冷色補光，石燈是真的光源。',
  bg:0x2a2338,fog:[34,62],tex:'stone',gcol:0xffffff,hemi:[0x7f8fe8,0x2a1f24,.42],sun:[0xffa868,.8,[-14,18,9]],rim:[0x7fc0ff,.7],lamp:2.4,bloom:[.6,.55,.82],out:[.035,0x121216],trail:[1,.92,.75],fly:0xffd27a,grade:[1.1,1.08,.5,0],c:{}},
 {name:'水墨',desc:'宣紙色地面、墨色角色，後製把畫面去色、只留朱紅。沒有真正的筆觸，比較像「墨色卡通」。',
  bg:0xe9e1cf,fog:[30,58],tex:'paper',gcol:0xcfc7b5,hemi:[0xffffff,0xd8cfbb,.8],sun:[0xfff6e6,.4,[-10,22,10]],rim:[0xffffff,.2],lamp:0,bloom:[.25,.4,.9],out:[.055,0x14110e],trail:[.12,.1,.09],solid:0x14110e,grade:[.15,1.1,.25,1],
  c:{cloth:0x2a2622,clothDark:0x181512,mask:0xf3ecdc,horn:0x5a544b,scarf:0xbf3a2b,hilt:0x1c1915,stone:0x8a857b,stoneDark:0x55514a,eBody:0x4a463f,eShell:0x1c1915,eHorn:0x8a8478,grass:0x3c3833,eye:0xbf3a2b,eEye:0xbf3a2b,lamp:0xbf3a2b}},
 {name:'逆光剪影',desc:'主光從鏡頭對面打過來，角色幾乎全黑、只剩邊光，刀光是畫面最亮的東西。',
  bg:0xf08a4b,fog:[26,52],tex:'stone',gcol:0xffc79a,hemi:[0xff9a5a,0x40142a,.5],sun:[0xffd9a0,2.6,[4,12,-22]],rim:[0xffb36b,1.1],lamp:.5,bloom:[.8,.8,.8],out:[0,0x0b0709],trail:[1,.95,.85],fly:0xffe0a0,grade:[1.1,1.1,.6,0],
  c:{cloth:0x0e0a0c,clothDark:0x0b0709,mask:0x1a1214,horn:0x0b0709,scarf:0x5a0f18,hilt:0x0b0709,stone:0x1a1216,stoneDark:0x120c10,eBody:0x0e0a0c,eShell:0x0b0709,eHorn:0x0b0709,grass:0x120c10,eye:0xff7a2f,eEye:0xffcf5a}},
 {name:'月夜寒霜',desc:'雪地加冷藍月光，石燈的暖光變成唯一的暖色。冷暖對比強，敵人在雪地上很好認。',
  bg:0x0f1a33,fog:[28,58],tex:'snow',gcol:0x7386c2,hemi:[0x6f8fff,0x1a2440,.42],sun:[0xaac4ff,.55,[10,20,6]],rim:[0xffffff,.4],lamp:.9,bloom:[.7,.6,.8],out:[.03,0x0a1020],trail:[.8,.9,1],fly:0xffffff,grade:[1.05,1.1,.55,0],tint:[.95,1,1.08],
  c:{cloth:0x2a3350,clothDark:0x1a2038,mask:0xf4f6ff,horn:0xc8d4ee,scarf:0xe03a48,stone:0x8a94ad,stoneDark:0x5a647e,eBody:0x7f8cab,eShell:0x4a5674,eHorn:0xffffff,grass:0xdfe8ff,eEye:0x8fe8ff}},
 {name:'幽冥鬼火',desc:'近乎全黑，光源只有青綠鬼火和發光的眼睛，霧很重。壓迫感最強，但暗處的東西看不清楚。',
  bg:0x050a0c,fog:[18,44],tex:'stone',gcol:0xc8f0e6,hemi:[0x2f8a80,0x0a1416,.8],sun:[0x4fd0b8,.7,[-8,18,10]],rim:[0x39ffb0,.6],lamp:3.2,lampCol:0x3dffb0,bloom:[1.1,.8,.6],out:[.03,0x020405],trail:[.5,1,.8],fly:0x5dffc0,grade:[1.15,1.15,.9,0],
  c:{cloth:0x1c2a2e,clothDark:0x10191c,mask:0xd8efe6,horn:0x8fb5a8,scarf:0xb01e3a,stone:0x3a4a48,stoneDark:0x243030,eBody:0x2c3a38,eShell:0x161f1e,eHorn:0x9fd8c4,grass:0x1f4a3c,eye:0x39ffb0,eEye:0x39ffb0,lamp:0x7dffc8}},
 {name:'赤焰煉獄',desc:'黑岩地面裂縫透出熔岩光，整個場景被從下往上照紅。最有魔王關的感覺。',
  bg:0x1a0503,fog:[22,50],tex:'lava',gemis:1.5,gcol:0xd0a898,hemi:[0xff6a3a,0x2a0a06,.8],sun:[0xff8a4a,.9,[-10,16,8]],rim:[0xff3a1a,.8],lamp:2,lampCol:0xff5a1a,bloom:[1,.7,.62],out:[.035,0x0a0202],trail:[1,.7,.4],fly:0xff6a2a,grade:[1.15,1.15,.7,0],
  c:{cloth:0x2a2226,clothDark:0x171214,mask:0xf0d9b8,horn:0x8a2a1a,scarf:0xff4a1a,stone:0x3a2e2e,stoneDark:0x221a1a,eBody:0x3a2a26,eShell:0x1a1210,eHorn:0xff8a3a,grass:0x2a1a14,eye:0xffb02a,eEye:0xff5a1a,lamp:0xff7a2a}},
 {name:'金秋古寺',desc:'午後金色斜陽、長影子、暖色調，主角換成絳紅袍配金綾。最明亮、最不壓迫的一版。',
  bg:0xe6b877,fog:[34,64],tex:'stone',gcol:0xffe9c4,hemi:[0xfff0cc,0x8a5a30,1.25],sun:[0xffd08a,1.7,[-16,14,6]],rim:[0xfff0d0,.3],lamp:.3,bloom:[.35,.6,.9],out:[.035,0x2a1a10],trail:[1,.95,.8],fly:0xffb040,grade:[1.15,1.05,.4,0],tint:[1.05,1,.92],
  c:{cloth:0x7a2e2a,clothDark:0x4a1c1a,mask:0xf6ead0,horn:0xc9a55a,scarf:0xf2a51e,stone:0xb09a80,stoneDark:0x7d6a55,eBody:0x8a7a55,eShell:0x5a4a30,eHorn:0xf0e0c0,grass:0xd8862a,eye:0x2a1a10,eEye:0xfff0a0,lamp:0xffc060}},
 {name:'敦煌彩繪',desc:'壁畫的礦物色：赭石地、石青袍、朱砂綾、石綠敵人，平光少陰影。最有東方神話辨識度，也最不像一般遊戲。',
  bg:0xc9a36a,fog:[40,70],tex:'paper',gcol:0xd9a860,hemi:[0xffffff,0xb08850,.95],sun:[0xfff2dc,.45,[-8,22,10]],rim:[0xffffff,.15],lamp:0,bloom:[.15,.4,.95],out:[.05,0x3a2414],trail:[1,1,1],solid:0xfff6e0,grade:[1.2,1.05,.3,0],
  c:{cloth:0x1f8a8a,clothDark:0x14585c,mask:0xf4e6c8,horn:0xd8b040,scarf:0xc8402a,stone:0xb8623a,stoneDark:0x8a4428,eBody:0x3a6a4a,eShell:0x23442f,eHorn:0xf0d890,grass:0x4a7a4a,eye:0x3a2414,eEye:0xf0c030,lamp:0xd8b040}},
 {name:'墨黑赤',desc:'後製把整個畫面變成高反差黑白，只保留紅色：綾巾、眼睛。風格最強烈，資訊全靠明暗和紅色傳達。',
  bg:0x0a0a0c,fog:[26,54],tex:'stone',gcol:0xffffff,hemi:[0xffffff,0x202020,.3],sun:[0xffffff,1.25,[-14,16,4]],rim:[0xffffff,.8],lamp:.35,lampCol:0xffffff,bloom:[.6,.5,.8],out:[.03,0x000000],trail:[1,1,1],fly:0xffffff,grade:[0,1.35,.8,1],
  c:{scarf:0xff1a2a,eye:0xff1a2a,eEye:0xffffff,lamp:0xffffff}},
 {name:'清新像素',desc:'照你給的 05 設計稿做：主角換成黑髮、紅領巾、米色披風的旅人。整個畫面先用三分之一解析度繪製，再限色、抖色、放大，所以每一格都是真的像素，光影和陰影仍是即時算的。',
  bg:0x86c06a,fog:[40,72],tex:'meadow',gcol:0xd89a70,hemi:[0xdfe8ff,0x5a7a4a,.5],sun:[0xfff2d0,.6,[-12,20,8]],rim:[0xffffff,.15],lamp:.4,zoom:1.5,bloom:[.2,.4,.95],out:[.055,0x1b1420],trail:[1,1,.9],fly:0xffffff,grade:[1.15,1.05,.2,0],post:9,pixel:3,hero:'adv',
  c:{stone:0x9aa3a8,stoneDark:0x6a747c,eBody:0x8a8f7a,eShell:0x5f7a4a,eHorn:0xf0e6c8,grass:0x3f7a30}},
];
const lookBar=document.getElementById('lookBar'),info=document.getElementById('info');
LOOKS.forEach((l,i)=>{const b=document.createElement('button');b.id='look-'+i;b.textContent=`${(i+1)%10} ${l.name}`;b.onclick=()=>setLook(i);lookBar.appendChild(b)});
function setLook(i){look=i;const L=LOOKS[i],solid=L.solid!=null;cam.zoom=L.zoom||1;resize();[...lookBar.children].forEach((b,k)=>b.setAttribute('aria-pressed',k==i));
 scene.background=new T.Color(L.bg);scene.fog.color.setHex(L.bg);scene.fog.near=L.fog[0];scene.fog.far=L.fog[1];
 M.ground.map=TEX[L.tex];M.ground.color.setHex(L.gcol);M.ground.emissiveIntensity=L.gemis||0;M.ground.needsUpdate=true;
 hemi.color.setHex(L.hemi[0]);hemi.groundColor.setHex(L.hemi[1]);hemi.intensity=L.hemi[2];
 sun.color.setHex(L.sun[0]);sun.intensity=L.sun[1];sunOff.set(...L.sun[2]);rim.color.setHex(L.rim[0]);rim.intensity=L.rim[1];
 lampLights.forEach(l=>{l.intensity=L.lamp;l.color.setHex(L.lampCol||0xffa858)});bloom.strength=L.bloom[0];bloom.radius=L.bloom[1];bloom.threshold=L.bloom[2];
 OUT.uniforms.t.value=L.out[0];OUT.uniforms.c.value.setHex(L.out[1]);OUT.visible=L.out[0]>0;trailColor.setRGB(...L.trail);
 const bl=solid?T.NormalBlending:T.AdditiveBlending;
 TR.mesh.material.blending=bl;TR.mesh.material.vertexColors=!solid;TR.mesh.material.color.setHex(solid?L.solid:0xffffff);TR.mesh.material.opacity=solid?.55:1;TR.mesh.material.needsUpdate=true;
 sparkTint=solid?[L.solid,(L.c.scarf||BASEC.scarf),L.solid]:[0xffe0a0,0xffffff,0xff9a4a];for(const s of sparks){s.m.material.blending=bl;s.m.material.needsUpdate=true}
 for(const r of rings){r.m.material.blending=bl;r.m.material.color.setHex(solid?L.solid:0xffd9a0);r.m.material.needsUpdate=true}
 flies.visible=L.fly!=null;if(L.fly!=null)flies.material.color.setHex(L.fly);
 hitScale=solid?.2:1;
 const C=Object.assign({},BASEC,L.c);for(const k in C)M[k].color.setHex(C[k]);
 const g=L.grade,t=L.tint||[1,1,1];GRADE.uniforms.sat.value=g[0];GRADE.uniforms.con.value=g[1];GRADE.uniforms.vig.value=g[2];GRADE.uniforms.keep.value=g[3];GRADE.uniforms.post.value=L.post||0;GRADE.uniforms.tint.value.set(t[0],t[1],t[2]);
 info.innerHTML=`<b>${L.name}</b>：${L.desc}`;
}
// ---------------- 畫面資訊、觸控、主迴圈 ----------------
const $=id=>document.getElementById(id),hpFill=$('hpFill'),killsEl=$('kills'),bannerEl=$('banner'),touchEl=$('touch');
const skBtn=[$('bSk0'),$('bSk1'),$('bUlt')],skHud=$('skill'),qiFill=$('qiFill');
function hud(){hpFill.style.width=clamp(P.hp,0,100)+'%';killsEl.textContent='擊倒 '+kills;const S=ST(),ks=S.skills||[];qiFill.style.width=P.qi+'%';qiFill.parentNode.classList.toggle('full',P.qi>=100);
 let txt='';ks.forEach((k,i)=>{const cd=i===0&&heroKey==="nin"&&shadowStock()>0 ? 0 : Math.max(0,P.cd[i]);txt+=(i?'　':'')+k.name+(cd>0?' '+Math.ceil(cd):' ●');skBtn[i].textContent=cd>0?Math.ceil(cd):k.name;skBtn[i].classList.toggle('cd',cd>0)});
 skHud.textContent=txt;skBtn[2].textContent=S.ult?S.ult.name:'';skBtn[2].classList.toggle('cd',P.qi<100)}
function heroChanged(){resetKits();NIN.chg=TUNE.chg;NIN.pipKey='';NIN.edge=0;NIN.pflock=0;NIN.inDodge=false;document.getElementById('ninLab').classList.toggle('on',heroKey=='nin');ninHudEl.textContent=NIN.hudTxt='';syncTune();const S=ST();$('kit').innerHTML='<h3>'+HERO_NAMES[heroKey]+'</h3>'+(S.lore?'<p class="note">典故：'+S.lore+'</p>':'')+'<ul>'+(S.kit||DEF_KIT).map(x=>'<li>'+x+'</li>').join('')+'</ul>';hud()}
let banT=0,banP=0;function banner(t,p=0){const now=performance.now();if(p<banP&&now-banT<700)return;banP=p;banT=now;bannerEl.textContent=t;bannerEl.classList.remove('on');void bannerEl.offsetWidth;bannerEl.classList.add('on')}
function showTouch(on){touchEl.classList.toggle('on',on);$('touchBtn').setAttribute('aria-pressed',on)}
$('touchBtn').onclick=()=>showTouch(!touchEl.classList.contains('on'));
$('sndBtn').onclick=()=>{toggleSound();$('sndBtn').setAttribute('aria-pressed',soundOn)};
function setQuality(low){LOWQ=low;bloom.enabled=!low;sun.shadow.mapSize.set(low?1024:2048,low?1024:2048);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}$('qBtn').setAttribute('aria-pressed',low);resize()}
$('qBtn').onclick=()=>setQuality(!LOWQ);
$('heroBtn').onclick=()=>nextHero();
// 方向鍵：手指相對圓心的角度，貼齊八方向
const pad=$('pad'),nub=$('nub');let padId=null;
function padMove(ev){const r=pad.getBoundingClientRect(),dx=ev.clientX-(r.left+r.width/2),dy=ev.clientY-(r.top+r.height/2),d=Math.hypot(dx,dy);
 if(d<12){touchDir=null;nub.style.transform='';return}const a=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*(Math.PI/4);touchDir={x:Math.cos(a),z:Math.sin(a)};
 const m=Math.min(d,46);nub.style.transform=`translate(${Math.cos(a)*m}px,${Math.sin(a)*m}px)`}
function padEnd(ev){if(ev.pointerId!=padId)return;padId=null;touchDir=null;nub.style.transform=''}
pad.addEventListener('pointerdown',ev=>{ev.preventDefault();ensureAudio();padId=ev.pointerId;try{pad.setPointerCapture(padId)}catch(e){}padMove(ev)});
pad.addEventListener('pointermove',ev=>{if(ev.pointerId==padId)padMove(ev)});pad.addEventListener('pointerup',padEnd);pad.addEventListener('pointercancel',padEnd);
function tbtn(el,down,up){let id=null;const end=ev=>{if(ev.pointerId!=id)return;id=null;el.classList.remove('down');up&&up()};
 el.addEventListener('pointerdown',ev=>{ev.preventDefault();id=ev.pointerId;try{el.setPointerCapture(id)}catch(e){}el.classList.add('down');down()});
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);el.addEventListener('contextmenu',ev=>ev.preventDefault())}
tbtn($('bAtk'),()=>attackDown(null),attackUp);tbtn($('bDodge'),dodgeDown);tbtn(skBtn[0],()=>skillDown(0));tbtn(skBtn[1],()=>skillDown(1));tbtn(skBtn[2],()=>skillDown('ult'));
addEventListener('touchstart',()=>{if(!touchEl.dataset.auto){touchEl.dataset.auto=1;showTouch(true)}},{passive:true});

const QP=new URLSearchParams(location.search);buildMarks();setHero(HERO_NAMES[QP.get('hero')]?QP.get('hero'):'nin');setLook(clamp((+QP.get('look')||1)-1,0,LOOKS.length-1));
heroChanged();setQuality(QP.has('low')?QP.get('low')!='0':LOWQ);if(LOWQ||QP.has('touch'))showTouch(true);hud();
window.__demo=kind=>{P.x=-1;P.z=.5;P.aim=0;const e=enemies[0];resetEnemy(e,1.3,.6,false);enemies.forEach(o=>o.cd=99);P.combo=kind;buffer=.32;bufKind='combo';bufAim=0};
let last=performance.now(),fpsN=0,fpsT=0;const fpsEl=$('fps');
window.__step=dt=>{update(dt);pose(dt);composer.render()};
function loop(now){const dt=Math.min(.033,(now-last)/1000);fpsN++;fpsT+=now-last;last=now;if(fpsT>=500){fpsEl.textContent=Math.round(fpsN*1000/fpsT)+' FPS';fpsN=0;fpsT=0}
 if(!window.__manual){update(dt);pose(dt);composer.render()}requestAnimationFrame(loop)}
requestAnimationFrame(loop);
