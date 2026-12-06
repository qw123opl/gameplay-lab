// Fixed-pose photographs. Two ID colours isolate only steel after the guard.
// Hide other costume meshes in the second pair to recover the missing silhouette.
module.exports=function installFlurryBladeProbe(){
  const root=HEROES.nin.root,blades=['BladeR','BladeL'].map(name=>root.getObjectByName(name));
  const glow=scene.getObjectByName('fx:flurry/charge-glow');
  const original=blades.map(m=>m.material),occluders=[];
  root.traverse(m=>{if(m.isMesh && !blades.includes(m))occluders.push(m);});
  const id=new T.MeshBasicMaterial({skinning:true,side:original[0].side});
  const whole={value:false},shift={value:new T.Vector2()};
  id.onBeforeCompile=s=>{
    s.uniforms.wholeDagger=whole;s.uniforms.probeShift=shift;
    s.vertexShader='uniform vec2 probeShift; attribute vec2 bladeBevel; varying float steel;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsteel=bladeBevel.x;').replace('#include <project_vertex>',
      '#include <project_vertex>\ngl_Position.xy+=probeShift*gl_Position.w;');
    s.fragmentShader='uniform bool wholeDagger; varying float steel;\n'+s.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\nif(!wholeDagger && steel<=0.)gl_FragColor.rgb=vec3(.08);');
  };
  const grab=()=>ART.grab().data, delta=(a,b,i)=>Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
  function mask(){
    id.color.setHex(0x181820); const dark=grab();
    id.color.setHex(0x809080); const light=grab();
    const pixels=new Set();
    for(let i=0;i<light.length;i+=4)if(delta(light,dark,i)>9)pixels.add(i);
    return pixels;
  }
  // Shift the ID geometry after projection but before depth testing. The union
  // covers a 2.8-pixel halo with the real depth of every candidate steel pixel.
  function fringeMask(){
    const footprint=new Set();
    try{
      for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
        shift.value.set(2*x/renderer.domElement.width,2*y/renderer.domElement.height);
        for(const i of mask())footprint.add(i);
      }
    }finally{shift.value.set(0,0);}
    return footprint;
  }
  window.sampleBladePulse=(fringe=false)=>{
    const saved=blades.map(m=>m.material),block=occluders.filter(m=>m.visible);
    const strong=!!glow?.visible,level=strong?glow.userData.chargePulse.value:0;
    const lit=grab();
    const u=GRADE.material.uniforms, power=u.beatPower?.value||0, accent=u.beatAccent?.value||0;
    let peak=lit;
    if(strong && power===0){
      const pulse=glow.userData.chargePulse;
      try{pulse.value=.88;peak=grab();}finally{pulse.value=level;}
    }
    const tips=accent?u.glintTips.value.map(t=>t.toArray()):[];
    const glintPixels=[0,0],glintSpan=[0,0];
    let noGlint=lit;
    if(accent){
      // Suppress only the two projected diamonds, preserving the peak and halo.
      const uniform=u.glintTips;
      try{
        u.glintTips={value:[new T.Vector4(),new T.Vector4()]};
        noGlint=grab();
        const sx=960/renderer.domElement.width,sy=600/renderer.domElement.height;
        for(const [j,tip] of tips.entries()){
          const x=tip[0]*sx,y=tip[1]*sy,radius=tip[3]*Math.max(sx,sy),points=[];
          for(let iy=Math.floor(600-y-radius);iy<=Math.ceil(600-y+radius);iy++)
            for(let ix=Math.floor(x-radius);ix<=Math.ceil(x+radius);ix++){
              const at=4*(960*iy+ix);
              if(delta(lit,noGlint,at)>0){
                for(const [px,py] of points)glintSpan[j]=Math.max(glintSpan[j],Math.hypot(ix-px,iy-py));
                points.push([ix,iy]);glintPixels[j]++;
              }
            }
        }
      }finally{u.glintTips=uniform;}
    }
    try{
      if(glow)glow.visible=false;
      blades.forEach((m,i)=>m.material=original[i]);
      const bare=grab();
      for(const m of blades)m.material=id;
      whole.value=true;const outline=mask();whole.value=false;
      const visible=mask(),nearVisible=fringe?fringeMask():null;
      for(const m of block)m.visible=false;
      const exposed=mask();
      let fringeHidden=0,fringeLeak=0;
      if(fringe)for(const i of fringeMask()){
        if(exposed.has(i) || nearVisible.has(i))continue;
        fringeHidden++;fringeLeak+=Number(delta(lit,bare,i)>0);
      }
      let hidden=0,leak=0,white=0,near=0,changed=0,outside=0,brightness=0,baseBrightness=0;
      const outliers=[],hiddenXY=[];
      for(const i of exposed)if(!visible.has(i)){hidden++;hiddenXY.push([i/4%960,Math.floor(i/3840)]);leak+=Number(delta(lit,bare,i)>0);}
      for(const i of visible){
        const min=Math.min(lit[i],lit[i+1],lit[i+2]);
        white+=Number(min===255);near+=Number(min>=235);
        brightness+=.2126*lit[i]+.7152*lit[i+1]+.0722*lit[i+2];
        baseBrightness+=.2126*bare[i]+.7152*bare[i+1]+.0722*bare[i+2];
      }
      // Include even a one-code-value fringe. Compare the exact same posed
      // steel and background, so animation between two beats cannot add contrast.
      let footprint=0,lift=0,footLuma=0,haloReach=0;
      for(let i=0;i<lit.length;i+=4){
        if(!visible.has(i) && !delta(peak,bare,i))continue;
        if(!visible.has(i) && delta(noGlint,bare,i)){
          let nearest=Infinity;
          for(const j of visible)nearest=Math.min(nearest,Math.hypot(i/4%960-j/4%960,Math.floor(i/3840)-Math.floor(j/3840)));
          haloReach=Math.max(haloReach,nearest);
        }
        footprint++;
        footLuma+=.2126*lit[i]+.7152*lit[i+1]+.0722*lit[i+2];
        lift+=.2126*(lit[i]-bare[i])+.7152*(lit[i+1]-bare[i+1])+.0722*(lit[i+2]-bare[i+2]);
      }
      for(let i=0;i<lit.length;i+=4)if(delta(lit,bare,i)>24){
        changed++;
        let inside=false;
        for(let dy=-2;dy<=2 && !inside;dy++)for(let dx=-2;dx<=2;dx++)
          if(dx*dx+dy*dy<=4 && outline.has(i+4*(dy*960+dx))){inside=true;break;}
        outside+=Number(!inside);if(!inside)outliers.push([i/4%960,Math.floor(i/3840),delta(lit,bare,i)]);
      }
      return {level,power,accent,tips,glintPixels,glintSpan,haloReach,fringeHidden,fringeLeak,footprint,footLuma:footLuma/footprint,lift:lift/footprint,visible:visible.size,hidden,hiddenXY,leak,white,near,changed,outside,outliers,brightness:brightness/visible.size,baseBrightness:baseBrightness/visible.size};
    }finally{
      if(glow)glow.visible=strong;
      for(const m of block)m.visible=true;
      blades.forEach((m,i)=>m.material=saved[i]);
    }
  };
};
