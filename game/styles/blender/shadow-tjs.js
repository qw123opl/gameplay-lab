// Optional FX01 study. Choreography / periodic noise / ribbon layout adapted from
// threejs-game-skills @ 8cbda8b; see shadow-tjs-LICENSE.txt. No external runtime.
// Construction happens inside installShadowFx's isolated RNG, after legacy pools.
function createTjsShadowFx(T, scene, camera) {
  const sat=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{const t=sat(x);return t*t*(3-2*t);};
  const hash=(x,y)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+5101; n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
  function noise(u,v,px,py) {
    const x=u*px,y=v*py,ix=Math.floor(x),iy=Math.floor(y),a=ease(x-ix),b=ease(y-iy);
    const x0=(ix%px+px)%px,y0=(iy%py+py)%py,x1=(x0+1)%px,y1=(y0+1)%py;
    return (hash(x0,y0)*(1-a)+hash(x1,y0)*a)*(1-b)+(hash(x0,y1)*(1-a)+hash(x1,y1)*a)*b;
  }
  // One small RGBA texture: organic density, anisotropic ink grain, curl XY.
  const size=128,data=new Uint8Array(size*size*4),epsilon=1/size;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const u=x/size,v=y/size,i=(y*size+x)*4;
    data[i]=255*(.65*noise(u,v,8,8)+.35*noise(u,v,32,32));
    data[i+1]=255*(.7*noise(u,v,4,32)+.3*noise(u,v,16,64));
    data[i+2]=255*sat(.5+(noise(u,v+epsilon,8,8)-noise(u,v-epsilon,8,8))*3);
    data[i+3]=255*sat(.5-(noise(u+epsilon,v,8,8)-noise(u-epsilon,v,8,8))*3);
  }
  const texture=new T.DataTexture(data,size,size,T.RGBAFormat);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
  const chest=new T.Vector3(),scratch=new T.Vector3();
  const uniforms={atlas:{value:texture},age:{value:0},chest:{value:chest}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`attribute vec4 dye;attribute float erosion;varying vec4 tint;varying float dissolve;
      varying vec2 st;varying vec2 fromChest;varying float height;
      uniform vec3 chest;
      void main(){st=uv;tint=dye;dissolve=erosion;height=position.y;
        fromChest=(viewMatrix*vec4(position-chest,0.)).xy;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D atlas;uniform float age;
      varying vec4 tint;varying float dissolve;varying vec2 st;varying vec2 fromChest;varying float height;
      void main(){
        vec2 flow=(texture2D(atlas,st*.31).ba*2.-1.)*.12;
        float p=fract(age*.65),q=fract(age*.65+.5),blend=abs(p*2.-1.);
        vec2 ink=mix(texture2D(atlas,st+flow*p).rg,texture2D(atlas,st+flow*q).rg,blend);
        float edge=abs(st.y-.5)*2.;
        float shape=1.-smoothstep(.58+ink.g*.22,.96,edge);
        float mask=smoothstep(dissolve,dissolve+.18,ink.r*.65+ink.g*.35);
        float clearance=smoothstep(.53,.95,length(fromChest/vec2(.60,.88)));
        // Ground cards sit above the plane; keep them under the character.
        float alpha=tint.a*shape*mask*mix(1.,clearance,smoothstep(.08,.24,height));
        gl_FragColor=vec4(tint.rgb*(.82+.18*ink.g),alpha);
      }`
  });
  const layers=[];
  function batch(name,capacity,order) {
    const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage);
    const uv=new T.BufferAttribute(new Float32Array(capacity*8),2).setUsage(T.DynamicDrawUsage);
    const dye=new T.BufferAttribute(new Float32Array(capacity*16),4).setUsage(T.DynamicDrawUsage);
    const erosion=new T.BufferAttribute(new Float32Array(capacity*4),1).setUsage(T.DynamicDrawUsage),indices=[];
    for(let i=0;i<capacity*4;i+=4)indices.push(i,i+1,i+2,i+2,i+1,i+3);
    geo.setAttribute('position',pos);geo.setAttribute('uv',uv);geo.setAttribute('dye',dye);geo.setAttribute('erosion',erosion);geo.setIndex(indices);geo.setDrawRange(0,0);
    const mesh=new T.Mesh(geo,material);mesh.name='fx:tjs-shadow/'+name;mesh.renderOrder=order;mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
    const layer={mesh,n:0,
      vertex(x,y,z,u,v,color,alpha,dissolve){
        if(this.n>=capacity*4)throw new Error('FX01 buffer capacity exceeded: '+name);
        pos.setXYZ(this.n,x,y,z);uv.setXY(this.n,u,v);dye.setXYZW(this.n,color[0],color[1],color[2],alpha);erosion.setX(this.n++,dissolve);
      },
      end(){geo.setDrawRange(0,this.n/4*6);mesh.visible=this.n>0;if(this.n)pos.needsUpdate=uv.needsUpdate=dye.needsUpdate=erosion.needsUpdate=true;}
    };layers.push(layer);return layer;
  }
  const lane=batch('lane',128,1),ribbon=batch('banked-blade',2304,3),flecks=batch('flecks',576,4),wash=batch('settling-ink',384,0);
  const ink=[.07,.09,.10],mid=[.40,.12,.14],paper=[.94,.92,.82];
  const casts=Array.from({length:4},()=>({time:-Infinity,x:0,z:0,dx:0,dz:0}));let cursor=0,disposed=false;
  let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Segment-based rails and banked ribbons use U along travel and V across width.
  function strip(layer,x,z,dx,dz,height,width,bend,bank,color,alpha,erode,segments=20) {
    const length=Math.hypot(dx,dz);if(length<.001||alpha<=.001)return;
    const nx=-dz/length,nz=dx/length;
    for(let i=0;i<segments;i++)for(let j=0;j<4;j++) {
      const u=(i+(j>>1))/segments,v=j%2,arch=Math.sin(u*Math.PI);
      const offset=bend*arch+(v-.5)*width*arch;
      layer.vertex(x+dx*u+nx*offset,height+arch*bank+(v-.5)*width*arch*.14,z+dz*u+nz*offset,u,v,color,alpha,erode);
    }
  }
  function card(layer,x,y,z,length,width,angle,color,alpha,erode) {
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let j=0;j<4;j++){
      const u=j>>1,v=j%2,a=(u-.5)*length,b=(v-.5)*width;
      // Camera-oriented ink flecks; no square Points or extra materials.
      scratch.set(a*c-b*s,a*s+b*c,0).applyQuaternion(camera.quaternion);
      layer.vertex(x+scratch.x,y+scratch.y,z+scratch.z,u,v,color,alpha,erode);
    }
  }
  function trigger(path) {
    if(disposed)return;
    const c=casts[cursor++%casts.length];
    c.time=path.visualTime;c.x=path.x;c.z=path.z;c.dx=path.dx;c.dz=path.dz;
  }
  function reset(){for(const c of casts)c.time=-Infinity;for(const l of layers){l.n=0;l.end();}}
  function update(now,impacts,hands,body,active) {
    if(disposed)return;
    for(const l of layers)l.n=0;
    uniforms.age.value=now;chest.copy(body);
    if(active) {
      for(const c of casts) {
        const t=now-c.time;if(t<0||t>.58)continue;
        const len=Math.hypot(c.dx,c.dz);if(len<.001)continue;
        const nx=-c.dz/len,nz=c.dx/len;
        const fade=1-ease((t-.065)/.25),erode=.10+.69*ease((t-.10)/.48);
        // 1/2: current teleport is instantaneous; the first pre-contact frame
        // carries socket compression + a narrow travel cue, no added startup.
        if(t<.055)for(const h of hands)if(h.x<1e3) {
          card(ribbon,h.x,h.y,h.z,.70,.16,.65,paper,.90*(1-t/.055),.10);
          for(let i=0;i<3;i++) {
            const a=i*2.4,r=.55*(1-sat(t/.055));
            card(flecks,h.x+r*Math.cos(a),h.y+r*Math.sin(a),h.z,.18,.08,a,ink,.7,.10);
          }
        }
        for(let side=-1;side<=1;side+=2) {
          strip(lane,c.x+nx*.22*side,c.z+nz*.22*side,c.dx,c.dz,.055,.13,0,0,ink,fade*.72,erode,16);
          // Two asymmetric vertical banks give a folded brush silhouette.
          strip(ribbon,c.x,c.z,c.dx,c.dz,.30,.48,side*.22,side===1?.46:.12,ink,fade*.83,erode,20);
          strip(ribbon,c.x,c.z,c.dx,c.dz,.31,.11,side*.22,side===1?.47:.13,paper,fade*.80,erode,20);
        }
        strip(wash,c.x,c.z,c.dx,c.dz,.041,.32,0,0,ink,(1-ease(t/.58))*.20,erode,16);
      }
      for(const hit of impacts) {
        const t=now-hit.visualTime;if(!Number.isFinite(hit.time)||t<0||t>.62)continue;
        const punch=t<3/60 ? (reduced?.60:1) : .50*(1-ease((t-.05)/.20));
        const spread=1-(1-sat(t/.065))**3,erode=.08+.78*ease((t-.07)/.55);
        const size=hit.kill?1.22:1,dx=Math.cos(hit.away),dz=Math.sin(hit.away);
        // 3/4: event-locked three-frame ivory blade, asymmetrical red backing.
        // The contour banks in depth; it is not a recoloured spinning ring.
        const length=(2.5+.8*spread)*size;
        strip(ribbon,hit.x-dx*length*.5,hit.z-dz*length*.5,dx*length,dz*length,.60,.68*size,.56*size,.80,ink,punch,.05,24);
        strip(ribbon,hit.x-dx*length*.5,hit.z-dz*length*.5,dx*length,dz*length,.62,.36*size,.56*size,.81,mid,punch,erode,24);
        strip(ribbon,hit.x-dx*length*.5,hit.z-dz*length*.5,dx*length,dz*length,.64,.10*size,.56*size,.82,paper,punch,erode,24);
        // 5: deterministic ballistic ink shreds cool down into a small ground stain.
        const count=LOWQ?8:16;
        for(let i=0;i<count;i++) {
          const a=i*2.39996+hit.away,speed=1.7+(i%5)*.47;
          const travel=(reduced?.65:1)*speed*t;
          const x=hit.x+Math.cos(a)*travel,z=hit.z+Math.sin(a)*travel;
          const y=Math.max(.08,.8+(1.4+(i%3)*.4)*t-4*t*t);
          card(flecks,x,y,z,(.28+(i%3)*.08)*(1-t/.62),.08,a,i%4?ink:mid,(1-ease(t/.62))*.85,erode);
        }
        strip(wash,hit.x-.75*dx,hit.z-.75*dz,dx*1.5,dz*1.5,.045,.46,0,0,ink,.22*(1-ease(t/.62)),erode,12);
      }
    }
    for(const l of layers)l.end();
  }
  return {trigger,update,reset,setReducedMotion(on){reduced=!!on;},
    stats(){return {geometries:4,textures:1,textureBytes:data.byteLength,activeDraws:layers.filter(l=>l.mesh.visible).length,
      triangles:layers.reduce((n,l)=>n+l.n/2,0),reducedMotion:reduced,disposed};},
    dispose(){if(disposed)return;reset();for(const l of layers){scene.remove(l.mesh);l.mesh.geometry.dispose();}material.dispose();texture.dispose();disposed=true;}
  };
}
