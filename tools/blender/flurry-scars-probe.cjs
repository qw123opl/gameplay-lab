// Isolate the submitted textured quads at a fixed camera, pose and hit exposure.
module.exports=function installScarProbe(){
  const mesh=scene.getObjectByName('fx:shadow/flurry-impacts'),geo=mesh.geometry;
  const flat=new T.MeshBasicMaterial({color:0x161616});
  const delta=(a,b,i)=>Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
  const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4);
  const luma=(a,i)=>.2126*linear[a[i]]+.7152*linear[a[i+1]]+.0722*linear[a[i+2]]+.05;
  const grab=()=>ART.grab().data;
  function silhouette(body){
    const saved=body.material;
    ART.S.hide('fx');
    try{
      body.material=flat;flat.color.setHex(0x181818);const black=grab();
      flat.color.setHex(0x798073);const grey=grab();
      let left=960,right=0;const mask=new Set();
      for(let i=0;i<black.length;i+=4)if(delta(black,grey,i)>24){
        const x=i/4%960;left=Math.min(left,x);right=Math.max(right,x);mask.add(i);
      }
      return {width:right-left+1,mask};
    }finally{body.material=saved;ART.S.restore();}
  }
  window.scarProbe=(hit,body,contributions=false)=>{
    const count=geo.drawRange.count,uv=geo.attributes.uv,tint=geo.attributes.tint;
    const points=geo.attributes.position,project=i=>ART.S.toScreen(...new T.Vector3().fromBufferAttribute(points,i).toArray()).map((v,k)=>v*(k?600:960));
    const scars=[];
    for(let i=0;i<count/6;i++)if(uv.getX(i*4)<.25 && uv.getY(i*4)>.75){
      const a=project(i*4),b=project(i*4+1),d=project(i*4+3);
      scars.push({slot:i,alpha:tint.getW(i*4),center:[(a[0]+d[0])/2,(a[1]+d[1])/2],angle:Math.atan2(b[1]-a[1],b[0]-a[0])});
    }
    if(contributions && scars.length){
      const full=grab();
      for(const scar of scars){
        const base=scar.slot*4;
        try{
          for(let j=0;j<4;j++)tint.setW(base+j,0);
          tint.needsUpdate=true;
          const off=grab();
          let pixels=0;
          for(let i=0;i<off.length;i+=4)pixels+=Number(delta(full,off,i)>24);
          scar.visiblePixels=pixels;
        }finally{
          for(let j=0;j<4;j++)tint.setW(base+j,scar.alpha);
          tint.needsUpdate=true;
        }
      }
    }
    if(!hit || !scars.length)return scars;
    const target=silhouette(body);
    try{
      geo.setDrawRange(0,0);const bare=grab();
      for(const scar of scars){
        geo.setDrawRange(scar.slot*6,6);const painted=grab();
        const c=Math.cos(scar.angle),s=Math.sin(scar.angle),contrast=[],onBody=[];
        let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
        for(let i=0;i<bare.length;i+=4)if(delta(bare,painted,i)>24){
          const x=i/4%960,y=Math.floor(i/3840),u=x*c+y*s,v=y*c-x*s;
          x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);
          const a=luma(bare,i),b=luma(painted,i),ratio=Math.max(a,b)/Math.min(a,b);
          contrast.push(ratio);if(target.mask.has(i))onBody.push(ratio);
        }
        const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
        Object.assign(scar,{length:x1-x0+1,width:y1-y0+1,area:contrast.length,bodyArea:target.mask.size,enemyWidth:target.width,
          onBody:onBody.length,bodyOver3:onBody.filter(r=>r>=3).length,contrast:median(contrast),bodyContrast:median(onBody)});
      }
    }finally{geo.setDrawRange(0,count);}
    return scars;
  };
};
