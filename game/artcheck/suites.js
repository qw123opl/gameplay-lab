// 驗收套件。每個套件對應規格書（docs/assassin-art/）的一個批次。
// 由審核方維護：實作方可以跑、可以讀，不要改門檻。覺得門檻不合理，在 PR 說明裡提出。
const fs = require('fs'), path = require('path');
const DIRS = [['東', 0], ['東南', Math.PI / 4], ['南', Math.PI / 2], ['西南', Math.PI * 3 / 4], ['西', Math.PI], ['西北', -Math.PI * 3 / 4], ['北', -Math.PI / 2], ['東北', -Math.PI / 4]];
const agg = (rows, key, fn) => +fn(...rows.map(r => r[key])).toFixed(3);

// ---- 共用場景 ----
async function hero8(ctx, rage, sheet) {
  const rows = await ctx.page.evaluate(([dirs, rage]) => dirs.map(([n, a]) => {
    ART.reset({ aim: a, rage });
    const M = ART.mask('hero'), r = ART.measure(M); r.edge = ART.edge(M); r.dir = n; r.accentPx = Math.round(r.redShare * r.area);
    ART.tile('朝' + n + (rage ? '（殺機）' : ''), 0, 0, 240, 200); return r;
  }), [DIRS, rage]);
  ctx.savePng(sheet, await ctx.page.evaluate('ART.sheet(4)'));
  return { minH: agg(rows, 'h', Math.min), maxH: agg(rows, 'h', Math.max), minArea: agg(rows, 'area', Math.min), minContrast: agg(rows, 'contrast', Math.min), minEdge: agg(rows, 'edge', Math.min), minAccentPx: agg(rows, 'accentPx', Math.min), maxWhite: agg(rows, 'whiteShare', Math.max), maxLum: agg(rows, 'lum', Math.max), minRed: agg(rows, 'redShare', Math.min), maxRed: agg(rows, 'redShare', Math.max), rows };
}
async function scarfRun(ctx) {
  return ctx.page.evaluate(() => {
    ART.reset({ aim: 0 }); ART.keys({ KeyD: true }); ART.step(1 / 60, 40);
    const M = (function () { return ART.mask('scarf'); })();
    const r = ART.measure(M); ART.tile('向東跑 40 格'); ART.keys({ KeyD: false });
    const H0 = ART.measure(ART.mask('hero'));
    return { scarfArea: r.area, scarfLen: r.w, scarfRed: r.redShare, scarfContrast: r.contrast, heroH: H0.h, ratio: +(r.w / H0.h).toFixed(3) };
  });
}
// 一招的逐格量測。o:{sel, combo, enemy, frames, rage, tag}
async function move(ctx, o) {
  const m = await ctx.page.evaluate(o => {
    const A = o.aim || 0, EN = o.enemy ? [{ x: Math.cos(A) * o.enemy, z: Math.sin(A) * o.enemy, face: A + Math.PI }] : [];
    ART.reset({ aim: A, rage: o.rage, enemies: EN });
    P.combo = o.combo || 0; P.comboT = 1; if (o.pre) (0, eval)(o.pre);
    const trig = () => { if (o.trigger) (0, eval)(o.trigger); else { attackDown(A); attackUp(); } };
    const probe = ART.series(o.sel, trig, o.frames || 36, {});
    // 第二次：同樣的輸入重跑，在關鍵格截圖
    ART.reset({ aim: A, rage: o.rage, enemies: EN });
    P.combo = o.combo || 0; P.comboT = 1; if (o.pre) (0, eval)(o.pre);
    const pk = probe.peakFrame, at = [Math.max(0, (probe.activeFrom || pk) - 2), pk, pk + 3, pk + 8];
    ART.series(o.sel, trig, Math.max(...at) + 1, { noMask: 1, tileAt: at, tag: o.tag, tx: o.enemy ? Math.cos(A) * o.enemy / 2 : 0, tz: o.enemy ? Math.sin(A) * o.enemy / 2 : 0 });
    probe.info = ART.info(); return probe;
  }, o);
  return m;
}

