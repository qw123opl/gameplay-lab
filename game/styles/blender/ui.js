// 試玩列只轉交輸入並讀取即時狀態。角色、招式與冷卻仍由遊戲更新。
function initPlayroom() {
  const room = $('playroom'), arena = $('view'), fxMode = $('shadow-fx-mode');
  const focusGame = () => arena.focus({ preventScroll: true });
  room.addEventListener('click', event => {
    if (event.target.closest('button')) focusGame();
  });

  function button(parent, text, click) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = text;
    if (click) el.addEventListener('click', click);
    parent.appendChild(el);
    return el;
  }
  function text(el, value) {
    if (el.textContent !== value) el.textContent = value;
  }
  function press(el, on) {
    const value = String(on);
    if (el.getAttribute('aria-pressed') !== value) el.setAttribute('aria-pressed', value);
  }

  const choices = (parent, entries, select) => entries.map(([id, name]) => {
    const el = button(parent, name, () => select(id));
    el.dataset.choice = id;
    return el;
  });
  const mark = (buttons, current) => buttons.forEach(el => press(el, el.dataset.choice === current));
  const tjsShadow=QP.get('shadowfx')==='tjs';
  const styles = choices($('fxChoices'), [['e',tjsShadow?'TJS 墨刃實驗':'戊（定案）'],['0','舊版'],['a','甲'],['b','乙'],['c','丙'],['d','丁']], selectShadowStyle);
  fxMode.addEventListener('change', () => mark(styles, fxMode.dataset.fx));
  mark(styles, fxMode.dataset.fx);
  const kill = $('fxKill'), length = $('fxLen');
  kill.value = shadowParts.kill;
  length.value = shadowParts.length;
  function wireElements(panel, container, elements, parts, off, on, query, copy, param) {
    const shadow = parts === shadowParts;
    const checks = elements.map(([key, name]) => {
      const label = document.createElement('label'), check = document.createElement('input');
      check.type = 'checkbox';
      label.append(check, name);
      container.appendChild(label);
      check.onchange = () => { parts[key] = check.checked; refreshParts(); focusGame(); };
      return check;
    });
    function refreshParts() {
      const ids = [];
      elements.forEach(([key], i) => {
        checks[i].checked = parts[key];
        if (parts[key]) ids.push(shadow ? i+1 : elements[i][2]);
      });
      panel.disabled = fxMode.dataset.fx !== 'e' || (shadow && tjsShadow);
      if (shadow) {
        checks[6].disabled = !parts.veil;
        query.value='?'+param+'='+(ids.length===elements.length ? 'all' : ids.join(','))+
          '&fxkill='+parts.kill+'&fxlen='+parts.length;
      } else {
        if(parts.gold){ids.push(8);ids.sort((a,b)=>a-b);}
        const selection=ids.join(',');
        query.value='?ult=d'+(selection===ultDefault ? '' : '&ultparts='+(ids.length===elements.length+1 ? 'all' : selection));
        if(crowdLimit!==3)query.value+='&ultshadows='+crowdLimit;
        if(crowdEnding==='slash')query.value+='&ultend=slash';
      }
      query.title = query.value;
      copy.textContent = '複製';
    }
    for (const [btn, value] of [[off,false],[on,true]]) {
      btn.onclick = () => { elements.forEach(([key]) => { parts[key] = value; }); if(!shadow)parts.gold=value; refreshParts(); };
    }
    panel.onkeydown = e => {
      if (['Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.stopPropagation();
    };
    query.onfocus = () => query.select();
    copy.onclick = async event => {
      event.stopPropagation();
      const value = query.value;
      try { await navigator.clipboard.writeText(value); }
      catch {
        query.focus(); query.select();
        if (!document.execCommand('copy')) { copy.textContent = '手動複製'; return; }
      }
      if (query.value === value) copy.textContent = '已複製';
      focusGame();
    };
    fxMode.addEventListener('change', refreshParts);
    refreshParts();
    return refreshParts;
  }
  const refreshShadow = wireElements($('fxParts'),$('partChecks'),shadowElements,shadowParts,
    $('partsOff'),$('partsOn'),$('partsQuery'),$('copyParts'),'fxparts');
  const refreshUlt = wireElements($('ultParts'),$('ultChecks'),ultElements,ultParts,
    $('ultOff'),$('ultOn'),$('ultQuery'),$('copyUlt'),'ultparts');
  $('crowdCount').value=String(crowdLimit);
  $('crowdEnd').value=crowdEnding;
  $('crowdCount').onchange=$('crowdEnd').onchange=()=>{
    crowdLimit=Number($('crowdCount').value);crowdEnding=$('crowdEnd').value;
    refreshUlt();focusGame();
  };
  kill.onchange = length.onchange = () => {
    shadowParts.kill = kill.value; shadowParts.length = length.value;
    refreshShadow(); focusGame();
  };
  function selectPanel(ult) {
    $('ultShare').hidden=!ult;
    $('fxParts').hidden = ult; $('ultParts').hidden = !ult;
    $('crowdOptions').hidden=!ult;
    press($('shadowTab'), !ult); press($('ultTab'), ult);
  }
  $('shadowTab').onclick = () => selectPanel(false);
  $('ultTab').onclick = () => selectPanel(true);
  selectPanel(!QP.has('fxparts') || QP.has('ultparts') || QP.has('ult'));
  const professions = ['nin', 'ronin', 'xian', 'biao'];
  const heroes = choices($('heroChoices'), professions.map(id => [id, HERO_NAMES[id]]), id => {
    if (heroKey !== id) setHero(id);
  });
  const moreHeroes = $('moreHeroes');
  for (const [id, name] of Object.entries(HERO_NAMES)) {
    if (!professions.includes(id)) moreHeroes.add(new Option(name, id));
  }
  moreHeroes.addEventListener('change', () => { setHero(moreHeroes.value); focusGame(); });
  const lookSelect = $('arenaLook');
  LOOKS.forEach((option, i) => lookSelect.add(new Option(((i+1)%10) + ' ' + option.name, i)));
  lookSelect.addEventListener('change', () => { setLook(Number(lookSelect.value)); focusGame(); });
  for (const select of [lookSelect, moreHeroes]) {
    select.addEventListener('keydown', e => {
      if (['ArrowDown','ArrowUp','Space','Enter'].includes(e.code)) e.stopPropagation();
    });
  }
  const risk = $('riskToggle'), sound = $('sndBtn');
  $('tn-shadowchg').addEventListener('keydown', e => {
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)) e.stopPropagation();
  });
  risk.onclick = () => setRisk(NIN.risk === 'off' ? 'dodge' : 'off');

  const full = $('fullscreen');
  if (!document.fullscreenEnabled) full.disabled = true;
  full.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await room.requestFullscreen();
  };
  document.addEventListener('fullscreenchange', () => {
    const active = document.fullscreenElement === room;
    press(full, active);
    text(full, active ? '離開全螢幕' : '全螢幕');
    focusGame();
  });

  const commands = [
    { id:'attack', key:'J / Space', label:'攻擊', down:() => attackDown(null), up:attackUp },
    { id:'roll', key:'K / Shift', label:'翻滾', down:dodgeDown },
    { id:'shadow', key:'E', label:'影襲', down:() => skillDown(0) },
    { id:'smoke', key:'Q', label:'煙幕', down:() => skillDown(1) },
    { id:'ult', key:'R', label:'奧義', down:() => skillDown('ult') }
  ];
  const actions = commands.map(({ id, key, label, down, up }, i) => {
    const slot = document.createElement('div');
    slot.className = 'action-slot';
    $('actions').appendChild(slot);
    const cast = button(slot, '');
    cast.id = 'cast-' + id;
    cast.className = 'cast';
    if (up) {
      // 與畫面觸控鍵共用按住／放開，滑鼠移出按鈕也能正常收招。
      tbtn(cast, down, up);
      cast.addEventListener('click', e => { if (!e.detail) { down(); up(); } });
    } else cast.addEventListener('click', down);
    const name = document.createElement('b'), keyCap = document.createElement('kbd'), status = document.createElement('small');
    name.textContent = label;
    keyCap.textContent = key;
    if (id === 'attack') {
      const hold = document.createElement('span');
      hold.className = 'hold-hint';
      hold.textContent = '按住蓄力';
      keyCap.appendChild(hold);
    }
    cast.append(name, keyCap, status);
    let toggle;
    if (i >= 2) {
      toggle = button(slot, id === 'ult' ? '氣常滿' : '無冷卻', () => { TESTKIT.toggle(id); refresh(); });
      toggle.id = 'nocd-' + id;
      toggle.className = 'bypass';
    }
    return { id, slot, cast, name, status, toggle };
  });

  const stockHud = $('shadowStockHud'), stockCard = actions[2].status, touchShadow = $('bSk0');
  const hudPips = stockHud.querySelector('.stock-pips');
  // Shared HUD updates the touch button's label, so its pips use pseudo-elements.
  let lastStockDisplay;
  function showShadowStock() {
    const active = heroKey === 'nin';
    const cap = TUNE.shadowchg, count = shadowStock();
    const progress = count===cap || TUNE.tcd<=0 ? 0 : clamp(1-Math.max(0,P.cd[0])/TUNE.tcd,0,1);
    const fill = (100*(count+progress)/cap).toFixed(1)+'%';
    const display = active ? [cap,count,fill].join('/') : '';
    if (display===lastStockDisplay) return;
    lastStockDisplay=display;
    stockHud.hidden = !active;
    stockCard.classList.toggle('stock-pips', active);
    touchShadow.classList.toggle('touch-stock', active);
    if (!active) {
      stockCard.removeAttribute('aria-label');
      touchShadow.removeAttribute('aria-label');
      return;
    }
    for(const el of [hudPips,stockCard,touchShadow]){
      el.dataset.empty = '◇'.repeat(cap);
      el.dataset.full = '◆'.repeat(cap);
      el.style.setProperty('--filled',fill);
      el.setAttribute('aria-label', '影襲充能 '+count+'／'+cap);
    }
  }
  let lastHero, lastLook;
  const seconds = cd => cd > 0 ? Math.ceil(cd) + ' 秒' : '就緒';
  function refresh() {
    const kit = ST(), unlimited = TESTKIT.state();
    if (lastHero !== heroKey) {
      mark(heroes, heroKey);
      const extra = !professions.includes(heroKey);
      moreHeroes.value = extra ? heroKey : '';
      moreHeroes.classList.toggle('selected', extra);
      lastHero = heroKey;
      risk.disabled = heroKey !== 'nin';
      for (let i = 2; i < actions.length; i++) {
        const action = actions[i], isUlt = i === 4;
        const move = isUlt ? kit.ult : kit.skills?.[i-2];
        const name = isUlt ? '奧義' : (move?.name || '技能' + (i-1));
        text(action.name, name);
        action.cast.disabled = action.toggle.disabled = !move;
        action.cast.title = move?.name || '此角色無此招式';
        action.toggle.setAttribute('aria-label', name + action.toggle.textContent);
      }
      text(actions[1].name, heroKey === 'biao' ? '架擋' : '翻滾');
    }
    if (lastLook !== look) { lookSelect.value = look; lastLook = look; }
    press(risk, heroKey === 'nin' && NIN.risk !== 'off');
    press(sound, soundOn);
    text(actions[0].status, P.holding ? '蓄力中' : canAttack() ? '就緒' : '收招中');
    const charges = heroKey === 'nin' && TUNE.chg > 0;
    const count = charges ? Math.max(0, Math.min(TUNE.chg, Math.floor(NIN.chg + 1e-6))) : 0;
    let rollStatus = seconds(P.dodgeCd);
    if (charges) rollStatus = TUNE.chg <= 5 ? '◆'.repeat(count) + '◇'.repeat(TUNE.chg-count) : count + '/' + TUNE.chg;
    text(actions[1].status, rollStatus);
    showShadowStock();
    for (let i = 2; i < actions.length; i++) {
      const { cast, slot, toggle, status, id } = actions[i];
      const on = unlimited[id] && !cast.disabled;
      press(toggle, unlimited[id]);
      slot.classList.toggle('unlimited', on);
      const ready = i === 4 ? '氣 ' + Math.floor(P.qi) + '%' : seconds(P.cd[i-2]);
      text(status, i===2 && heroKey==='nin' ? '' : cast.disabled ? '無此招式' : ready);
    }
  }
  function tick() { refresh(); requestAnimationFrame(tick); }
  tick();
  // 工具列換行或招式名稱改變，也會改變遊戲區的可用高度。
  new ResizeObserver(resize).observe(arena);
}
