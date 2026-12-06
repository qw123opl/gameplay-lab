// Installed only in the fixed-camera measurement scene. Read the real blended
// alpha, independently of sand colour, using the game's materials and camera.
module.exports = function installMotionProbe(overscan=1){
  if(!Number.isFinite(overscan) || overscan<1)throw Error("Smoke overscan must be at least one");
  const W=960,H=600;
  const target=new THREE.WebGLRenderTarget(W,H,{depthBuffer:false,stencilBuffer:false});
  const fieldCamera=overscan===1?cam:cam.clone();
  if(overscan!==1){fieldCamera.zoom=cam.zoom/overscan;fieldCamera.updateProjectionMatrix();}
  const rgba=new Uint8Array(W*H*4), clearColour=new THREE.Color();
  const layers=['wash','puffs','volume'].map(n=>scene.getObjectByName('fx:shadow/smoke-'+n));
  const sheet=layers[2],geo=sheet.geometry,tint=geo.attributes.tint,pos=geo.attributes.position;
  const r5=sheet.userData.quadsPerColumn===1;
  const out=document.createElement('canvas');out.width=W;out.height=H;
  const ctx=out.getContext('2d'), buffer=ctx.createImageData(W,H);
  const point=new THREE.Vector3(),corner=new THREE.Vector3(),side=new THREE.Vector3();
  const o=ART.S.toScreen(0,.03,0),xx=ART.S.toScreen(1,.03,0),zz=ART.S.toScreen(0,.03,1);
  for(const xy of [o,xx,zz])for(let axis=0;axis<2;axis++)xy[axis]=.5+(xy[axis]-.5)/overscan;
  const disk=new Uint8Array(W*H), nearSix=new Uint8Array(W*H);
  const samples=new Set([17,59,89,99,119,209,257,269,293,317]);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const wx=((x+.5)/W-o[0])/(xx[0]-o[0]), wz=((y+.5)/H-o[1])/(zz[1]-o[1]);
    const r2=wx*wx+wz*wz;
    disk[y*W+x]=r2<=4?2:Number(r2<=6.5*6.5);
    nearSix[y*W+x]=Number(Math.hypot(wx-4.8,wz-3.6)<.35);
  }
  window.motionSample=(f)=>{
    const layered=renderer.autoClear,previous=renderer.getRenderTarget(), alpha=renderer.getClearAlpha();
    renderer.getClearColor(clearColour);
    try{
      renderer.autoClear=false;renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();
      for(const m of layers)if(m.visible)renderer.render(m,fieldCamera);
      renderer.readRenderTargetPixels(target,0,0,W,H,rgba);
    }finally{renderer.setClearColor(clearColour,alpha);renderer.setRenderTarget(previous);renderer.autoClear=layered;}
    let centre=0,centreN=0,covered=0,clipped=0,mass=0,inside=0,holes=0,count=0,near=0,nearCount=0,peak=0;
    const snapshot=overscan===1 && samples.has(f),panels={};
    if(snapshot)panels['rgb-'+f]=ART.cv.toDataURL('image/png').split(',')[1];
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const j=y*W+x,v=rgba[4*((H-y-1)*W+x)+3];
      if(x===0 || x===W-1 || y===0 || y===H-1)clipped+=v;
      mass+=v;peak=Math.max(peak,v);
      if(disk[j]){inside+=v;holes+=Number(v<.15*255);count++;}
      if(disk[j]===2){centre+=v;centreN++;covered+=Number(v>=.15*255);}
      if(nearSix[j]){near+=v;nearCount++;}
      if(snapshot){const k=4*j;buffer.data[k]=buffer.data[k+1]=buffer.data[k+2]=v;buffer.data[k+3]=255;}
    }
    if(snapshot){ctx.putImageData(buffer,0,0);panels['alpha-'+f]=out.toDataURL('image/png').split(',')[1];}
    let tracked=null;
    for(let j=0;sheet.visible && j<geo.drawRange.count/6;j++){
      const i=4*j;
      if(r5?tint.getY(i)!==81:j!==32)continue; // R5 slot 10, second generation; R4 fixed sheet.
      point.fromBufferAttribute(pos,i).add(corner.fromBufferAttribute(pos,i+3)).multiplyScalar(.5);
      const width=corner.fromBufferAttribute(pos,i+1).distanceTo(side.fromBufferAttribute(pos,i));
      tracked={world:point.toArray(),xy:ART.screenOf(point.x,point.y,point.z),width,alpha:tint.getW(i)};
      if(r5 && overscan===1 && f%12===0){
        const range={...geo.drawRange};
        try{
          renderer.autoClear=false;renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();
          geo.setDrawRange(j*6,6);renderer.render(sheet,cam);
          renderer.readRenderTargetPixels(target,0,0,W,H,rgba);
          for(let y=0;y<H;y++)for(let x=0;x<W;x++){
            const k=4*(y*W+x),n=4*((H-y-1)*W+x),a=rgba[n+3];
            for(let c=0;c<3;c++)buffer.data[k+c]=a?rgba[n+c]*255/a:0;
            buffer.data[k+3]=a;
          }
          ctx.putImageData(buffer,0,0);panels['puff-'+f]=out.toDataURL('image/png').split(',')[1];
        }finally{
          geo.setDrawRange(range.start,range.count);renderer.setClearColor(clearColour,alpha);
          renderer.setRenderTarget(previous);renderer.autoClear=layered;
        }
      }
      break;
    }
    return {row:{f,mass,clipped,inside,central:centre/centreN/255,outer:(inside-centre)/(count-centreN)/255,covered:covered/centreN,mean:inside/count/255,holes:holes/count,peak:peak/255,nearSix:near/nearCount/255,tracked},panels};
  };
};