module.exports = {
  lock: {
    title: '手感鎖：美術工作不能改到手感數值',
    cases: [{
      id: 'lock', title: '數值表與關鍵函式指紋',
      run: ctx => ctx.page.evaluate('ART.lock()'),
      judge(m, ctx) {
        const f = path.join(ctx.dir, 'lock.json');
        if (ctx.UPDATE || !fs.existsSync(f)) { fs.writeFileSync(f, JSON.stringify(m, null, 1)); return [{ key: 'lock.json', op: '', val: '', got: '已寫入', pass: true }]; }
        const L = JSON.parse(fs.readFileSync(f, 'utf8')), rows = [{ key: '數值表', op: '==', val: L.numbers, got: m.numbers, pass: L.numbers === m.numbers, note: 'MOVES／TUNE_DEF／PRESETS／PLANS／鏡頭／場地' }];
        const ch = Object.keys(L.fns).filter(k => L.fns[k] !== m.fns[k]); if (L.style !== m.style) ch.push('刺客 style');
        rows.push({ key: '關鍵函式', op: '==', val: '未變動', got: ch.length ? ch.join('、') : '未變動', pass: !ch.length, review: true, note: ch.length ? '有變動不一定錯，但審核方要逐行看差異：只允許新增特效呼叫' : '' });
        return rows;
      },
    }],
  },
  smoke: {
    title: '冒煙測試：亂按 20 秒不出錯、不漏資源',
    cases: [{
      id: 'bot', title: '固定亂數的亂按機器人 1200 格',
      run: ctx => ctx.page.evaluate(() => {
        ART.reset({ enemies: [{ x: 4, z: 0, cd: 1 }, { x: -4, z: 2, cd: 2 }, { x: 0, z: -4, cd: 3 }, { x: 5, z: 4, cd: 2 }, { x: -5, z: -3, cd: 3, elite: 1 }] }); ART.parked = [];
        let s = 99; const r = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
        let a = null; const KS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
        for (let f = 0; f < 1200; f++) {
          if (f % 20 == 0) { for (const k of KS) keys[k] = false; keys[KS[(r() * 4) | 0]] = true; }
          const q = r(); if (q < .08) { attackDown(null); attackUp(); } else if (q < .1) dodgeDown(); else if (q < .11) skillDown(0); else if (q < .115) skillDown(1); else if (q < .118) { P.qi = 100; skillDown('ult'); }
          if (f == 600) { NIN.edge = 3; a = ART.info(); } // 前 600 格是暖機（物件池第一次建立），後 600 格才算成長
          ART.step(1 / 60, 1); if (f % 30 == 0) ART.S.render();
        }
        for (const k of KS) keys[k] = false; const b = ART.info();
        return { errors: ART.errors.length, geoGrowth: b.geos - a.geos, texGrowth: b.texs - a.texs, calls: b.calls, tris: b.tris, kills };
      }),
      expect: [['errors', '==', 0], ['geoGrowth', '<=', 2, '暖機後幾何體數量不能越跑越多（現況 2）'], ['texGrowth', '<=', 0], ['calls', '<=', 580, '單格繪製呼叫上限（現況 504）'], ['tris', '<=', 40000, '單格三角形上限（現況約 25600）']],
    }],
  },
  // ---- 現況量測（沒有門檻，用來訂門檻與做前後對照） ----
  base: {
    title: '現況量測',
    cases: [
      { id: 'arena', title: '標準場面：五隻敵人、背部弧線、預警', run: async ctx => {
        const m = await ctx.page.evaluate(() => {
          const out = {}, EN = [{ x: 3.2, z: .4, face: 0 }, { x: -4, z: 2, face: 2.2 }, { x: .5, z: -3.5, face: -1.2 }, { x: 5, z: 3.2, face: 1 }, { x: -5, z: -2.6, face: 3, elite: 1 }];
          for (const rage of [0, 1]) {
            ART.reset({ aim: 0, rage, enemies: EN }); const k = rage ? 'Rage' : '';
            let M = ART.mask('backarc'), r = ART.measure(M); out['arcCover' + k] = r.cover; out['arcContrast' + k] = r.contrast; out['arcGold' + k] = r.goldShare; out['arcCyan' + k] = r.cyanShare;
            M = ART.mask('hero'); r = ART.measure(M); out['heroCover' + k] = r.cover; out['heroContrast' + k] = r.contrast;
            const e = enemies[1]; e.state = 'windup'; e.stT = .3; e.la = Math.atan2(P.z - e.z, P.x - e.x); attacker = e; ART.step(1 / 60, 6);
            M = ART.mask('tele'); r = ART.measure(M); out['teleCover' + k] = r.cover; out['teleContrast' + k] = r.contrast; out['teleWarn' + k] = r.warnShare; out['teleRed' + k] = r.redShare;
            out['png' + k] = ART.png();
          }
          return out;
        });
        ctx.savePng('base-arena', m.png); ctx.savePng('base-arena-rage', m.pngRage); delete m.png; delete m.pngRage; return m; } },
      { id: 'hero-8dir', title: '刺客八方向站姿', run: ctx => hero8(ctx, 0, 'base-hero-8dir') },
      { id: 'hero-8dir-rage', title: '刺客八方向站姿（殺機）', run: ctx => hero8(ctx, 1, 'base-hero-8dir-rage') },
      { id: 'scarf', title: '跑動時的綾巾', run: async ctx => { const m = await scarfRun(ctx); ctx.savePng('base-scarf', await ctx.page.evaluate('ART.sheet(1)')); return m; } },
      { id: 'light', title: '輕擊第一段（空揮）', run: async ctx => { const m = await move(ctx, { sel: 'trail', combo: 0, tag: '輕擊一' }); ctx.savePng('base-light', await ctx.page.evaluate('ART.sheet(4)')); return m; } },
      { id: 'light-hit', title: '輕擊第一段（打中）', run: async ctx => { const m = await move(ctx, { sel: 'trail', combo: 0, enemy: 1.7, tag: '輕擊一命中' }); ctx.savePng('base-light-hit', await ctx.page.evaluate('ART.sheet(4)')); return m; } },
      { id: 'finisher', title: '第四段收尾（空揮）', run: async ctx => { const m = await move(ctx, { sel: 'trail', combo: 3, tag: '收尾' }); ctx.savePng('base-finisher', await ctx.page.evaluate('ART.sheet(4)')); return m; } },
    ],
  },
};

