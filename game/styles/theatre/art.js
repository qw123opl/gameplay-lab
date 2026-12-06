// Articulated translucent-leather figures. Each block is one original painted pattern on one atlas.
Workshop.install(()=>{
  const {floor,path,circle,clearMeshes}=Workshop,parts=[],sheets=new Map();
  const ink='#241c36',cream='#ffe6ab',gold='#e9ab49',red='#d64d54',jade='#5dcba9',blue='#356989',wine='#8b3656';
  const cv=document.createElement('canvas');cv.width=1024;cv.height=768;const g=cv.getContext('2d');
  function tile(key,draw){
    const i=sheets.size,x=(i%4)*256,y=Math.floor(i/4)*256;sheets.set(key,[x,y]);
    g.save();g.translate(x,y);g.scale(2,2);g.lineJoin='round';g.lineCap='round';
    g.beginPath();g.rect(0,0,128,128);g.clip();draw();g.restore();
  }
  function dye(d,fill,line=ink,w=2){
    const p=new Path2D(d);if(fill){g.fillStyle=fill;g.fill(p)}if(line){g.strokeStyle=line;g.lineWidth=w;g.stroke(p)}
  }
  function dot(x,y,r,c){g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=c;g.fill()}
  function punch(x,y,r){g.save();g.globalCompositeOperation='destination-out';dot(x,y,r,'#000');g.restore()}
  function flower(x,y,r){
    g.save();g.translate(x,y);
    for(let i=0;i<6;i++){g.rotate(TAU/6);g.beginPath();g.ellipse(0,-r*.62,r*.19,r*.39,0,0,TAU);g.fillStyle=cream;g.fill()}
    dot(0,0,r*.24,red);g.restore();
  }
  tile('mask',()=>{
    dye('M25 102 Q17 78 33 52 Q30 18 67 24 Q88 12 100 41 L95 53 L111 57 L101 65 L104 74 L94 80 Q95 99 75 103 L65 119 L49 110 L50 93 Z',cream);
    dye('M28 91 Q8 68 26 41 Q24 18 52 14 Q89 6 100 40 L83 46 L70 41 L62 57 L46 59 L43 75 Z',jade);
    dye('M21 77 Q37 71 36 52 Q53 29 91 39 L99 44 Q77 43 63 56 L53 75 L49 99 L38 112 L33 88 L25 96 Z',wine);
    dye('M64 61 Q76 48 96 51 L102 55 L88 58 L77 70 L64 73 L74 65 Z',ink,null);
    dye('M79 61 Q89 54 97 59 Q91 66 82 66 Z','#fff7d7',null);dot(91,60,2.5,ink);
    dye('M97 76 L101 73 L92 72 L83 76 Z',red,null);
    dye('M53 76 Q66 58 72 62 L66 79 L81 71 Q77 88 59 98 Z',red);
    dye('M51 37 Q67 23 87 34',null,gold,4);flower(42,50,10);
    for(let i=0;i<7;i++)dot(29+i*5,36-Math.sin(i*.47)*11,2,cream);
    dot(51,92,6,gold);punch(51,92,2);
  });
  tile('crest',()=>{
    dye('M105 111 Q82 46 20 54 Q40 29 69 47 Q47 20 7 23 Q49 0 80 31 Q107 43 115 109 Z',red);
    dye('M99 106 Q73 65 31 69 Q49 53 70 61 Q48 41 22 42 Q73 30 91 65 Z',jade);
    dye('M105 102 Q86 38 30 24',null,cream,2.7);
    for(let i=0;i<7;i++){const x=38+i*8,y=26+i*i*.95;dot(x,y,2.2,gold)}
  });
  tile('coat',()=>{
    dye('M46 6 Q65 20 82 10 L106 35 L89 64 L107 104 L76 115 L57 104 L40 120 L12 108 L34 65 L23 38 Z',red);
    dye('M39 22 L58 33 L83 17 L91 26 L60 54 Z',cream);
    dye('M34 28 L48 31 L62 61 L83 37 L98 39 L81 87 L44 90 Z',jade);
    dye('M38 77 L85 70 L89 81 L38 90 Z',gold);flower(59,59,13);
    dye('M36 93 L49 89 L37 109 L24 109 Z M59 87 L70 86 L65 105 L55 100 Z M81 86 L96 102 L81 105 Z',blue,gold,1.6);
    for(let i=0;i<7;i++)punch(28+i*9,100-Math.sin(i*.52)*8,1.7);
  });
  tile('arm',()=>{
    dye('M10 47 Q18 23 38 47 L63 65 L93 48 L104 58 L74 80 L63 84 L36 70 L20 87 L11 76 Z',jade);
    dye('M12 48 Q22 32 40 48 L48 56 L28 72 L12 67 Z',red);flower(27,53,9);
    dye('M50 64 L60 56 L70 68 L91 51 L99 59 L70 81 Z',wine);
    dot(64,72,5,gold);punch(64,72,1.8);
    dye('M90 51 L102 43 L115 45 L115 52 L102 62 L95 61 Z',cream);
  });
  tile('blade',()=>{
    dye('M8 67 L42 58 L48 67 L12 79 Z',wine);
    dye('M39 48 L46 47 L58 73 L48 76 Z',gold);
    dye('M46 57 Q75 59 115 23 Q103 56 81 65 L52 66 Z','#e6fff2');
    dye('M55 65 Q83 57 107 35 Q88 60 72 64 Z',jade,null);
  });
  tile('leg',()=>{
    dye('M36 6 Q52 1 68 15 L65 51 L85 91 L88 101 Q107 97 114 85 Q119 108 103 116 L72 117 L67 99 L50 72 L39 56 Z',blue);
    dye('M38 13 L63 19 L57 52 L46 53 Z',wine);dot(56,60,7,gold);punch(56,60,2.5);
    dye('M62 78 L76 71 L87 91 L71 97 Z',jade);
    dye('M69 101 Q90 111 113 91 Q115 110 100 115 L72 115 Z',ink,gold,2);
  });
  tile('mane',()=>{
    dye('M5 75 Q15 59 27 60 L17 43 L38 48 L30 25 L48 34 L52 14 L68 31 L83 11 L87 34 L108 23 L104 46 L123 38 L111 63 L126 67 L111 80 L115 100 L96 97 L87 118 L74 104 L57 117 L49 102 L28 105 L31 88 Z',wine);
    dye('M29 72 Q39 36 72 36 Q110 26 108 72 Q100 101 67 103 Q41 101 29 72 Z',jade);
    for(let i=0;i<9;i++){let a=i*TAU/9;flower(69+Math.cos(a)*34,70+Math.sin(a)*26,6)}
  });
  tile('lion',()=>{
    dye('M14 99 Q6 63 28 43 L25 17 L46 29 Q69 20 92 37 L109 26 L103 49 L111 63 L125 71 L122 83 L112 87 Q121 103 99 108 L76 102 L57 115 L33 107 Z',gold);
    dye('M19 89 Q14 51 50 36 Q75 24 92 43 L87 54 Q60 39 44 61 L41 87 L57 98 L41 104 Z',red);
    dye('M53 58 Q77 29 96 53 L104 57 Q85 49 71 66 L58 68 Z',ink);
    dye('M64 63 Q80 44 96 57 Q90 75 70 74 Z',cream);dot(83,59,6,ink);dot(85,56,2.1,'#fff');
    dye('M90 68 Q112 56 123 72 L120 78 L104 78 L101 85 L93 82 Z',jade);
    dye('M66 84 Q86 94 113 83 Q108 103 79 102 Z',ink);
    dye('M85 89 L91 105 L94 90 Z M103 88 L103 100 L110 87 Z',cream,null);
    flower(44,77,12);dot(50,42,3,cream);dot(57,39,2.5,cream);
  });
  tile('tail',()=>{
    dye('M113 110 Q63 115 61 76 Q59 50 37 49 Q11 46 16 22 Q22 5 43 12 Q67 21 54 38 Q62 41 73 62 Q83 82 109 75 Z',red);
    dye('M24 26 Q31 13 43 20 Q56 31 41 36 Q28 34 33 26 Q37 22 41 27',null,gold,3);
    dye('M68 66 Q77 92 104 93',null,jade,5);
  });
  tile('lantern',()=>{
    dye('M63 2 L65 23',null,gold,3);dye('M28 27 L98 27 L110 44 L102 80 L88 92 L38 92 L24 79 L18 45 Z',red);
    dye('M36 30 Q15 58 39 89 M53 30 Q39 59 53 89 M76 30 Q91 58 76 89 M92 30 Q109 58 91 89',null,gold,2);
    dye('M25 24 L103 24 L99 32 L29 32 Z M34 88 L93 88 L89 97 L39 97 Z',ink,gold,1.8);
    flower(64,60,16);dot(65,102,5,gold);dye('M65 102 L56 124 M65 102 L63 125 M66 103 L70 125 M66 103 L76 122',null,red,3);
  });
  tile('reverse',()=>{
    dye('M25 102 Q12 66 26 44 Q36 18 64 18 Q94 16 100 44 L97 64 L103 78 L90 90 L77 109 L55 119 L49 93 Z',wine);
    dye('M24 73 Q13 34 51 18 Q75 11 95 33 L97 46 Q61 29 45 65 Z',jade);flower(61,52,16);
    for(let i=0;i<5;i++)dye('M'+(46+i*9)+' 71 l-11 23',null,gold,2);
  });
  tile('sash',()=>{
    dye('M119 45 Q94 59 69 60 Q37 64 7 90 L28 83 L18 100 Q45 79 79 76 Q106 71 123 55 Z',red);
    dye('M116 51 Q88 68 64 68 Q39 70 21 87',null,gold,2);
  });
  const atlas=new T.CanvasTexture(cv);atlas.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map:atlas,alphaTest:.36,side:T.DoubleSide});
  const geoCache=new Map();
  function piece(group,key,x,y,w,h,z=0,pivot=[.5,.5],material=mat){
    const signature=[key,w,h,...pivot].join('/');let geom=geoCache.get(signature);
    if(!geom){
      geom=new T.PlaneGeometry(w,h);geom.translate((.5-pivot[0])*w,(pivot[1]-.5)*h,0);
      const uv=geom.attributes.uv,[tx,ty]=sheets.get(key);
      for(let i=0;i<uv.count;i++)uv.setXY(i,(tx+.5+uv.getX(i)*255)/1024,(768-ty-255.5+uv.getY(i)*255)/768);
      geoCache.set(signature,geom);
    }
    const m=new T.Mesh(geom,material);m.position.set(x,y,z);group.add(m);return m;
  }
  const puppet=new T.Group(),body=new T.Group();HEROES.nin.root.add(puppet);puppet.add(body);
  HEROES.nin.body.visible=false;
  function dyedLeather(){
    const material=mat.clone(),flash={value:0};
    material.onBeforeCompile=shader=>{
      shader.uniforms.struck=flash;
      shader.fragmentShader='uniform float struck;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.95,.81),struck);');
    };
    material.userData.flash=flash;return material;
  }
  const heroMat=dyedLeather(),put=(key,x,y,w,h,z,pivot)=>{const m=piece(body,key,x,y,w,h,z,pivot,heroMat);parts.push(m);return m};
  const lgA=put('leg',-.02,.70,.47,.75,.01,[.40,.10]),lgB=put('leg',.01,.70,.49,.76,.04,[.40,.10]);
  const bodyCoat=put('coat',-.005,.93,.82,.89,.065);
  const armA=put('arm',-.04,1.13,.61,.48,.025,[.16,.43]),armB=put('arm',-.07,1.15,.64,.5,.095,[.16,.43]);
  const handBlades=[armA,armB].map(arm=>{
    const blade=piece(arm,'blade',.43,-.03,.59,.38,.01,[.13,.56],heroMat);parts.push(blade);return blade;
  });
  const sash=put('sash',-.18,1.02,.79,.46,.015,[.92,.4]);sash.name='costume:sash';
  const mask=put('mask',.025,1.44,.59,.60,.093),back=put('reverse',.025,1.44,.59,.60,.094);
  const crown=put('crest',-.11,1.68,.64,.59,.08,[.76,.78]);
  const lions=enemies.map(e=>{
    clearMeshes(e.body);const board=new T.Group();e.body.add(board);
    const skin=dyedLeather();
    piece(board,'mane',-.13,.48,1.28,1.0,.006,undefined,skin);
    const tail=piece(board,'tail',-.49,.54,.62,.7,.004,[.82,.78],skin);
    const feet=[-.37,-.15,.18,.39].map((x,i)=>piece(board,'leg',x,.35,.28,.38,.002+i*.002,[.4,.1],skin));
    const face=piece(board,'lion',.33,.76,.78,.79,.02,undefined,skin);
    return {e,board,skin,tail,feet,face};
  });
  const shadowGeo=new T.CircleGeometry(1,32);shadowGeo.rotateX(-Math.PI/2);
  const shadowMat=new T.MeshBasicMaterial({color:0x171324,transparent:true,opacity:.42,depthWrite:false});
  function shadow(parent,w,d){const m=new T.Mesh(shadowGeo,shadowMat);m.position.y=.024;m.scale.set(w,1,d);parent.add(m)}
  shadow(HEROES.nin.root,.25,.13);for(const {e} of lions)shadow(e.root,.67,.35);
  for(const l of lampLights){const p=new T.Group();scene.add(p);p.position.copy(l.parent.position);p.position.y=1.1;p.rotation.x=-Math.PI/4;
    piece(p,'lantern',0,0,1.35,1.6)}
  const fabric=floor((g,r)=>{
    g.fillStyle='#243652';g.fillRect(0,0,1200,1200);
    for(let n=0;n<1200;n+=4){g.fillStyle=n%8?'rgba(122,147,163,.07)':'rgba(6,9,30,.15)';g.fillRect(n,0,1,1200);g.fillRect(0,n,1200,1)}
    // Woven medallion with interlacing petals and a fretwork hem.
    g.save();g.translate(600,600);g.scale(1,.93);
    for(let i=0;i<16;i++){
      g.save();g.rotate(i*TAU/16);
      dyeOn(g,'M 0 48 Q -44 94 0 175 Q 44 94 0 48 Z','#33495c','#576166',2);
      dyeOn(g,'M 0 71 Q -21 105 0 146 Q 22 104 0 71 Z',null,'#6d6866',2);g.restore();
    }
    for(const rr of [45,168,180,202,211,395,408])circle(g,0,0,rr,'#63727a',rr===202?3:1.5);
    for(let i=0;i<36;i++){g.rotate(TAU/36);path(g,[[-9,184],[0,196],[9,184],[0,189]],'#96715f')}
    g.restore();
    for(let k=0;k<4;k++){g.save();g.translate(600,600);g.rotate(k*TAU/4);g.translate(-600,-600);
      for(let x=128;x<1080;x+=32){path(g,[[x,171],[x,137],[x+27,137],[x+27,159],[x+10,159],[x+10,147],[x+18,147]],null,'#a77761',3)}
      for(let i=0;i<68;i++){g.fillStyle='#756477';g.fillRect(122+i*14,178,5,2)}g.restore()}
    for(let n=0;n<6400;n++){g.fillStyle='rgba(223,191,153,.08)';g.fillRect(r()*1200,r()*1200,2+r()*4,1)}
  });
  function dyeOn(ctx,d,fill,line,w){const p=new Path2D(d);if(fill){ctx.fillStyle=fill;ctx.fill(p)}ctx.strokeStyle=line;ctx.lineWidth=w;ctx.stroke(p)}
  const trim=new Workshop.Casting();
  for(const s of [-1,1])for(let i=-4;i<=4;i++){
    const x=i*2.5,z=s*9;
    trim.barrel(0x91445c,[x,.26,z],[.13,.52,.13],.85,8).egg(0xcfac62,[x,.58,z],[.15,.14,.15]);
    if(i<4)trim.bar(0x79526a,[x,.35,z],[x+2.5,.35,z],.055);
  }
  trim.mount(scene,new T.MeshBasicMaterial({vertexColors:true}));
  const cameraQ=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/4),inv=new T.Quaternion();
  function faceCamera(parent,plane){parent.getWorldQuaternion(inv);plane.quaternion.copy(inv.invert()).multiply(cameraQ)}
  return {parts,floor:fabric,ghost:0xdba1cc,ghostMap:atlas,scarf:0xec6771,smoke:0x67528a,
    look:{name:'織錦夜臺',desc:'皮影武生、獅面與燈彩織錦。',gcol:0x9190bc,hemi:[0xf0e1ff,0x69627c,.65],sun:[0xffdcab,.61,[-12,20,5]],rim:[0xbed9ff,.36],lamp:.25,bloom:[.12,.32,.9],out:[.025,0x251f3b],grade:[1.08,1.06,.29,0],fly:null,solid:0xffb870},
    strokes:[{colour:0xffbd5d,radius:1.21,width:.23,arc:2.6,opacity:.97,offset:0},{colour:0xe45977,radius:1.38,width:.13,arc:2.47,opacity:.94,offset:.05},{colour:0x7addc5,radius:1.52,width:.064,arc:2.3,opacity:.92,offset:.1}],
    drawWake(g){for(let i=0;i<9;i++){const x=i*29;path(g,[[x,0],[x+16,-12+i*.8],[x+26,0],[x+14,10-i*.65]],i%2?'#e46083':'#ffc16a');path(g,[[x+6,0],[x+15,-3],[x+21,0],[x+15,3]],'#344361')}},
    animate(active,a,p){
      for(const {e,board,skin,tail,feet,face} of lions){
        for(const leg of e.legs)leg.visible=false;
        faceCamera(e.body,board);board.scale.x=Math.cos(e.face)>=0?1:-1;
        skin.color.set(e.matKey==='warn'?0xff8d3d:0xffffff);skin.userData.flash.value=e.matKey==='flash'?1:0;
        face.rotation.z=e.state==='windup'?.22:Math.sin(e.time*3.6)*.05;
        tail.rotation.z=.08*Math.sin(e.time*4.3);feet.forEach((m,i)=>m.rotation.z=Math.sin(e.walk+i*1.7)*.23);
      }
      if(!active)return;
      SC.mesh.visible=false;puppet.scale.setScalar(.93);
      faceCamera(HEROES.nin.root,puppet);const side=Math.cos(P.aim)>=0?1:-1;
      const stride=Math.sin(P.walk)*P.moving,wind=a?clamp(p/.3,0,1):0;
      const release=a?clamp((p-.3)/.18,0,1):0,recover=a?clamp((p-.48)/.52,0,1):0;
      const swing=(wind*1.24-release*2.65)*(1-eio(recover))*(a&&a.k===1?-1:1);
      const dodge=P.dodge?Math.sin(Math.PI*P.dodge.t/P.dodge.dur):0;
      body.scale.set(side*(1+dodge*.14),1-dodge*.31,1);body.position.y=Math.abs(stride)*.055;
      body.rotation.z=side*(-.06-swing*.12+dodge*.3);
      mask.visible=Math.sin(P.aim)>-.52;back.visible=!mask.visible;
      sash.rotation.z=.1+stride*.31+dodge*.7+swing*.22+.08*Math.sin(P.time*3.3);
      crown.rotation.z=.07*Math.sin(P.time*2.6)-stride*.23+swing*.3;
      armB.rotation.z=-.45+swing-.38*Math.sin(P.aim)+stride*.16;armA.rotation.z=.53-swing*.78+stride*.25;
      handBlades[0].rotation.z=.37+swing*.26;handBlades[1].rotation.z=.16-swing*.31;
      lgA.rotation.z=-.28+stride*.58+swing*.14;lgB.rotation.z=.28-stride*.58-swing*.13;
      bodyCoat.rotation.z=.08*stride+.07*swing;heroMat.userData.flash.value=P.flashing?1:0;
    }};
});
