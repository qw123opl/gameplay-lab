// 三個開關預設關閉。網址可用 ?nocd=1 或 ?nocd=shadow,smoke,ult。
(function () {
  // Loaded before shared/game.js: construction, combat, hit-stop vibration and
  // render sampling all see the same clock/RNG. Ordinary play keeps native time.
  const params = new URLSearchParams(location.search);
  const deterministic = params.get('verify') === '1';
  const seed = Number(params.get('seed') ?? 12345) >>> 0;
  const dt = 1 / 60;
  let frame = 0, randomState = seed, prepared = false;
  const random = () => ((randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0) / 4294967296);
  if (deterministic) {
    window.__manual = true;
    Math.random = random;
    Object.defineProperty(performance, 'now', { value: () => frame * 1000 / 60, configurable: true });
  }
  function requireTestMode() {
    if (!deterministic || !window.TESTKIT.ready) throw new Error('需要已載入的 ?verify=1 頁面');
  }
  function snapshot() {
    const a = P.atk;
    return {
      frame, time: performance.now(), seed, model: window.ASSASSIN_MODEL,
      player: { x:P.x, z:P.z, hp:P.hp, moving:P.moving, combo:P.combo, holding:P.holding,
        holdT:P.holdT, chargeCue:P.chargeCue, dodge:P.dodge && {t:P.dodge.t,dur:P.dodge.dur},
        attack:a && {name:a.name,t:a.t,dur:a.dur,hitN:a.hitN,hits:a.hits,tier:a.tier}, cd:[...P.cd] },
      smoke: { on:SMOKE.on, t:SMOKE.t },
      enemies: enemies.map(e => ({x:e.x,z:e.z,hp:e.hp,dead:e.dead,blind:e.blind})),
      fx: Object.fromEntries(['fx:shadow/basic-blade','fx:flurry/charge-glow','fx:shadow/flurry-impacts']
        .map(name => { const o=scene.getObjectByName(name); return [name, !!o?.visible && (!o.geometry || o.geometry.drawRange.count > 0)]; }))
    };
  }
  const api = window.TESTKIT = { deterministic, ready:false, seed, dt, snapshot,
    install,
    prepare() {
      requireTestMode();
      if (prepared) throw new Error('每次重播必須重新載入頁面，避免殘留特效亂數與動畫狀態');
      prepared = true;
      soundOn = false;
      // Audio noise must not consume the combat RNG, regardless of sample rate.
      const saved = Math.random;
      Math.random = rng(1);
      try { ensureAudio(); } finally { Math.random = saved; }
      randomState = seed;
      setHero('nin'); setPreset('fast'); setPlan('f'); setRisk('dodge'); heroChanged();
      Object.assign(P, { x:-7.5,z:0,vx:0,vz:0,aim:0,hp:100,time:0,walk:0,moving:0,atk:null,
        combo:0,comboT:0,dodge:null,dodgeCd:0,freeze:0,hurtT:0,iframe:0,lock:0,invuln:0,
        holding:false,holdT:0,chargeCue:0,recoil:0,sinceDodge:9,qi:0,cd:[0,0] });
      buffer=0; slowmo=0; trauma=0; zoomP=0; attacker=null; kick.set(0,0,0); hitLight.intensity=0;
      for (const key in keys) keys[key]=false;
      enemies.forEach((e,i) => {
        resetEnemy(e, i ? 60+i*3 : -4, 0, false);
        Object.assign(e,{hp:3200,maxHp:3200,cd:999,stun:999,face:Math.PI});
      });
      resetKits(); STYLE_API.resetFx();
      const style=document.createElement('style');
      style.textContent='#view{position:fixed!important;left:0;top:0;width:960px!important;height:600px!important;z-index:99;border-radius:0!important}#view>:not(canvas){visibility:hidden!important}';
      document.head.appendChild(style);
      resize(); dispatchEvent(new Event('resize'));
      api.step(30);
      hud();
      return { state:'training-target', ...snapshot() };
    },
    step(count=1) {
      requireTestMode();
      if (!prepared || !Number.isInteger(count) || count<1 || count>600) throw new Error('step 必須是 1..600 個固定影格，且先呼叫 prepare');
      const frames=[];
      for (let i=0;i<count;i++) {
        frame++;
        update(dt);
        // Park unused enemies outside the arena, as in the official artcheck fixture.
        for (const [j,e] of enemies.entries()) if(j) Object.assign(e,{x:60+j*3,z:0,vx:0,vz:0});
        applyCooldowns();
        STYLE_API.frame(dt);
        STYLE_API.render();
        frames.push(snapshot());
      }
      return frames;
    }
  };
  let items;
  function applyCooldowns() {
    let changed = false;
    for (const item of items) if (item.on && item.apply()) changed = true;
    if (changed && typeof hud === 'function') hud();
  }
  function install() {
  if (items) throw new Error('TESTKIT 已初始化');
  items = [
    { key: 'shadow', apply() {
      if (heroKey === 'nin' && TUNE.shadowchg > 1) NIN.shadowStored = TUNE.shadowchg;
      if (P.cd[0] > 0) { P.cd[0] = 0; return true; }
    } },
    { key: 'smoke', apply() { if (P.cd[1] > 0) { P.cd[1] = 0; return true; } } },
    { key: 'ult', apply() { if (P.qi < 100) { P.qi = 100; return true; } } }
  ];
  const wanted = (new URLSearchParams(location.search).get('nocd') || '').split(',');
  const all = wanted.includes('1') || wanted.includes('all');
  for (const item of items) item.on = all || wanted.includes(item.key);

  const shadow = HEROES.nin.style.skills[0], cast = shadow.use;
  shadow.use = function () {
    const cooldown = cast.apply(this, arguments);
    if (!items[0].on) return cooldown;
    NIN.shadowStored = TUNE.shadowchg;
    return 0;
  };
  function tick() {
    applyCooldowns();
    requestAnimationFrame(tick);
  }
  if (!deterministic) requestAnimationFrame(tick);
  Object.assign(api, {
    state: () => Object.fromEntries(items.map(i => [i.key, i.on])),
    toggle(key) {
      const item = items.find(i => i.key === key);
      if (item) {
        item.on = !item.on;
        if (key === 'shadow' && item.on && item.apply()) hud();
      }
    }
  });
  }
})();
