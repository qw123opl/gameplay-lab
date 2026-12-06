// Each artist builds in local bone space. Merge coloured pieces once per moving part.
const Workshop = (() => {
  class Casting {
    constructor() {
      this.positions = []; this.normals = []; this.colours = []; this.indices = [];
    }
    add(geo, colour, pos=[0,0,0], size=[1,1,1], rot=[0,0,0]) {
      const matrix = new T.Matrix4().compose(new T.Vector3(...pos),
        new T.Quaternion().setFromEuler(new T.Euler(...rot)), new T.Vector3(...size));
      geo.applyMatrix4(matrix);
      const p=geo.attributes.position, n=geo.attributes.normal, c=new T.Color(colour);
      const start=this.positions.length/3;
      for(let i=0;i<p.count;i++){
        this.positions.push(p.getX(i),p.getY(i),p.getZ(i));
        this.normals.push(n.getX(i),n.getY(i),n.getZ(i));
        this.colours.push(c.r,c.g,c.b);
      }
      for(const i of geo.index ? geo.index.array : Array.from({length:p.count},(_,i)=>i)) this.indices.push(start+i);
      geo.dispose();
      return this;
    }
    egg(c,p,s,r){return this.add(new T.SphereGeometry(1,9,6),c,p,s,r)}
    box(c,p,s,r){return this.add(new T.BoxGeometry(1,1,1),c,p,s,r)}
    cone(c,p,s,r,n=8){return this.add(new T.ConeGeometry(1,1,n),c,p,s,r)}
    barrel(c,p,s,top=1,n=12,r){return this.add(new T.CylinderGeometry(top,1,1,n),c,p,s,r)}
    bar(c,a,b,r1,r2=r1,n=8){
      const v=new T.Vector3(...b).sub(new T.Vector3(...a)), mid=a.map((x,i)=>(x+b[i])/2);
      const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize());
      const e=new T.Euler().setFromQuaternion(q);
      return this.add(new T.CylinderGeometry(r2,r1,v.length(),n),c,mid,[1,1,1],[e.x,e.y,e.z]);
    }
    // Loft a twisted blade, feather, horn or fold through four-sided sections.
    quill(c,sections){
      const p=[],ix=[];
      for(const [x,y,z,w,h] of sections) p.push(x,y+h,z,x,y,z+w,x,y-h,z,x,y,z-w);
      for(let i=0;i<sections.length-1;i++)for(let j=0;j<4;j++){
        const a=4*i+j,b=4*i+(j+1)%4;ix.push(a,b,a+4,b,b+4,a+4);
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setIndex(ix);g.computeVertexNormals();return this.add(g,c);
    }
    mount(parent,material,shadow=true){
      const g=new T.BufferGeometry();g.setIndex(this.indices);
      for(const [key,data] of [['position',this.positions],['color',this.colours],['normal',this.normals]])
        g.setAttribute(key,new T.Float32BufferAttribute(data,3));
      const m=new T.Mesh(g,material);m.castShadow=shadow;m.receiveShadow=true;m.userData.mat=material;parent.add(m);return m;
    }
  }
  function floor(paint,size=1536){
    const cv=document.createElement('canvas');cv.width=cv.height=size;
    const g=cv.getContext('2d');g.scale(size/1200,size/1200);paint(g,rng(9473));
    const tex=new T.CanvasTexture(cv);tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.repeat.setScalar(90/25);tex.offset.setScalar((1-90/25)/2);tex.anisotropy=4;
    return tex;
  }
  function path(g,vertices,fill,stroke,width=1){
    g.beginPath();vertices.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
    if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}
  }
  function circle(g,x,y,r,stroke,width=1){
    g.beginPath();g.arc(x,y,r,0,TAU);g.strokeStyle=stroke;g.lineWidth=width;g.stroke();
  }
  function clearMeshes(group){group.children.filter(o=>o.isMesh).forEach(m=>{m.visible=false})}
  function stripStage(){
    for(const light of lampLights)clearMeshes(light.parent);
    for(const o of scene.children){
      if(o.isInstancedMesh || (o.isMesh && [M.stone,M.stoneDark].includes(o.userData.mat)))o.visible=false;
    }
  }
  function trail(mat,geometry){
    const m=new T.Mesh(geometry,mat);m.visible=false;m.frustumCulled=false;m.name='fx:styles/slash';scene.add(m);return m;
  }
  function ribbon(profile){
    const n=44,g=new T.BufferGeometry(),p=new Float32Array((n+1)*6),ix=[];
    for(let i=0;i<n;i++){const j=i*2;ix.push(j,j+1,j+2,j+1,j+3,j+2)}
    g.setIndex(ix);g.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage));
    const mat=new T.MeshBasicMaterial({color:profile.colour,side:T.DoubleSide,transparent:true,depthWrite:false,fog:false});
    const m=trail(mat,g);
    return (phase,atk)=>{
      m.visible=!!atk && phase>=.3 && phase<.64;
      if(!m.visible)return;
      const progress=Math.min(1,(phase-.3)/.14),fade=clamp((.54-phase)/.08,0,1);
      mat.opacity=fade*profile.opacity;
      m.position.set(P.x,.83,P.z);m.rotation.y=-P.aim;
      const side=atk.k===1?-1:1,heavy=atk.m.heavy?1.18:1;
      for(let i=0;i<=n;i++){
        const t=i/n,u=progress*t,ang=(u-.48)*profile.arc*side+profile.offset;
        const radius=(profile.radius+.15*u)*heavy, width=profile.width*Math.pow(Math.sin(t*Math.PI),.72)*fade;
        for(let j=0;j<2;j++){
          const r=radius+(j-.5)*width,idx=(i*2+j)*3;
          p[idx]=r*Math.cos(ang);p[idx+1]=.1+u*.42+(j-.5)*width*.65;p[idx+2]=r*Math.sin(ang);
        }
      }
      g.attributes.position.needsUpdate=true;
    };
  }
  function ghosts(parts,colour){
    for(const ghost of GH){
      // The base game cloned its original outfit before the art layer loaded.
      ghost.g.clear();ghost.pairs.length=0;ghost.mat.color.set(colour);
      const clone=(src,dst)=>{
        ghost.pairs.push([src,dst]);
        for(const s of src.children){if(s.isMesh && !parts.has(s))continue;
          const d=s.isMesh?new T.Mesh(s.geometry,ghost.mat):new T.Group();
          dst.add(d);clone(s,d);
        }
      };clone(HEROES.nin.root,ghost.g);
    }
  }
  // A projected brush/metal/ribbon mark stretched between the actual blink endpoints.
  function makeWake(config){
    const cv=document.createElement('canvas');cv.width=256;cv.height=64;
    const g=cv.getContext('2d'),r=rng(714);g.translate(0,32);
    if(config.drawWake)config.drawWake(g,r);
    else for(let i=0;i<5;i++){
      const y=i*4-8;path(g,[[0,y],[80,y-2],[196,y-1],[255,0],[174,y+3],[60,y+1]],i%2?'#d5fff4':'#4aafa3');
    }
    const tex=new T.CanvasTexture(cv),geo=new T.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
    const marks=Array.from({length:4},()=>{
      const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide});
      const mesh=trail(mat,geo);mesh.name='fx:styles/wake';return {mesh,remaining:0};
    });
    let px=P.x,pz=P.z,idx=0;
    window.resetStyleWake=()=>{px=P.x;pz=P.z;for(const m of marks){m.remaining=0;m.mesh.visible=false}};
    return (active,dt)=>{
      const dx=P.x-px,dz=P.z-pz,dist=Math.hypot(dx,dz);
      if(active && P.atk && ['chainhit','backstab'].includes(P.atk.name) && dist>.7){
        const m=marks[idx++%marks.length];m.remaining=.24;
        m.mesh.position.set((px+P.x)/2,.38,(pz+P.z)/2);m.mesh.rotation.y=-Math.atan2(dz,dx);
        m.mesh.scale.set(dist,1,.68);
      }
      for(const m of marks){
        if(P.freeze<=0)m.remaining-=dt;
        m.mesh.visible=active && m.remaining>0;m.mesh.material.opacity=clamp(m.remaining/.22,0,1);
      }
      px=P.x;pz=P.z;
    };
  }
  function warningTexture(dark){
    const cv=document.createElement('canvas');cv.width=256;cv.height=64;
    const g=cv.getContext('2d');g.fillStyle=dark?'#420e12':'#ff882d';g.fillRect(0,0,256,64);
    g.fillStyle=dark?'#aa3827':'#ffdda1';g.fillRect(0,2,256,3);g.fillRect(0,59,256,3);
    for(let x=28;x<247;x+=36)path(g,[[x,12],[x+18,32],[x,52],[x+6,32]],dark?'#d96d40':'#ffe6b0');
    return new T.CanvasTexture(cv);
  }
  // Blend a hanging idle fold into the existing Verlet trail as the actor accelerates.
  // This writes only the render vertices, leaving the simulated chain untouched.
  function drape(span){
    const lead=SC.p[0],cx=Math.cos(P.aim),sz=Math.sin(P.aim);
    const motion=clamp(P.moving*.82+(P.dodge?.72:0),0,.94);
    for(let i=0;i<SC.n;i++){
      const t=i/(SC.n-1),lag=motion*t,lateral=t*(.15*Math.sin(P.time*3-t*4)+.18);
      const x=lerp(lead.x-cx*t*span-sz*lateral,SC.p[i].x,lag);
      const y=lerp(lead.y-.85*t*t+.09*t*Math.sin(P.time*3.5-t*5),SC.p[i].y,lag);
      const z=lerp(lead.z-sz*t*span+cx*lateral,SC.p[i].z,lag);
      const width=.077*(1-.7*t),flap=.35*Math.sin(P.time*3-t*4);
      SC.pos.set([x-sz*width,y+width*(.7+flap),z+cx*width,
        x+sz*width,y-width*(.7+flap),z-cx*width],i*6);
    }
    SC.geo.attributes.position.needsUpdate=true;SC.geo.computeVertexNormals();
  }
  function install(build){
    // r128 constructors generate UUIDs through Math.random. Isolate this synchronous
    // asset construction including materials and ghost copies from the simulation RNG.
    const saved=Math.random;Math.random=rng(0x7616ac);
    try{
      stripStage();
      const config=build(), hero=HEROES.nin;
      ghosts(new Set(config.parts),config.ghost);
      if(config.ghostMap)for(const {mat} of GH){mat.map=config.ghostMap;mat.alphaTest=.035;mat.side=T.DoubleSide;mat.needsUpdate=true}
      HEROES.nin.scarfN=10;HEROES.nin.scarfMat=M.nRed;
      const L=LOOKS[0];Object.assign(L,config.look);TEX.workshop=config.floor;L.tex='workshop';
      const btn=lookBar.children[0];btn.textContent='1 '+L.name;
      M.nRed.color.set(config.scarf);BK_MAT[0].opacity=config.arcOpacity||.38;
      M.warn.color.set(0xff7324);for(const e of enemies)e.tele.material.color.set(0xff7324);
      const blades=config.strokes.map(ribbon),wake=makeWake(config);
      const sign=warningTexture(config.darkWarning);
      for(const e of enemies){e.tele.material.map=sign;e.tele.material.color.set(0xffffff);e.tele.material.needsUpdate=true}
      smokeM.material.color.set(config.smoke||0x497e73);
      const basePose=pose;pose=function(dt){
        basePose(dt);
        const a=heroKey==='nin'?P.atk:null,p=a?atkP(a):0;
        for(const blade of blades)blade(p,a);
        wake(heroKey==='nin',dt);
        if(heroKey==='nin' && config.drape)drape(config.drape);
        for(const e of enemies)if(e.tele.visible)e.tele.material.opacity=Math.min(.92,.49+e.tele.material.opacity*.9);
        config.animate(heroKey==='nin',a,p,dt);
      };
      setLook(look);
    }finally{Math.random=saved}
  }
  return {Casting,floor,path,circle,clearMeshes,install};
})();
