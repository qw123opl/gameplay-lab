// Only prepare() sets up the practice fixture. Every move below is real keyboard
// input; predicates merely observe state and impose bounded completion deadlines.
module.exports = async function play(page, capture, check) {
  const trace=[], inputs=[];
  let approaches=0;
  let state=await page.evaluate(()=>TESTKIT.prepare());
  check('fixture',state.state==='training-target','固定練習靶，3200 HP，敵人 AI 暫停；玩家招式及冷卻照原邏輯');
  await page.focus('#view');
  const key=async(code,down)=>{
    inputs.push({frame:state.frame,code,down});
    await page.keyboard[down?'down':'up'](code);
  };
  const step=async(n=1)=>{
    const rows=await page.evaluate(n=>TESTKIT.step(n),n);
    trace.push(...rows);state=rows.at(-1);return state;
  };
  const until=async(predicate,label,max=240)=>{
    for(let i=0;i<max;i++){if(predicate(state))return;await step();}
    throw new Error(`${label} 超過 ${max} 影格；${JSON.stringify(state.player)}`);
  };
  const shot=async(name)=>capture(name,state);
  const idle=()=>until(s=>!s.player.attack&&!s.player.dodge&&!s.player.holding,'回到待機');
  const approach=async()=>{
    approaches++;
    await idle();
    const start={...state.player};
    let held;
    for(let i=0;i<180;i++){
      const dx=state.enemies[0].x-state.player.x,dz=state.enemies[0].z-state.player.z;
      if(Math.hypot(dx,dz)<=1.7)break;
      const next=Math.abs(dx)>Math.abs(dz)?(dx>0?'KeyD':'KeyA'):(dz>0?'KeyS':'KeyW');
      if(next!==held){if(held)await key(held,false);held=next;await key(held,true);}
      await step();
      if(i===10&&approaches===1)await shot('walk');
      if(i===179)throw new Error('機器人無法走近敵人');
    }
    if(held)await key(held,false);
    await step(8);
    return Math.hypot(state.player.x-start.x,state.player.z-start.z);
  };
  await shot('idle');
  const stationary=state.frame;
  await page.waitForTimeout(180);
  check('paused-clock',await page.evaluate(()=>TESTKIT.snapshot().frame)===stationary,'真實等待不會推進模擬');
  const travel=await approach();
  check('walk',travel>1.5,`WASD 移動 ${travel.toFixed(3)} 世界單位`);
  await shot('near-target');
  const hpStart=state.enemies[0].hp;
  const combo=[];
  for(let i=0;i<4;i++){
    await key('KeyJ',true);await step();await key('KeyJ',false);
    await until(s=>!!s.player.attack,'普攻開始');
    combo.push(state.player.attack.name);
    await shot(`basic-${i+1}-windup`);
    await until(s=>s.player.attack?.hitN>=1,'普攻命中');
    await shot(`basic-${i+1}-hit`);
    await idle();
  }
  check('FX03-combo',JSON.stringify(combo)===JSON.stringify(['light','light2','light','finisher']) && state.enemies[0].hp<hpStart,
    `${combo.join(' → ')}；靶損血 ${(hpStart-state.enemies[0].hp).toFixed(2)}`);
  check('FX03-visible',trace.some(s=>s.fx['fx:shadow/basic-blade']),'普攻刃光確實顯示');
  await approach();
  await key('KeyQ',true);await step();await key('KeyQ',false);
  check('FX04-smoke',state.smoke.on&&state.player.cd[1]>0&&state.enemies[0].blind>0,'Q 觸發煙幕、正常冷卻及致盲');
  await shot('smoke-start');await step(18);await shot('smoke-bloom');
  await step(60);await shot('smoke-sustain');
  // Finish smoke naturally before examining the separate charge effect.
  await until(s=>!s.smoke.on,'煙幕消散',360);await step(60);await shot('smoke-cleared');
  for(const [tier,frames] of [[1,30],[2,60]]){
    await approach();
    const before=state.enemies[0].hp;
    await key('KeyJ',true);await step(frames);
    check(`charge-${tier}`,state.player.holding&&state.player.chargeCue===tier,
      `按住 J ${frames}/60 秒，提示階級 ${state.player.chargeCue}`);
    check(`charge-glow-${tier}`,state.fx['fx:flurry/charge-glow'],'刀刃蓄力亮光存在');
    await shot(`charge-${tier}`);
    await key('KeyJ',false);
    await until(s=>s.player.attack?.name==='flurry','放開 J 啟動亂舞');
    check(`FX05-tier-${tier}`,state.player.attack.tier===tier,`亂舞 tier=${state.player.attack.tier}`);
    for(const hit of [1,3,6]){
      await until(s=>s.player.attack?.name==='flurry'&&s.player.attack.hitN>=hit,`亂舞第 ${hit} 次判定`);
      await shot(`flurry-${tier}-hit-${hit}`);
    }
    await idle();await step(30);await shot(`flurry-${tier}-recover`);
    check(`flurry-${tier}-clear`,!state.fx['fx:flurry/charge-glow']&&!state.fx['fx:shadow/flurry-impacts'],'收招後蓄力光與斬痕清除');
    check(`flurry-${tier}-damage`,state.enemies[0].hp<before,`靶損血 ${(before-state.enemies[0].hp).toFixed(2)}，六次判定已記錄`);
  }
  const beforeRoll={...state.player};
  await key('KeyA',true);await key('KeyK',true);await step();await key('KeyK',false);
  check('roll-start',!!state.player.dodge,'K + A 啟動翻滾');await shot('roll-start');
  await step(6);await shot('roll-mid');await key('KeyA',false);
  await idle();await step(15);await shot('roll-recover');
  const rolled=Math.hypot(state.player.x-beforeRoll.x,state.player.z-beforeRoll.z);
  check('roll-distance',rolled>1,`翻滾位移 ${rolled.toFixed(3)}`);
  check('fixed-step',Math.abs(state.time-state.frame*1000/60)<1e-8,'每一步固定 1/60 秒');
  return {trace,inputs,frames:state.frame,seconds:state.frame/60,travel,rolled,combo,damage:hpStart-state.enemies[0].hp};
};
