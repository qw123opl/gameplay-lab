// Capture the same render path used for play. Hiding a group holds its shadow map.
(() => {
  const point=new T.Vector3();
  let saved=[],shadowAuto=true;
  function objects(group){
    switch(group){
      case 'hero': return [H.root,SC.mesh,CP.mesh];
      case 'scarf': return [SC.mesh,CP.mesh,H.root.getObjectByName('costume:sash')];
      case 'enemies': return enemies.flatMap(e=>[e.root,e.bars]);
      case 'tele': return enemies.map(e=>e.tele);
      case 'backarc': return enemies.map(e=>e.bk);
      case 'fx': return [TR.mesh,hitLight,chargeLight,SW.mesh,flagG,smokeM,
        ...[sparks,rings,dusts,RAIN.drops,DARTS].flatMap(pool=>pool.map(q=>q.m)),
        ...PJ.map(q=>q.mesh),...GH.map(q=>q.g),...scene.children.filter(q=>q.name.startsWith('fx:'))];
      default: return [];
    }
  }
  window.STYLE_API={
    canvas:renderer.domElement,render:()=>composer.render(),frame:dt=>pose(dt),
    hide(group){
      const nodes=new Set(group.split(',').flatMap(objects).filter(Boolean));
      saved=Array.from(nodes,q=>[q,q.visible]);shadowAuto=renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate=false;for(const [q] of saved)q.visible=false;
      return nodes.size;
    },
    restore(){for(const [q,v] of saved)q.visible=v;saved=[];renderer.shadowMap.autoUpdate=shadowAuto;},
    resetFx(){
      for(const q of objects('fx'))if(!q.isLight)q.visible=false;
      for(const g of GH)g.life=0;
      // resetEnemy clears the state key. Clear the corresponding old warning/flash skin.
      for(const e of enemies)setMat(e,null);
      hitLight.intensity=chargeLight.intensity=0;
      SC.init=CP.init=false;camT.x=P.x*.55;camT.z=P.z*.55;
      window.resetStyleWake();
    },
    toScreen(x,y,z){point.set(x,y,z).project(cam);return [(1+point.x)/2,(1-point.y)/2]},
    stats(){const i=renderer.info;i.autoReset=false;i.reset();composer.render();
      const data={calls:i.render.calls,tris:i.render.triangles,geos:i.memory.geometries,texs:i.memory.textures};
      i.autoReset=true;return data}
  };
})();
