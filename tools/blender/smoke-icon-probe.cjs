// Measure composed pixels and the conservative screen bounds of every actual HUD mesh.
module.exports = function installBlindIconProbe(){
  const point=new THREE.Vector3(),matrix=new THREE.Matrix4();
  function screenRect(transform,halfX,halfY){
    const xs=[],ys=[];
    for(const x of [-halfX,halfX])for(const y of [-halfY,halfY]){
      point.set(x,y,0).applyMatrix4(transform).project(cam);
      xs.push(480*(1+point.x));ys.push(300*(1-point.y));
    }
    return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  }
  function pixels(a,b){
    const width=Math.min(Math.ceil(a[2]),Math.ceil(b[2]))-Math.max(Math.floor(a[0]),Math.floor(b[0]));
    const height=Math.min(Math.ceil(a[3]),Math.ceil(b[3]))-Math.max(Math.floor(a[1]),Math.floor(b[1]));
    return Math.max(0,width)*Math.max(0,height);
  }
  const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4);
  const luma=(v,i)=>.2126*linear[v[i]]+.7152*linear[v[i+1]]+.0722*linear[v[i+2]];
  const ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
  window.auditBlindIcons=(f,icons,full)=>{
    const bars=[],jewels=[],rects=[],barCentres=[];
    for(const e of enemies){
      if(!e.bars.visible)continue;
      for(const mesh of e.bars.children){
        if(!mesh.visible)continue;
        const rect=screenRect(mesh.matrixWorld,.5,.045);
        if(rect[2]<0 || rect[0]>=960 || rect[3]<0 || rect[1]>=600)continue;
        (e.mk.includes(mesh)?jewels:bars).push(rect);
        if(mesh===e.bars.children[0])barCentres.push([(rect[0]+rect[2])/2,(rect[1]+rect[3])/2,rect[3]-rect[1]]);
      }
    }
    for(let i=0;icons.visible && i<icons.count;i++){
      icons.getMatrixAt(i,matrix);rects.push(screenRect(matrix,.5,.5));
    }
    const row={rects,barCentres,barPixels:0,jewelPixels:0,iconPixels:0,jewels:jewels.length,
      opacity:rects.map((_,i)=>icons.geometry.attributes.fade.getX(i))};
    for(const [i,r] of rects.entries()){
      for(const a of bars)row.barPixels+=pixels(r,a);
      for(const a of jewels)row.jewelPixels+=pixels(r,a);
      for(const a of rects.slice(0,i))row.iconPixels+=pixels(r,a);
    }
    let panels;
    if(rects.length && [59,60,215,235,239,250,260,269].includes(f)){
      const canvas=icons.material.uniforms.badge.value.image;
      const texture=canvas.getContext('2d').getImageData(0,0,96,96).data;
      icons.visible=false;
      let background;
      try{background=ART.grab().data;}finally{icons.visible=true;}
      row.contrast=[];
      for(const [l,t,r,b] of rects){
        const samples=[[],[],[]],versus=[[],[],[]],back=[];
        for(let y=Math.max(0,Math.ceil(t));y<Math.min(600,Math.floor(b));y++)
          for(let x=Math.max(0,Math.ceil(l));x<Math.min(960,Math.floor(r));x++){
            const j=4*(Math.floor(96*(y+.5-t)/(b-t))*96+Math.floor(96*(x+.5-l)/(r-l)));
            if(texture[j+3]<245)continue;
            const type=texture[j]<70?0:texture[j]>200 && texture[j+1]>190?1:texture[j]>230 && texture[j+1]<150?2:-1;
            if(type<0)continue;
            const i=4*(y*960+x),a=luma(full,i),v=luma(background,i);
            samples[type].push(a);versus[type].push(ratio(a,v));back.push(v);
          }
        const [pad,eye,cross]=samples.map(median);
        row.contrast.push({underlying:median(back),eye:ratio(eye,pad),cross:ratio(cross,pad),
          padVsBackground:median(versus[0]),eyeVsBackground:median(versus[1]),crossVsBackground:median(versus[2])});
      }
      if(f===60)panels={badge:canvas.toDataURL('image/png').split(',')[1]};
    }
    return {row,panels};
  };
};