// ---- 各批次（門檻的由來見 docs/assassin-art/） ----
const sheetOf = async (ctx, name, cols) => ctx.savePng(name, await ctx.page.evaluate('ART.sheet(' + (cols || 4) + ')'));
const FX = id => 'trail,fx:' + id; // 每一批的新特效物件，name 一律以 fx:<批次代號> 開頭
Object.assign(module.exports, {
  b01: {
    title: 'B01 刺客本體可讀性',
    cases: [
      { id: 'b01-stand', title: '八方向站姿（一般）', run: ctx => hero8(ctx, 0, 'b01-stand'),
        expect: [['minH', '>=', 82, '身高不能縮（現況 86）'], ['maxH', '<=', 98, '身高不能放大（現況 93）'], ['minContrast', '>=', 1.6, '現況 1.10'], ['minEdge', '>=', 0.58, '現況 0.54'], ['minAccentPx', '>=', 350, '現況 213'], ['minRed', '>=', 0.12], ['maxRed', '<=', 0.4, '還是黑衣人，不是紅衣人'], ['maxWhite', '<=', 0.08], ['maxLum', '<=', 0.17, '不能靠整隻塗亮過關']] },
      { id: 'b01-stand-rage', title: '八方向站姿（殺機紅畫面）', run: ctx => hero8(ctx, 1, 'b01-stand-rage'),
        expect: [['minContrast', '>=', 1.45, '現況 1.12'], ['minEdge', '>=', 0.5, '現況 0.49'], ['minAccentPx', '>=', 350, '現況 213']] },
      { id: 'b01-scarf', title: '跑動時的綾巾', run: async ctx => { const m = await scarfRun(ctx); await sheetOf(ctx, 'b01-scarf', 1); return m; },
        expect: [['ratio', '>=', 0.9, '綾巾拖曳長度÷身高，現況 0.53'], ['scarfRed', '>=', 0.8], ['scarfContrast', '>=', 1.9, '現況 1.70']] },
    ],
  },
  b02: {
    title: 'B02 輕擊刀光（輕擊一、輕擊二）',
    cases: [
      { id: 'b02-light', title: '輕擊一空揮', run: async ctx => { const m = await move(ctx, { sel: FX('b02'), combo: 0, tag: '輕擊一' }); await sheetOf(ctx, 'b02-light'); return m; },
        expect: [['peakInActive', '==', 1, '最大的一格要落在判定時間內'], ['peakCover', 'between', [1.0, 2.4], '佔畫面百分比，現況 0.71'], ['peakRed', '>=', 0.5, '現況 0.07'], ['peakWhite', '<=', 0.25], ['peakLumP90', '>=', 0.32, '要有亮芯，現況 0.30'], ['peakContrast', '>=', 2.0], ['tailFrames', '<=', 6, '判定結束後 0.1 秒內消失']] },
      { id: 'b02-light2', title: '輕擊二空揮', run: async ctx => { const m = await move(ctx, { sel: FX('b02'), combo: 1, tag: '輕擊二' }); await sheetOf(ctx, 'b02-light2'); return m; },
        expect: [['peakInActive', '==', 1], ['peakCover', 'between', [1.0, 2.4]], ['peakRed', '>=', 0.5], ['tailFrames', '<=', 6]] },
      { id: 'b02-light-sw', title: '輕擊一空揮（朝西南，檢查方向沒寫死）', run: async ctx => { const m = await move(ctx, { sel: FX('b02'), combo: 0, aim: Math.PI * 3 / 4, tag: '輕擊一朝西南' }); await sheetOf(ctx, 'b02-light-sw'); return m; },
        expect: [['peakInActive', '==', 1], ['peakCover', 'between', [1.0, 2.4]], ['peakRed', '>=', 0.5]] },
      { id: 'b02-light-rage', title: '輕擊一空揮（殺機紅畫面）', run: async ctx => { const m = await move(ctx, { sel: FX('b02'), combo: 0, rage: 1, tag: '輕擊一殺機' }); await sheetOf(ctx, 'b02-light-rage'); return m; },
        expect: [['peakCover', 'between', [1.0, 2.4]], ['peakContrast', '>=', 1.8, '紅畫面裡刀光還是要跳出來']] },
      { id: 'b02-light-hit', title: '輕擊一命中（只出對照圖，人工看清單）', run: async ctx => { const m = await move(ctx, { sel: FX('b02'), combo: 0, enemy: 1.7, tag: '輕擊一命中' }); await sheetOf(ctx, 'b02-light-hit'); return { peakCover: m.peakCover, tailFrames: m.tailFrames }; },
        expect: [['peakCover', '<=', 3.0, '命中時也不能蓋住敵人']] },
    ],
  },
});

