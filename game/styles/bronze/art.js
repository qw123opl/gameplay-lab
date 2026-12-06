// Cast bronze, lacquer and jade. All ornaments share a draw per moving bone.
Workshop.install(() => {
  const {Casting:C,floor,path,circle,clearMeshes}=Workshop;
  const jade=0x357568,plate=0x467a78,black=0x192d35,brass=0xd1a363,edge=0xf3d397,
    silk=0xbb3847,hide=0x533b37,steel=0xd5edef;
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.29,side:T.DoubleSide});
  const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.75,side:T.DoubleSide});
  const hero=HEROES.nin,parts=[];
  function wear(bone,cast){clearMeshes(bone);const m=cast.mount(bone,metal);parts.push(m);return m}
  const cuirass=new C().egg(black,[0,.38,0],[.27,.48,.29])
    .barrel(hide,[0,.09,0],[.305,.16,.3],.94).box(brass,[.28,.1,0],[.06,.13,.15]);
  for(let i=0;i<5;i++)for(const side of [-1,1]){
    const y=.21+i*.09;
    cuirass.egg(i%2?jade:plate,[.08,y,side*.15],[.25,.095,.185],[side*.3,0,side*.2]);
  }
  for(const side of [-1,1]){
    cuirass.egg(brass,[0,.68,side*.27],[.236,.13,.24])
      .egg(plate,[-.025,.727,side*.29],[.247,.117,.24])
      .quill(brass,[[-.18,.76,side*.32,.06,.04],[-.29,.83,side*.36,.045,.035],[-.39,.89,side*.38,.002,.003]]);
    for(let j=0;j<3;j++)cuirass.quill(j%2?black:jade,[[.12,.16,side*(.18+j*.055),.1,.07],[-.14,-.04,side*(.21+j*.06),.105,.07],[-.31,-.34+j*.025,side*(.24+j*.055),.04,.06],[-.4,-.46+j*.04,side*(.25+j*.05),.002,.002]]);
  }
  const coat=wear(hero.torso,cuirass);
  const helm=new C().egg(black,[0,.035,0],[.258,.27,.238])
    .barrel(brass,[.008,.13,0],[.254,.05,.23],.98)
    .egg(jade,[.11,.08,0],[.197,.234,.226])
    .quill(edge,[[.18,.22,0,.05,.045],[.264,.12,0,.052,.07],[.31,-.035,0,.018,.025]])
    .egg(black,[.255,.028,0],[.054,.132,.165]);
  for(const s of [-1,1]){
    helm.egg(edge,[.251,.115,s*.118],[.038,.034,.072],[s*.4,0,0])
      .quill(brass,[[.14,.2,s*.14,.065,.063],[.03,.29,s*.235,.058,.048],[-.13,.34,s*.292,.038,.055],[-.24,.45,s*.295,.007,.005]])
      .quill(plate,[[.16,.09,s*.185,.072,.085],[.015,-.02,s*.23,.08,.09],[-.14,-.19,s*.23,.014,.012]]);
  }
  helm.quill(silk,[[.085,.25,0,.06,.07],[-.1,.38,0,.1,.14],[-.32,.36,0,.075,.13],[-.53,.22,.03,.055,.095],[-.64,.08,.06,.008,.006]]);
  const helmet=wear(hero.head,helm);
  for(const bone of [hero.legL,hero.legR]){
    const c=new C().bar(black,[0,0,0],[.77,0,0],.115,.072)
      .egg(plate,[.43,.018,0],[.19,.112,.102]).egg(hide,[.73,.05,0],[.105,.16,.091]);
    for(let j=0;j<3;j++)c.bar(brass,[.41+j*.095,0,0],[.433+j*.095,0,0],.109-j*.007);
    wear(bone,c);
  }
  for(const bone of [hero.armL,hero.wp]){
    const c=new C().bar(black,[0,0,0],[.47,0,0],.093,.065)
      .bar(plate,[.18,0,0],[.4,.012,0],.1,.078).bar(hide,[.42,0,0],[.64,0,0],.047)
      .bar(brass,[.575,0,-.112],[.575,0,.112],.033)
      .quill(steel,[[.59,0,0,.045,.066],[.75,.015,0,.056,.093],[.94,.045,0,.036,.072],[1.115,.15,0,.002,.002]]);
    for(let j=0;j<3;j++)c.bar(brass,[.21+j*.065,0,0],[.225+j*.065,0,0],.099-j*.005);
    wear(bone,c);
  }
  const guardian=new C().egg(black,[-.08,.61,0],[.66,.44,.48])
    .egg(jade,[.39,.69,0],[.4,.4,.45]).egg(black,[.67,.48,0],[.29,.16,.34])
    .box(brass,[.78,.49,0],[.16,.095,.51]).egg(plate,[.71,.66,0],[.2,.16,.31]);
  for(const s of [-1,1]){
    guardian.egg(brass,[.59,.84,s*.29],[.18,.095,.108])
      .egg(0xf7dbaa,[.69,.836,s*.315],[.095,.043,.094])
      .quill(edge,[[.63,.46,s*.23,.082,.09],[.83,.5,s*.27,.067,.065],[.91,.66,s*.29,.032,.047],[.87,.79,s*.29,.003,.003]]);
    for(let i=0;i<5;i++){
      const x=.27-i*.185;
      guardian.egg(i%2?plate:jade,[x,.87,s*.29],[.197,.205,.18]);
      guardian.quill(brass,[[x,.98,s*.31,.07,.075],[x-.09,1.08,s*.36,.065,.065],[x-.2,1.13,s*.37,.004,.004]]);
    }
    guardian.quill(plate,[[.39,.92,s*.26,.14,.1],[.27,1.16,s*.37,.12,.12],[.02,1.28,s*.41,.075,.075],[-.16,1.39,s*.39,.004,.004]]);
  }
  for(const e of enemies){clearMeshes(e.body);guardian.mount(e.body,metal);
    for(const leg of e.legs){leg.scale.set(1.45,.9,1.45);leg.userData.mat=leg.material= M.eShell}}
  const altar=new C();
  for(const l of lampLights){
    const {x,z}=l.parent.position;
    altar.barrel(black,[x,.12,z],[.69,.24,.69],.9,8)
      .barrel(plate,[x,.33,z],[.51,.25,.51],.82,8)
      .barrel(black,[x,.72,z],[.32,.71,.32],.82,12)
      .barrel(brass,[x,1.04,z],[.39,.11,.39],1.04,12)
      .barrel(jade,[x,1.17,z],[.46,.24,.46],.86,12)
      .barrel(0xfac287,[x,1.47,z],[.31,.47,.31],.94,12)
      .barrel(black,[x,1.77,z],[.55,.18,.55],.76,12)
      .cone(plate,[x,1.99,z],[.46,.36,.46],undefined,12)
      .egg(brass,[x,2.22,z],[.095,.15,.095]);
    for(let i=0;i<8;i++){
      const a=i*TAU/8,dx=Math.cos(a),dz=Math.sin(a);
      altar.bar(brass,[x+dx*.35,1.24,z+dz*.35],[x+dx*.345,1.74,z+dz*.345],.025);
    }
  }
  for(let i=0;i<26;i++){
    const a=i*TAU/26,x=Math.cos(a)*11.65,z=Math.sin(a)*9.4;
    altar.barrel(plate,[x,.12,z],[.36,.24,.36],1,6)
      .barrel(black,[x,.38,z],[.28,.38,.28],.82,6)
      .egg(brass,[x,.64,z],[.18,.1,.18]);
  }
  altar.mount(scene,stone);
  const pavement=floor((g,r)=>{
    g.fillStyle='#243940';g.fillRect(0,0,1200,1200);
    for(let row=0;row<17;row++)for(let col=-1;col<12;col++){
      const x=col*114+row%2*57,y=row*73,v=Math.floor(r()*12);
      const shade=g.createLinearGradient(x,y,x+80,y+73);
      shade.addColorStop(0,`rgb(${51+v},${74+v},${78+v})`);shade.addColorStop(1,`rgb(${39+v},${58+v},${63+v})`);
      path(g,[[x+4,y+1],[x+109,y+1],[x+113,y+5],[x+112,y+69],[x+106,y+72],[x+1,y+70],[x+1,y+8]],shade);
      g.fillStyle='rgba(167,202,189,.15)';g.fillRect(x+6,y+2,101,1);
    }
    g.save();g.translate(600,600);
    for(const rad of [143,149,162,170,207,215,420,429,441])circle(g,0,0,rad,'rgba(174,170,124,.55)',rad===162?4:1.7);
    for(let i=0;i<32;i++){g.save();g.rotate(i*TAU/32);
      path(g,[[-8,171],[-9,183],[-16,190],[0,204],[16,190],[8,183],[7,175],[0,182]],null,'rgba(168,167,126,.52)',2);g.restore()}
    // Four mirrored curling dragons around an eight-petal mirror boss.
    for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/2);
      const dragon=new Path2D('M 21 -111 C 85 -128 128 -76 106 -48 C 92 -25 53 -48 71 -69 C 85 -87 106 -64 87 -57 C 97 -76 72 -77 73 -60 C 75 -40 108 -41 109 -71 C 107 -97 72 -107 53 -96 L 67 -87 L 44 -88 L 56 -77 L 32 -85 L 21 -77 L 17 -94 L 0 -96 L 11 -103 L -7 -114 L 21 -110 L 14 -124 L 39 -115 Z');
      g.fillStyle='rgba(138,156,139,.41)';g.fill(dragon);g.restore()}
    for(let i=0;i<8;i++){g.rotate(TAU/8);path(g,[[0,12],[-13,34],[0,58],[13,34]],null,'rgba(147,161,140,.48)',2)}
    g.restore();
    for(let i=0;i<17500;i++){g.fillStyle=r()<.5?'rgba(193,217,207,.105)':'rgba(8,27,34,.17)';g.fillRect(r()*1200,r()*1200,.8+r()*4,r()*1.8+.5)}
    for(let i=0;i<70;i++){const x=r()*1200,y=r()*1200;g.beginPath();g.ellipse(x,y,4+r()*13,2+r()*6,0,0,TAU);g.strokeStyle='rgba(179,210,207,.19)';g.lineWidth=.85;g.stroke()}
  });
  return {parts,drape:.93,floor:pavement,ghost:0x81e8d9,scarf:0xde3c49,
    look:{name:'鎮殿銅鏡',desc:'濕青石、獸面銅甲與一線赤纓。',gcol:0x394646,hemi:[0xe4f4ec,0x938577,1.0],sun:[0xffdcab,1.18,[-12,19,6]],rim:[0xa1edff,.83],lamp:1.3,bloom:[.21,.3,.82],out:[.018,0x132528],grade:[1.12,1.05,.31,0],fly:null,trail:[.5,1,.94]},
    strokes:[{colour:0xb8fff1,radius:1.26,width:.135,arc:2.65,opacity:.93,offset:0},{colour:0x4bbcb4,radius:1.45,width:.055,arc:2.35,opacity:.85,offset:.08}],
    animate(active,a,p){if(!active)return;
      const pulse=a?(p<.3?-p*1.8:p<.48?.28: .28*(1-p)):0;
      coat.rotation.y=pulse;helmet.rotation.x=Math.sin(P.time*2.1)*.06+Math.sin(P.walk)*P.moving*.14;
      helmet.rotation.z=P.dodge?.32:pulse*.54;
    }};
});
