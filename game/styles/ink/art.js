// An ink painting in depth: pale silk, dry-brushed reeds, a heron's straw mantle.
Workshop.install(()=>{
  const {Casting:C,floor,path,clearMeshes}=Workshop;
  const soot=0x1f2827,slate=0x405049,dew=0x96a298,paper=0xd0c8ae,reed=0x827d67,seal=0xa42e28;
  const print=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  print.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vLocal; varying float vLight;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vLocal=position; vLight=dot(normalize(normalMatrix*normal),normalize(vec3(-.4,.8,.55)));');
    shader.fragmentShader='varying vec3 vLocal; varying float vLight;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float hatch=smoothstep(.58,.94,sin(vLocal.y*107.+vLocal.x*28.+sin(vLocal.z*41.)*1.7));
      diffuseColor.rgb*=.78+.22*smoothstep(-.2,.55,vLight);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.72,.64),hatch*.15*smoothstep(.15,.7,vLight));`);
  };
  const Hn=HEROES.nin,parts=[];
  function wear(b,piece){clearMeshes(b);const m=piece.mount(b,print);parts.push(m);return m}
  const cloak=new C().egg(soot,[0,.37,0],[.235,.45,.24])
    .barrel(slate,[0,.22,0],[.32,.69,.31],.66,13)
    .barrel(seal,[0,.15,0],[.323,.1,.32],.98,13);
  const straw=rng(130);
  for(let i=0;i<26;i++){
    const a=i/26*TAU,dx=Math.cos(a),dz=Math.sin(a),length=.28+straw()*.24,back=(1-dx)*.5;
    cloak.quill([slate,dew,reed,slate,soot][i%5],[[dx*.12,.77,dz*.16,.065,.04],
      [dx*.33-.04,.56,dz*.32,.092,.065],[dx*.38-.14,.32-length*.31,dz*.35,.061,.064],
      [dx*.39-.2-back*.15,.29-length-back*.18,dz*.36,.004,.004]]);
  }
  const mantle=wear(Hn.torso,cloak);
  const hat=new C().egg(soot,[0,0,0],[.204,.226,.19])
    .egg(paper,[.115,-.015,0],[.132,.13,.155]).barrel(soot,[.02,-.056,0],[.233,.094,.2],.97,10)
    .cone(soot,[0,.177,0],[.485,.27,.442],undefined,24)
    .cone(reed,[0,.203,0],[.463,.25,.424],undefined,24)
    .cone(paper,[0,.24,0],[.367,.23,.338],undefined,24);
  for(let i=0;i<22;i++){
    const a=i*TAU/22,dx=Math.cos(a),dz=Math.sin(a);
    hat.bar(i%4?reed:soot,[dx*.047,.34,dz*.046],[dx*.458,.086,dz*.42],.007,.006,4);
  }
  hat.quill(soot,[[-.04,.28,-.035,.025,.016],[-.23,.41,-.08,.055,.047],[-.42,.43,-.13,.035,.04],[-.53,.38,-.16,.001,.003]]);
  const brim=wear(Hn.head,hat);
  for(const l of [Hn.legL,Hn.legR]){
    const c=new C().bar(soot,[0,0,0],[.77,0,0],.106,.069)
      .egg(slate,[.19,0,0],[.24,.133,.115]).egg(soot,[.73,.075,0],[.093,.17,.085]);
    for(let j=0;j<4;j++)c.bar(reed,[.42+j*.06,0,0],[.446+j*.06,0,0],.093-j*.004);
    wear(l,c);
  }
  for(const b of [Hn.wp,Hn.armL]){
    const c=new C().bar(slate,[0,0,0],[.44,0,0],.092,.055)
      .bar(soot,[.03,0,0],[.28,0,0],.135,.119)
      .bar(seal,[.41,0,0],[.61,0,0],.039).bar(soot,[.58,0,-.09],[.58,0,.09],.028)
      .quill(soot,[[.58,0,0,.048,.047],[.76,.018,0,.07,.096],[.98,.085,0,.04,.055],[1.12,.215,0,.002,.003]])
      .quill(paper,[[.63,.042,.024,.018,.016],[.84,.097,.038,.021,.022],[1.12,.215,0,.002,.003]]);
    wear(b,c);
  }
  const beast=new C().egg(slate,[-.04,.63,0],[.66,.44,.43])
    .egg(soot,[.38,.65,0],[.42,.34,.32]).egg(slate,[.67,.56,0],[.28,.17,.215])
    .egg(soot,[.87,.57,0],[.095,.12,.17]);
  for(let s of [-1,1]){
    beast.egg(paper,[.616,.76,s*.239],[.066,.037,.041])
      .quill(paper,[[.59,.43,s*.245,.075,.058],[.73,.44,s*.32,.062,.07],[.83,.55,s*.348,.038,.051],[.82,.67,s*.33,.002,.003]])
      .quill(soot,[[.43,.8,s*.2,.106,.1],[.34,1.02,s*.29,.098,.115],[.275,1.17,s*.33,.005,.009]]);
    for(let i=0;i<9;i++){
      const x=.28-i*.086,y=1-Math.abs(x)*.24;
      beast.quill([soot,slate,dew][i%3],[[x,y,s*.16,.085,.08],[x-.17,y+.18,s*.22,.069,.084],[x-.27,y+.24+(i%2)*.12,s*.25,.002,.002]]);
    }
  }
  for(const e of enemies){clearMeshes(e.body);beast.mount(e.body,print);for(const l of e.legs){l.userData.mat=l.material=M.eShell}}
  // Two slightly different brush impressions repeated along the banks, never in the fighting lane.
  function reedScreen(seed,x,z,scale,flip){
    const cv=document.createElement('canvas');cv.width=320;cv.height=384;
    const g=cv.getContext('2d'),r=rng(seed);g.translate(160,379);
    for(let i=0;i<16;i++){
      const base=(r()-.5)*135,h=100+r()*252,lean=(r()-.5)*137;
      const bx=t=>base+lean*t*t,by=t=>-h*t;
      g.beginPath();g.moveTo(base,0);g.quadraticCurveTo(base,-h*.54,bx(1),-h);
      g.strokeStyle=i%3?'#47584c':'#7d8470';g.lineWidth=1+r()*2.7;g.stroke();
      for(let j=0;j<3;j++){
        const t=.2+r()*.6,d=r()<.5?-1:1,l=21+r()*48,X=bx(t),Y=by(t);
        path(g,[[X,Y],[X+d*l*.36,Y-30],[X+d*l,Y-47],[X+d*l*.39,Y-19]],i%2?'#647365':'#404c42');
      }
      for(let j=0;j<18;j++){
        const t=j/18,xx=bx(1)+lean*t*.16,yy=-h-t*35;
        path(g,[[xx,yy],[xx-7+r()*5,yy-8-r()*5],[xx+1,yy-4],[xx+5+r()*5,yy-13]],'#83765c');
      }
    }
    const tex=new T.CanvasTexture(cv),m=new T.Mesh(new T.PlaneGeometry(2.65*scale,3.2*scale),
      new T.MeshBasicMaterial({map:tex,alphaTest:.34,side:T.DoubleSide}));
    m.position.set(x,1.24*scale,z);m.rotation.x=-.29;m.scale.x=flip;scene.add(m);
  }
  for(const [i,x,z,s] of [[1,-6.2,-4.9,.86],[2,6.7,-5,.8],[3,-7,5,.73],[4,7.3,5,.68],[5,-10,-1,1],[6,10,1,.92],[7,-2,-8,.73],[8,3,8,.81]])reedScreen(i,x,z,s,i%2?1:-1);
  BK_MAT[0].color.set(0x455e56);
  const beach=floor((g,r)=>{
    g.fillStyle='#d6cfb9';g.fillRect(0,0,1200,1200);
    // Wash, water-lines, two receding shores. Keep a clean luminous central channel.
    for(let n=0;n<88;n++){
      const x=r()*1200,y=r()*1200,rad=40+r()*135;const gr=g.createRadialGradient(x,y,0,x,y,rad);
      gr.addColorStop(0,'rgba(124,130,109,.14)');gr.addColorStop(1,'rgba(137,135,117,0)');
      g.fillStyle=gr;g.fillRect(x-rad,y-rad,2*rad,2*rad);
    }
    for(let shore=0;shore<2;shore++){
      g.save();if(shore){g.translate(1200,1200);g.rotate(Math.PI)}
      for(let layer=0;layer<4;layer++){
        const line=[];for(let i=0;i<=100;i++){const x=i*12;
          const y=240-layer*30+62*Math.sin(x*.006+.7)+23*Math.sin(x*.019)+9*Math.sin(x*.054)+r()*5;line.push([x,y])}
        path(g,[[0,0],...line,[1200,0]],['#bfc0a9','#b2b7a0','#a4ad98','#96a18c'][layer]);
        for(let i=1;i<line.length;i+=2){const [x,y]=line[i];g.strokeStyle='rgba(87,110,98,.22)';g.lineWidth=r()*2+.5;
          g.beginPath();g.moveTo(x,y+3);g.bezierCurveTo(x-4,y+7,x-16,y+5,x-29,y+8);g.stroke()}
      }
      g.restore();
    }
    for(let i=0;i<740;i++){
      const x=r()*1200,y=r()*1200,len=r()*32+2;g.lineWidth=r()*.95+.35;g.strokeStyle='rgba(76,101,96,.25)';
      g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+len*.4,y+1.2,x+len*.8,y-1.5,x+len,y-.6);g.stroke();
    }
    // Dry-brush banks: broken rock planes fade into the central negative space.
    for(const [x,y,scale] of [[195,360,.86],[931,789,1.03],[776,259,.48],[210,887,.41]]){
      g.save();g.translate(x,y);g.scale(scale,scale);
      for(let n=0;n<8;n++){
        const px=n*15-56,py=r()*25,w=32+r()*40,h=22+r()*41;
        const rock=[[px-w,py],[px-w*.44,py-h*.66],[px-w*.12,py-h],[px+w*.19,py-h*.86],[px+w*.74,py-7],[px+w,py+4],[px+4,py+8]];
        path(g,rock,'rgba(75,92,83,.18)');
        path(g,[rock[0],rock[1],rock[2],[px-9,py-12],rock[6]],'rgba(48,67,62,.20)');
        for(let k=0;k<9;k++){const a=r()*.8;g.strokeStyle='rgba(66,79,69,.27)';g.lineWidth=.7+r()*1.8;
          g.beginPath();g.moveTo(px-w*.12-k*1.5,py-h+4+k);g.lineTo(px-w*.5-8*a,py-12+k);g.stroke()}
      }
      for(let n=0;n<37;n++){const xx=r()*173-75,yy=r()*14+12,h=8+r()*34;
        path(g,[[xx,yy],[xx-3,yy-h*.47],[xx-10,yy-h],[xx-2,yy-h*.39],[xx+1,yy]],'rgba(60,76,65,.49)')}
      g.restore();
    }
    for(let i=0;i<17000;i++){g.fillStyle=r()<.6?'rgba(79,71,57,.07)':'rgba(255,250,221,.27)';g.fillRect(r()*1200,r()*1200,1+r()*3,.7)}
  });
  const plinth=new C();
  for(let i=0;i<32;i++){let a=i/32*TAU,r=10.8+(i%3)*.22;
    const x=Math.cos(a)*r,z=Math.sin(a)*r*.84;
    plinth.egg(i%3?slate:dew,[x,.14,z],[.35+i%4*.075,.27+i%3*.12,.34],[0,a,.14]);}
  plinth.mount(scene,print);
  return {parts,drape:1.03,floor:beach,darkWarning:true,arcOpacity:.61,smoke:0x454c52,ghost:0x485554,scarf:0xa12f2a,
    look:{name:'蘆汀長卷',desc:'淡墨遠岸、蘆穗剪影與蓑衣墨客。',gcol:0xf7f8ed,hemi:[0xfffbf3,0xc7d8d1,.73],sun:[0xfff5df,.63,[-14,22,9]],rim:[0xffffff,.12],lamp:0,bloom:[.05,.1,.99],out:[.018,0x29312e],grade:[.84,1.01,.18,0],fly:null,trail:[.65,.2,.16],solid:0x3d4541},
    strokes:[{colour:0x182622,radius:1.31,width:.25,arc:2.72,opacity:.98,offset:0},{colour:0xa03628,radius:1.48,width:.065,arc:2.38,opacity:.93,offset:.08},{colour:0x59665d,radius:1.58,width:.031,arc:2.13,opacity:.8,offset:.03}],
    drawWake(g,r){for(let i=0;i<39;i++){const y=(r()-.5)*47,x=r()*55;
      path(g,[[x,y],[100,y*.74-1],[185+r()*40,y*.39],[254,0],[162,y*.52+2],[26+r()*48,y+1.7]],i%5?'#24332d':'#b94332')}},
    animate(active,a,p){if(!active)return;
      const snap=a?Math.sin(Math.PI*Math.min(1,p/.48))*(a.k===1?1:-1):0;
      brim.rotation.z=.08+snap*.39+(P.dodge?.31:0);brim.rotation.x=Math.sin(P.time*1.7)*.045;
      mantle.rotation.z=-.08+.14*Math.sin(P.walk)*P.moving-snap*.23+(P.dodge?.3:0);
    }};
});