// ---- 風格頁用的套件：遊戲性不變、操作全在、標準畫面 ----
// 用法：node game/artcheck/run.js --page game/styles/<代號>/index.html trace controls show smoke
const TRACE_FRAMES = 2400;
Object.assign(module.exports, {
  trace: {
    title: '遊戲性軌跡：同樣的輸入，玩家與敵人每一格的狀態要和主遊戲完全一樣',
    cases: [{
      id: 'trace', title: '固定輸入 2400 格（40 秒），涵蓋移動、連段、蓄力、翻滾、完美閃避、兩個技能、奧義、殺機',
      run: ctx => ctx.page.evaluate(n => ART.trace(n), TRACE_FRAMES),
      judge(m, ctx) {
        const f = path.join(ctx.dir, 'trace.json');
        if (ctx.UPDATE || !fs.existsSync(f)) { fs.writeFileSync(f, JSON.stringify(m)); return [{ key: 'trace.json', op: '', val: '', got: '已寫入（' + m.rows.length + ' 格）', pass: true }]; }
        const ref = JSON.parse(fs.readFileSync(f, 'utf8')); let bad = -1;
        for (let i = 0; i < ref.rows.length; i++) if (ref.rows[i] !== m.rows[i]) { bad = i; break; }
        return [
          { key: '第一個不一致的格', op: '==', val: -1, got: bad, pass: bad < 0, note: bad < 0 ? '' : '主遊戲：' + ref.rows[bad] + '　這頁：' + m.rows[bad] },
          { key: '擊倒數', op: '==', val: ref.kills, got: m.kills, pass: ref.kills === m.kills },
          { key: '完美閃避次數', op: '==', val: ref.perfects, got: m.perfects, pass: ref.perfects === m.perfects },
        ];
      },
    }],
  },
  controls: {
    title: '操作：鍵盤、滑鼠、觸控按鍵都要能用',
    cases: [{
      id: 'controls', title: '用真的輸入事件逐一按',
      async run(ctx) {
        const p = ctx.page, out = {};
        const fresh = () => p.evaluate(() => { ART.reset({ enemies: [{ x: 2.4, z: 0, face: 0 }] }); });
        const run = n => p.evaluate(n => ART.step(1 / 60, n), n); // 遊戲時間手動前進，不受無頭瀏覽器幀率影響
        const st = () => p.evaluate(() => ({ x: +P.x.toFixed(3), atk: P.atk ? P.atk.name : '', dodge: !!P.dodge, cd0: +P.cd[0].toFixed(2), cd1: +P.cd[1].toFixed(2), smoke: !!SMOKE.on, chain: !!P.chain, z: +P.z.toFixed(3) }));
        const vb = await p.evaluate(() => { const r = document.getElementById('view').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        const key = async (k, n) => { await p.keyboard.down(k); await run(n || 3); await p.keyboard.up(k); await run(3); };
        await fresh(); await key('KeyD', 24); out.walkD = (await st()).x > 0.5;
        await fresh(); await key('KeyS', 24); out.walkS = (await st()).z > 0.5;
        await fresh(); await p.keyboard.down('KeyJ'); await run(2); out.attackJ = !!(await st()).atk; await p.keyboard.up('KeyJ');
        await fresh(); await p.keyboard.down('Space'); await run(2); out.attackSpace = !!(await st()).atk; await p.keyboard.up('Space');
        await fresh(); await p.keyboard.down('KeyJ'); await run(66); await p.keyboard.up('KeyJ'); await run(30); out.charge = (await st()).atk == 'flurry';
        await fresh(); await p.keyboard.down('ShiftLeft'); await run(2); out.dodgeShift = (await st()).dodge; await p.keyboard.up('ShiftLeft');
        await fresh(); await p.keyboard.down('KeyK'); await run(2); out.dodgeK = (await st()).dodge; await p.keyboard.up('KeyK');
        await fresh(); await key('KeyE'); out.skill1 = (await st()).cd0 > 0;
        await fresh(); await key('KeyQ'); out.skill2 = (await st()).smoke;
        await fresh(); await p.evaluate(() => { P.qi = 100; }); await key('KeyR'); out.ult = (await st()).chain;
        await fresh(); await p.mouse.move(vb.x + 150, vb.y); await p.mouse.down(); await run(2); out.mouseL = !!(await st()).atk; await p.mouse.up();
        await fresh(); await p.mouse.move(vb.x + 150, vb.y); await p.mouse.down({ button: 'right' }); await run(2); out.mouseR = (await st()).dodge; await p.mouse.up({ button: 'right' });
        // 觸控：畫面上要有這些按鍵，按下去要有反應
        const tap = async (id, check) => { await fresh(); const ok = await p.evaluate(id => { const e = document.getElementById(id); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 20 && r.height > 20; }, id); if (!ok) return false;
          await p.evaluate(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(), o = { pointerId: 7, pointerType: 'touch', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true }; e.dispatchEvent(new PointerEvent('pointerdown', o)); ART.step(1 / 60, 2); e.dispatchEvent(new PointerEvent('pointerup', o)); }, id); return check(await st()); };
        await p.evaluate(() => showTouch(true));
        out.touchAtk = await tap('bAtk', s => !!s.atk);
        out.touchDodge = await tap('bDodge', s => s.dodge);
        out.touchSk0 = await tap('bSk0', s => s.cd0 > 0);
        out.touchSk1 = await tap('bSk1', s => s.smoke);
        out.touchPad = await p.evaluate(() => { const e = document.getElementById('pad'); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 60; });
        return out;
      },
      judge: m => Object.keys(m).map(k => ({ key: k, op: '==', val: true, got: m[k], pass: m[k] === true })),
    }],
  },
  show: {
    title: '標準畫面：給 HAO 挑風格用的對照圖，加上不分風格都要守的可讀性底線',
    cases: [
      { id: 'show-arena', title: '標準場面（一般／殺機）', run: async ctx => {
        const m = await ctx.page.evaluate(() => { const EN = [{ x: 3.2, z: .4, face: 0 }, { x: -4, z: 2, face: 2.2 }, { x: .5, z: -3.5, face: -1.2 }, { x: 5, z: 3.2, face: 1 }, { x: -5, z: -2.6, face: 3, elite: 1 }], o = {};
          for (const rage of [0, 1]) { ART.reset({ aim: 0, rage, enemies: EN }); const k = rage ? 'Rage' : '';
            let r = ART.measure(ART.mask('hero')); o['hero' + k] = r.contrast; o['heroCover' + k] = r.cover;
            const e = enemies[1]; e.state = 'windup'; e.stT = .3; e.la = Math.atan2(P.z - e.z, P.x - e.x); attacker = e; ART.step(1 / 60, 6);
            r = ART.measure(ART.mask('tele')); o['tele' + k] = r.contrast; o['png' + k] = ART.png(); }
          return o; });
        ctx.savePng('show-arena', m.png); ctx.savePng('show-arena-rage', m.pngRage); delete m.png; delete m.pngRage; return m; },
        expect: [['hero', '>=', 1.6, '主角對背景的對比'], ['heroRage', '>=', 1.45], ['heroCover', 'between', [0.3, 1.2], '主角在畫面上的大小不能差太多（攻擊距離是世界單位）'], ['tele', '>=', 1.8, '敵人預警要看得到'], ['teleRage', '>=', 1.6]] },
      { id: 'show-hero', title: '八方向', run: ctx => hero8(ctx, 0, 'show-hero'), expect: [['minContrast', '>=', 1.6], ['minH', 'between', [65, 125]], ['maxH', 'between', [65, 125]]] },
      { id: 'show-light', title: '輕擊一空揮', run: async ctx => { const m = await move(ctx, { sel: 'fx', combo: 0, tag: '輕擊一空揮' }); await sheetOf(ctx, 'show-light'); return m; }, expect: [['peakInActive', '==', 1, '最大的一格在判定時間內'], ['peakCover', '>=', 0.5]] },
      { id: 'show-light-hit', title: '輕擊一打中', run: async ctx => { const m = await move(ctx, { sel: 'fx', combo: 0, enemy: 1.7, tag: '輕擊一打中' }); await sheetOf(ctx, 'show-light-hit'); return m; } },
      { id: 'show-finisher', title: '第四段收尾', run: async ctx => { const m = await move(ctx, { sel: 'fx', combo: 3, enemy: 1.7, tag: '收尾' }); await sheetOf(ctx, 'show-finisher'); return m; } },
      { id: 'show-shadow', title: '影襲', run: async ctx => { const m = await move(ctx, { sel: 'fx', enemy: 4, trigger: 'skillDown(0)', frames: 40, tag: '影襲' }); await sheetOf(ctx, 'show-shadow'); return m; } },
      { id: 'show-smoke', title: '煙幕', run: async ctx => { const m = await move(ctx, { sel: 'fx', enemy: 2.5, trigger: 'skillDown(1)', frames: 60, tag: '煙幕' }); await sheetOf(ctx, 'show-smoke'); return m; } },
      { id: 'show-ult', title: '千里不留行', run: async ctx => { const m = await move(ctx, { sel: 'fx', enemy: 3, pre: 'P.qi=100;enemies[1]&&resetEnemy(enemies[1],-3,2,false)', trigger: 'skillDown("ult")', frames: 90, tag: '千里不留行' }); await sheetOf(ctx, 'show-ult'); return m; } },
      { id: 'show-perf', title: '繪製量（資訊用，實機幀率要另外試玩）', run: ctx => ctx.page.evaluate(() => { ART.reset({ enemies: [{ x: 3, z: 0 }, { x: -3, z: 1 }, { x: 0, z: -3 }, { x: 4, z: 3 }, { x: -4, z: -2, elite: 1 }] }); const t = performance.now(); for (let i = 0; i < 20; i++) { ART.step(1 / 60, 1); ART.S.render(); } return Object.assign({ msPerFrameSoftware: +((performance.now() - t) / 20).toFixed(1) }, ART.info()); }) },
    ],
  },
});

// ---- Blender 角色：動作要對齊出招時序 ----
// 頁面要提供 STYLE_API.anim = { actions:[名稱...], bones, tris, bytes } 與 STYLE_API.weaponTip() → [x,y,z]（主手刀尖的世界座標）
const ANIM_MOVES = [['light', 0, null], ['light2', 1, null], ['finisher', 3, null], ['dashstab', 0, 'P.sinceDodge=0;attackDown(0);attackUp()'], ['backstab', 0, 'skillDown(0)']];
Object.assign(module.exports, {
  anim: {
    title: 'Blender 角色：資源大小與動作時序',
    cases: [
      { id: 'anim-asset', title: '資源與動作清單', run: ctx => ctx.page.evaluate(() => { const a = (window.STYLE_API && STYLE_API.anim) || {}; const need = ['idle', 'run', 'dodge', 'light', 'light2', 'finisher', 'flurry', 'dashstab', 'backstab', 'cast', 'chainhit', 'hurt', 'charge'];
          const have = a.actions || []; return { missing: need.filter(n => have.indexOf(n) < 0).join('、') || '無', bones: a.bones || 0, tris: a.tris || 0, mb: +((a.bytes || 0) / 1048576).toFixed(2), meshes: a.meshes || 0, bodyTris: a.bodyTris || 0, bodySkinned: !!a.bodySkinned }; }),
        expect: [['missing', '==', '無', '每個遊戲狀態都要有對應動作'], ['bones', 'between', [12, 60]], ['tris', 'between', [3000, 20000], '刺客本體加武器'], ['mb', 'between', [0.05, 4], 'glb 加貼圖'], ['meshes', 'between', [1, 5], '不是一堆幾何體拼起來'], ['bodyTris', '>=', 4000], ['bodySkinned', '==', true]] },
      ...ANIM_MOVES.map(([name, combo, trig]) => ({ id: 'anim-' + name, title: name + '：刀尖最快的一格要落在判定時間內',
        run: ctx => ctx.page.evaluate(([name, combo, trig]) => {
          ART.reset({ aim: 0, enemies: name == 'backstab' ? [{ x: 4, z: 0, face: 0 }] : [] }); P.combo = combo; P.comboT = 1;
          if (trig) (0, eval)(trig); else { attackDown(0); attackUp(); }
          let prev = null, best = -1, bf = -1, f0 = -1, a0 = null; const sp = [];
          for (let f = 0; f < 50; f++) { ART.step(1 / 60, 1); if (P.atk && P.atk.name == name && f0 < 0) { f0 = f; a0 = P.atk; }
            const t = STYLE_API.weaponTip(), rel = [t[0] - P.x, t[1], t[2] - P.z];
            if (prev && f0 >= 0 && P.atk == a0) { const v = Math.hypot(rel[0] - prev[0], rel[1] - prev[1], rel[2] - prev[2]); sp.push(+v.toFixed(3)); if (v > best) { best = v; bf = f; } } prev = rel; }
          if (f0 < 0) return { error: '沒有出這一招' };
          const from = f0 + Math.round(a0.su * 60), to = f0 + Math.round((a0.su + a0.ac) * 60);
          return { peakFrame: bf, activeFrom: from, activeTo: to, ok: bf >= from - 2 && bf <= to + 1 ? 1 : 0, peakSpeed: +best.toFixed(3), speeds: sp.join(' ') };
        }, [name, combo, trig]),
        expect: [['ok', '==', 1, '刀尖速度最快的那格在判定前 2 格到判定後 1 格之間'], ['peakSpeed', '>=', 0.08, '刀要真的揮出去（每格世界單位）']] })),
    ],
  },
});
