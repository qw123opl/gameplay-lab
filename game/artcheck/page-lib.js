// 驗收工具的頁面端函式庫。由 run.js 注入 game/index.html，不屬於遊戲本體。
// 用法見 README.md。這個檔案由審核方維護，實作方不要修改。
(function () {
  const W = 960, HGT = 600; // 桌機版遊戲畫面的實際大小（#view 最寬 960、16:10）
  const ART = (window.ART = { W, H: HGT, errors: [] });
  window.addEventListener('error', e => ART.errors.push(String(e.message)));

  // ---------- 畫面轉接層 ----------
  // 風格頁可以完全換掉繪圖方式，只要提供 window.STYLE_API（介面見 docs/assassin-art/styles/CONTRACT.md）。
  // 主遊戲頁沒有 STYLE_API，這裡用 three.js 的預設實作。
  const has = n => { try { return typeof eval(n) != 'undefined'; } catch (e) { return false; } };
  function defaultAdapter() {
    const objs = g => {
      if (g == 'hero') return [H.root, SC.mesh].concat(has('CP') && CP.mesh && CP.mesh.visible ? [CP.mesh] : []);
      if (g == 'trail') return [TR.mesh];
      if (g == 'ghost') return GH.map(q => q.g);
      if (g == 'backarc') return enemies.map(e => e.bk).filter(Boolean);
      if (g == 'tele') return enemies.map(e => e.tele);
      if (g == 'enemies') return enemies.map(e => e.root).concat(enemies.map(e => e.bars));
      if (g == 'fx') { const o = [TR.mesh].concat(sparks.map(q => q.m), rings.map(q => q.m), GH.map(q => q.g)); scene.traverse(q => { if (q.name && q.name.indexOf('fx:') == 0) o.push(q); }); return o; }
      if (g.indexOf(',') > 0) return [].concat(...g.split(',').map(objs));
      const o = []; scene.traverse(q => { if (q.name && q.name.indexOf(g) == 0) o.push(q); }); return o;
    };
    let saved = null;
    return {
      canvas: renderer.domElement, render: () => composer.render(), frame: dt => pose(dt),
      hide(g) { const o = objs(g); saved = o.map(q => [q, q.visible]); o.forEach(q => (q.visible = false)); renderer.shadowMap.autoUpdate = false; return o.length; },
      restore() { if (saved) saved.forEach(([q, v]) => (q.visible = v)); saved = null; renderer.shadowMap.autoUpdate = true; renderer.shadowMap.needsUpdate = true; },
      resetFx() { for (const a of [sparks, rings, dusts]) for (const q of a) q.m.visible = false; for (const G of GH) { G.g.visible = false; G.life = 0; } SC.init = false; if (has('CP')) CP.init = false; camT.x = P.x * .55; camT.z = P.z * .55; },
      toScreen(x, y, z) { const v = new THREE.Vector3(x, y, z).project(cam); return [(v.x * .5 + .5), (-v.y * .5 + .5)]; },
      stats() { const i = renderer.info; i.autoReset = false; i.reset(); composer.render(); const r = { calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, texs: i.memory.textures }; i.autoReset = true; return r; },
    };
  }

  // ---------- 固定環境 ----------
  ART.init = function () {
    ART.S = window.STYLE_API || defaultAdapter();
    window.__manual = true;
    // 固定亂數，讓同一個場景每次跑出一樣的畫面
    let s = 12345;
    Math.random = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    ART.reseed = v => { s = v >>> 0; };
    const st = document.createElement('style');
    st.textContent = `#view{position:fixed!important;left:0;top:0;width:${W}px!important;height:${HGT}px!important;z-index:99;border-radius:0!important}`;
    document.head.appendChild(st);
    soundOn = false;
    // 音效初始化會用 Math.random() 填一秒噪音，抽幾次取決於音效卡取樣率（44.1k／48k），
    // 會讓不同機器的遊戲亂數錯開。驗收時先用獨立亂數把音效初始化掉。
    if (typeof ensureAudio == 'function') { const mr = Math.random; let q = 1; Math.random = () => ((q = (q * 69069 + 1) >>> 0) / 4294967296); try { ensureAudio(); } catch (e) { } Math.random = mr; }
    if (typeof resize == 'function') resize(); window.dispatchEvent(new Event('resize'));
    ART.cv = document.createElement('canvas'); ART.cv.width = W; ART.cv.height = HGT;
    ART.cx = ART.cv.getContext('2d', { willReadFrequently: true });
    return [ART.S.canvas.width, ART.S.canvas.height];
  };

  // ---------- 場景 ----------
  // o: {px,pz,aim,rage,look,enemies:[{x,z,face,elite,hp}]}，沒列到的敵人會被停到畫面外
  ART.reset = function (o) {
    o = o || {}; ART.reseed(o.seed || 12345);
    if (heroKey != 'nin') setHero('nin');
    if (!window.STYLE_API && o.look) setLook(o.look - 1); else if (!window.STYLE_API) setLook(0);
    setPreset('fast'); setPlan('f'); setRisk('dodge'); heroChanged();
    Object.assign(P, { x: o.px || 0, z: o.pz || 0, vx: 0, vz: 0, aim: o.aim || 0, atk: null, combo: 0, comboT: 0, dodge: null, dodgeCd: 0, freeze: 0, hp: 100, hurtT: 0, iframe: 0, lock: 0, invuln: 0, chain: null, qi: o.qi || 0, holding: false, holdT: 0, recoil: 0, sinceDodge: 9, time: 0, walk: 0, moving: 0 });
    P.cd = [0, 0]; buffer = 0; slowmo = 0; trauma = 0; zoomP = 0; attacker = null; try { kick.set(0, 0, 0); hitLight.intensity = 0; } catch (e) { }
    for (const k in keys) keys[k] = false;
    NIN.edge = o.rage ? 99 : 0; NIN.rage = o.rage ? 1 : 0; NIN.chg = TUNE.chg; NIN.pflock = 0;
    const list = o.enemies || [];
    ART.parked = [];
    enemies.forEach((e, i) => {
      const d = list[i];
      if (d) { resetEnemy(e, d.x, d.z, !!d.elite); e.face = d.face == null ? Math.PI : d.face; e.cd = d.cd == null ? 99 : d.cd; if (d.hp != null) e.hp = d.hp; if (d.mark != null) { e.mark = d.mark; e.markT = 99; } }
      else { resetEnemy(e, 60, 0, false); e.cd = 99; ART.parked.push(e); }
    });
    resetKits(); ART.S.resetFx && ART.S.resetFx();
    ART.step(1 / 60, 30); // 讓綾巾與鏡頭穩定下來
  };
  ART.step = function (dt, n) {
    for (let i = 0; i < (n || 1); i++) {
      update(dt);
      for (const e of ART.parked) { e.x = 60; e.z = 0; e.vx = e.vz = 0; e.cd = 99; e.state = 'idle'; }
      ART.S.frame(dt);
    }
  };
  ART.keys = function (o) { for (const k in o) keys[k] = o[k]; };

  // ---------- 遊戲性軌跡 ----------
  // 只跑 update()（遊戲邏輯），不跑畫面；把純畫面的函式換成空函式，所以畫面怎麼畫都不影響結果。
  ART.trace = function (n) {
    const STUB = ['spark', 'ring', 'dust', 'banner', 'play', 'hud', 'ghost'], keep = {};
    for (const k of STUB) if (typeof window[k] == 'function') { keep[k] = window[k]; window[k] = () => { }; }
    let perfects = 0; const pd = window.perfectDodge; window.perfectDodge = function () { perfects++; return pd.apply(this, arguments); };
    ART.reset({ enemies: [{ x: 4, z: 0, cd: 1 }, { x: -4, z: 2, cd: 2 }, { x: 0, z: -4, cd: 3 }, { x: 5, z: 4, cd: 2 }, { x: -5, z: -3, cd: 3, elite: 1 }] }); ART.parked = [];
    ART.reseed(777); kills = 0;
    let s = 4242; const r = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
    const KS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'], rows = [], f4 = v => Math.round(v * 1e4) / 1e4; let hold = 0;
    for (let f = 0; f < n; f++) {
      if (f % 24 == 0) { for (const k of KS) keys[k] = false; keys[KS[(r() * 4) | 0]] = true; }
      if (hold > 0) { if (--hold == 0) attackUp(); }
      else {
        const q = r();
        if (q < .07) { attackDown(null); attackUp(); } else if (q < .075) { attackDown(null); hold = 60; }
        else if (q < .09) dodgeDown(); else if (q < .1) skillDown(0); else if (q < .104) skillDown(1); else if (q < .106) { P.qi = 100; skillDown('ult'); }
        // 照時機翻滾：有敵人衝到身邊時翻滾，製造完美閃避
        for (const e of enemies) if (e.state == 'lunge' && Math.hypot(e.x - P.x, e.z - P.z) < 2.6 && r() < .5) dodgeDown();
      }
      update(1 / 60);
      rows.push([f4(P.x), f4(P.z), f4(P.hp), f4(P.qi), P.atk ? P.atk.name : '-', P.dodge ? 1 : 0, f4(P.cd[0]), f4(P.cd[1]), f4(NIN.edge), f4(NIN.chg), kills].concat(...enemies.map(e => [f4(e.x), f4(e.z), f4(e.hp), e.state, e.dead ? 1 : 0])).join(','));
    }
    for (const k of KS) keys[k] = false;
    for (const k in keep) window[k] = keep[k]; window.perfectDodge = pd;
    return { rows, kills, perfects };
  };

  // ---------- 取像 ----------
  ART.grab = function () {
    ART.S.render();
    ART.cx.drawImage(ART.S.canvas, 0, 0, W, HGT);
    return ART.cx.getImageData(0, 0, W, HGT);
  };
  ART.png = function () { ART.S.render(); ART.cx.drawImage(ART.S.canvas, 0, 0, W, HGT); return ART.cv.toDataURL('image/png'); };

  // 遮罩：同一格畫面，把目標群組藏起來再畫一次，兩張不一樣的像素就是目標佔的像素。
  // 群組：hero（刺客本體與布料）、enemies、fx（所有招式特效）、tele（敵人預警）、backarc（背部弧線）、trail、ghost
  ART.mask = function (sel, thr) {
    const a = ART.grab();
    const count = ART.S.hide(sel);
    const b = ART.grab();
    ART.S.restore();
    const a2 = ART.grab(); // 再畫一次原圖：兩次原圖不一致的像素是雜訊，不算進遮罩
    const n = W * HGT, m = new Uint8Array(n); thr = thr || 24;
    let area = 0, x0 = W, x1 = -1, y0 = HGT, y1 = -1, noise = 0;
    for (let i = 0; i < n; i++) {
      const j = i * 4, d = Math.abs(a.data[j] - b.data[j]) + Math.abs(a.data[j + 1] - b.data[j + 1]) + Math.abs(a.data[j + 2] - b.data[j + 2]);
      if (d > thr) {
        if (Math.abs(a.data[j] - a2.data[j]) + Math.abs(a.data[j + 1] - a2.data[j + 1]) + Math.abs(a.data[j + 2] - a2.data[j + 2]) > 6) { noise++; continue; }
        m[i] = 1; area++; const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    ART.noise = noise;
    return { m, area, x0, x1, y0, y1, img: a, bg: b, count };
  };

  // ---------- 量測 ----------
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  const lum = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
  function hsv(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d > 1e-6) { if (mx == r) h = ((g - b) / d) % 6; else if (mx == g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, mx ? d / mx : 0, mx]; }
  ART.hsv = hsv;
  const inHue = (h, lo, hi) => (lo <= hi ? h >= lo && h <= hi : h >= lo || h <= hi);
  // 色相帶：赤 335–12、金 40–58、橙紅（警示）12–32、青 180–205
  ART.BANDS = { red: [335, 12], gold: [40, 58], warn: [8, 32], cyan: [180, 205] };

  ART.measure = function (M) {
    const d = M.img.data, bgd = M.bg.data, r = { area: M.area, cover: +(M.area / (W * HGT) * 100).toFixed(3), w: M.x1 - M.x0 + 1, h: M.y1 - M.y0 + 1, objects: M.count };
    if (!M.area) { r.w = r.h = 0; return r; }
    let L = 0, Lb = 0, sat = 0, band = { red: 0, gold: 0, warn: 0, cyan: 0 }, white = 0, lmax = 0;
    const ls = [];
    for (let i = 0; i < M.m.length; i++) if (M.m[i]) {
      const j = i * 4, l = lum(d[j], d[j + 1], d[j + 2]); L += l; ls.push(l); if (l > lmax) lmax = l;
      Lb += lum(bgd[j], bgd[j + 1], bgd[j + 2]); // 同一批像素在「沒有目標物件」時的亮度＝被它蓋住的背景
      const [h, s, v] = hsv(d[j], d[j + 1], d[j + 2]);
      if (s >= .45 && v >= .3) { sat++; for (const k in band) if (inHue(h, ART.BANDS[k][0], ART.BANDS[k][1])) band[k]++; }
      if (s < .2 && v > .8) white++;
    }
    L /= M.area; Lb /= M.area; ls.sort((a, b) => a - b);
    const hi = Math.max(L, Lb), lo = Math.min(L, Lb);
    r.lum = +L.toFixed(4); r.bgLum = +Lb.toFixed(4);
    r.contrast = +((hi + .05) / (lo + .05)).toFixed(3); // WCAG 對比公式：目標物件對被它蓋住的背景
    r.lumP90 = +ls[Math.floor(ls.length * .9)].toFixed(4);
    r.satShare = +(sat / M.area).toFixed(3);
    for (const k in band) r[k + 'Share'] = +(band[k] / M.area).toFixed(3);
    r.whiteShare = +(white / M.area).toFixed(3);
    return r;
  };
  // 邊緣可讀性：遮罩邊界上，內外亮度比 ≥ 1.25 的邊界像素比例。黑衣站在暗地上時，這個數字低代表輪廓糊在地板裡。
  ART.edge = function (M) {
    const d = M.img.data, bgd = M.bg.data; let n = 0, ok = 0;
    for (let y = Math.max(1, M.y0); y <= Math.min(HGT - 2, M.y1); y++) for (let x = Math.max(1, M.x0); x <= Math.min(W - 2, M.x1); x++) {
      const i = y * W + x; if (!M.m[i]) continue;
      if (M.m[i - 1] && M.m[i + 1] && M.m[i - W] && M.m[i + W]) continue;
      const j = i * 4, a = lum(d[j], d[j + 1], d[j + 2]), b = lum(bgd[j], bgd[j + 1], bgd[j + 2]);
      n++; if ((Math.max(a, b) + .05) / (Math.min(a, b) + .05) >= 1.25) ok++;
    }
    return n ? +(ok / n).toFixed(3) : 0;
  };
  ART.info = function () { return ART.S.stats ? ART.S.stats() : {}; };

  // 手感鎖：數值表與關鍵函式的指紋。美術工作不應該改到這些。
  function h32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
  ART.lock = function () {
    const S = HEROES.nin.style, num = {};
    for (const k of ['speed', 'stride', 'su', 'rc', 'backArc', 'charged']) num[k] = S[k];
    num.dodge = S.dodge; num.mv = S.mv; num.cds = S.skills.map(k => k.cd);
    const out = { numbers: h32(JSON.stringify([MOVES, TUNE_DEF, PRESETS, PLANS, CFG, PROJ, num, VH, [CAMOFF.x, CAMOFF.y, CAMOFF.z], ARENA])), fns: {} };
    for (const f of [update, updatePlayer, updateEnemy, doHits, hitEnemy, startAttack, beginMove, startDodge, contact, perfectDodge, hurtPlayer, atkP, weaponAt, canAttack, canDodge, trySkill, ninTick, grant]) out.fns[f.name] = h32(f.toString());
    out.style = h32(Object.keys(S).map(k => typeof S[k] == 'function' ? k + S[k].toString() : '').join('|') + S.skills.map(k => k.use.toString()).join('|') + S.ult.use.toString());
    return out;
  };
})();

// ---------- 對照圖（contact sheet） ----------
(function () {
  const ART = window.ART, W = ART.W, HGT = ART.H;
  ART.screenOf = function (x, y, z) { const v = ART.S.toScreen(x, y, z); return [Math.round(v[0] * W), Math.round(v[1] * HGT)]; };
  ART.tiles = [];
  // 以世界座標 (x,z) 為中心裁一塊目前畫面，存進對照圖佇列
  ART.tile = function (label, x, z, w, h) {
    ART.S.render(); w = w || 360; h = h || 260;
    const [sx, sy] = ART.screenOf(x == null ? P.x : x, .8, z == null ? P.z : z);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.drawImage(ART.S.canvas, sx - w / 2, sy - h / 2, w, h, 0, 0, w, h);
    ART.tiles.push({ c, label });
  };
  ART.sheet = function (cols) {
    const t = ART.tiles; ART.tiles = []; if (!t.length) return null; cols = cols || Math.min(4, t.length);
    const w = t[0].c.width, h = t[0].c.height, rows = Math.ceil(t.length / cols), c = document.createElement('canvas');
    c.width = cols * w; c.height = rows * (h + 26); const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height);
    g.font = '15px sans-serif'; g.textBaseline = 'middle';
    t.forEach((q, i) => { const x = (i % cols) * w, y = ((i / cols) | 0) * (h + 26); g.drawImage(q.c, x, y + 26); g.fillStyle = '#eee'; g.fillText(q.label, x + 8, y + 13); g.strokeStyle = '#333'; g.strokeRect(x + .5, y + 26.5, w - 1, h - 1); });
    return c.toDataURL('image/png');
  };
  // 一招的逐格量測：trigger() 之後每格量目標物件的面積，回傳整條時間序列與出招視窗
  ART.series = function (sel, trigger, frames, opt) {
    opt = opt || {}; const dt = 1 / 60, out = []; let atk = null;
    trigger();
    for (let f = 0; f < frames; f++) {
      ART.step(dt, 1);
      if (P.atk && !atk) atk = { f0: f, su: P.atk.su, ac: P.atk.ac, rc: P.atk.rc, name: P.atk.name };
      const r = opt.noMask ? { area: 0, cover: 0 } : ART.measure(ART.mask(sel, opt.thr));
      out.push({ f, area: r.area, cover: r.cover, contrast: r.contrast || 0, red: r.redShare || 0, white: r.whiteShare || 0, gold: r.goldShare || 0, lumP90: r.lumP90 || 0, w: r.w, h: r.h, freeze: P.freeze > 0 ? 1 : 0 });
      if (opt.tileAt && opt.tileAt.indexOf(f) >= 0) ART.tile((opt.tag || sel) + ' 第 ' + f + ' 格', opt.tx, opt.tz);
    }
    let pk = 0; out.forEach((o, i) => { if (o.area > out[pk].area) pk = i; });
    const peak = out[pk], on = out.filter(o => o.area > Math.max(40, peak.area * .1));
    const res = { atk, peakFrame: peak.f, peakArea: peak.area, peakCover: peak.cover, peakRed: peak.red, peakWhite: peak.white, peakGold: peak.gold, peakLumP90: peak.lumP90, peakContrast: peak.contrast, peakW: peak.w, peakH: peak.h,
      firstFrame: on.length ? on[0].f : -1, lastFrame: on.length ? on[on.length - 1].f : -1, lifeFrames: on.length, series: out.map(o => o.area) };
    if (atk) { res.activeFrom = atk.f0 + Math.round(atk.su * 60); res.activeTo = atk.f0 + Math.round((atk.su + atk.ac) * 60); res.peakInActive = peak.f >= res.activeFrom - 1 && peak.f <= res.activeTo + 2 ? 1 : 0; res.tailFrames = Math.max(0, res.lastFrame - res.activeTo); }
    return res;
  };
})();
