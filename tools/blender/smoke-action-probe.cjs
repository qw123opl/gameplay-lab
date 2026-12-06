// Measurement-only. Remove each posed hand or blade from both the live model
// and its merged smoke overlay. Keep the existing shadows and other FX fixed.
module.exports=function installActionProbe(clear=false){
  const root=HEROES.nin.root,parts=[];
  root.traverse(m=>{if(m.isSkinnedMesh)parts.push(m);});
  const groups={};
  const rim=scene.getObjectByName('fx:shadow/smoke-rim');
  const mineral=rim.children.map(m=>m.geometry).find(g=>g.getAttribute('part'));
  let mineralOffset=0;
  for(const mesh of parts){
    const geometry=mesh.geometry,index=geometry.index.array,attrs=geometry.attributes;
    for(const side of ['L','R']){
      const blade=mesh.name==='Blade'+side;
      if(!blade && mesh.name!=='Body')continue;
      const joint=mesh.skeleton.bones.findIndex(b=>b.name===THREE.PropertyBinding.sanitizeNodeName('DEF-hand.'+side));
      function handWeight(v){
        const ids=attrs.skinIndex,weights=attrs.skinWeight;
        let weight=0;
        for(const read of ['getX','getY','getZ','getW'])if(ids[read](v)===joint)weight+=weights[read](v);
        return weight;
      }
      const triangles=[];
      for(let k=0;k<index.length;k+=3){
        if(blade || [0,1,2].filter(n=>handWeight(index[k+n])>.5).length>=2)
          triangles.push(k,k+1,k+2);
      }
      if(!triangles.length)throw Error('No hand or blade geometry: '+mesh.name+' '+side);
      const targets=[[geometry.index,0]];
      if(blade && mineral)targets.push([mineral.index,mineralOffset]);
      groups[(blade?'blade':'hand')+side]={targets,triangles};
    }
    if(!mesh.material.map)mineralOffset+=index.length;
  }
  const smoke=['wash','puffs','volume','rim','signs','beasts'].map(n=>scene.getObjectByName('fx:shadow/smoke-'+n)).filter(Boolean);
  const moon=scene.getObjectByName('fx:shadow/basic-blade').material.uniforms.smokeLight;
  window.sampleSmokeAction=(f,full)=>{
    const move=P.atk?.name;
    const row={f,move,visible:{}};
    if(!['light','light2','finisher','backstab'].includes(move))return {row};
    const update=renderer.shadowMap.autoUpdate,light=moon.value,visible=smoke.map(m=>m.visible);
    try{
      renderer.shadowMap.autoUpdate=false;
      if(clear){for(const m of smoke)m.visible=false;moon.value=0;full=ART.grab().data;}
      for(const [key,{targets,triangles}] of Object.entries(groups)){
        const saved=targets.map(([index,start])=>triangles.map(k=>index.array[start+k]));
        try{
          for(const [index,start] of targets){
            for(const k of triangles)index.array[start+k]=0;
            index.needsUpdate=true;
          }
          const off=ART.grab().data;
          let pixels=0;
          for(let i=0;i<off.length;i+=4)
            if(Math.abs(full[i]-off[i])+Math.abs(full[i+1]-off[i+1])+Math.abs(full[i+2]-off[i+2])>24)pixels++;
          row.visible[key]=pixels;
        }finally{
          targets.forEach(([index,start],i)=>{
            triangles.forEach((k,j)=>{index.array[start+k]=saved[i][j];});
            index.needsUpdate=true;
          });
        }
      }
    }finally{renderer.shadowMap.autoUpdate=update;moon.value=light;smoke.forEach((m,i)=>m.visible=visible[i]);}
    return {row};
  };
};
