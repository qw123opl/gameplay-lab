// Run after bundling: node tools/blender/check-shadow-charges.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const url = pathToFileURL(path.join(root, 'docs/assassin-art/styles/blender/play-standalone.html'));
const reference = require('../../game/artcheck/trace.json');

async function open(browser, search) {
  const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => { window.__manual = true; });
  await page.goto(url.href + search);
  await page.waitForSelector('#cast-shadow');
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight));
  await page.addScriptTag({ path: path.join(root, 'game/artcheck/page-lib.js') });
  await page.evaluate(() => {
    ART.init();
    window.audit = { casts: 0, hits: [] };
    const skill = ST().skills[0], cast = skill.use, hit = ST().afterHit;
    skill.use = function () { audit.casts++; return cast.apply(this, arguments); };
    ST().afterHit = function (enemy, attack, killed) {
      const before = shadowStock();
      hit.apply(this, arguments);
      audit.hits.push({ killed, back: NIN.back, before, after: shadowStock() });
    };
  });
  return page;
}

const step = (page, n) => page.evaluate(n => ART.step(1/60, n), n);
async function press(page, key) {
  await page.keyboard.press(key);
  await step(page, 1);
}
async function emptyArena(page) {
  await page.evaluate(() => { ART.reset({ enemies: [] }); audit.casts = 0; audit.hits.length = 0; });
}
const stock = page => page.evaluate(() => shadowStock());

async function check(browser) {
  const page = await open(browser, '');
  assert.equal(await page.inputValue('#tn-shadowchg'), '3');
  await emptyArena(page);
  const remaining = [];
  for (let i=0; i<4; i++) {
    await press(page, 'e');
    remaining.push(await stock(page));
    await step(page, 16);
  }
  assert.deepEqual(remaining, [2,1,0,0]);
  assert.equal(await page.evaluate(() => audit.casts), 3);
  // 68 frames have run, including the first cast at frame zero.
  const cooldownFrames = await page.evaluate(() => Math.round(TUNE.tcd*60));
  await step(page, cooldownFrames-68);
  assert.equal(await stock(page), 0);
  await step(page, 1);
  assert.equal(await stock(page), 1);
  console.log('四次 E 的存量', remaining.join(' → '), '；施放 3 次，第', cooldownFrames, '格回到 1');
  for (const expected of [2, 3]) {
    await step(page, cooldownFrames - 1);
    assert.equal(await stock(page), expected - 1);
    await step(page, 1);
    assert.equal(await stock(page), expected);
  }

  await emptyArena(page);
  for (let i=0;i<2;i++) { await press(page, 'e'); await step(page, 18); }
  await page.evaluate(() => {
    const victim = enemies[0];
    ART.parked = ART.parked.filter(e => e!==victim);
    // Aim back into the arena after the two dry teleports.
    const direction = P.x >= 0 ? -1 : 1;
    resetEnemy(victim,P.x+3*direction,P.z,false);
    Object.assign(victim,{hp:1,face:direction<0 ? 0 : Math.PI,stun:3});
  });
  await press(page, 'e');
  await step(page, 5);
  const hit = await page.evaluate(() => audit.hits.at(-1));
  assert.deepEqual(hit,{killed:true,back:true,before:0,after:1});
  console.log('背刺擊殺', JSON.stringify(hit));

  await emptyArena(page);
  for (let i=0;i<2;i++) { await press(page,'e'); await step(page,18); }
  await page.evaluate(() => {
    const attacker=enemies[0];
    ART.parked=ART.parked.filter(e=>e!==attacker);
    resetEnemy(attacker,P.x+1,P.z,false);
    Object.assign(attacker,{state:'lunge',lungeHit:false,stT:.3,la:Math.PI});
  });
  await press(page,'k');
  assert.ok(await page.evaluate(() => enemies[0].lungeHit && NIN.edge>0));
  assert.equal(await stock(page),2);
  await page.evaluate(() => { perfectDodge(); perfectDodge(); });
  assert.equal(await stock(page),3);
  console.log('衝撞中按 K，完美閃避 1 → 2；再次回補上限 3');

  await emptyArena(page);
  await press(page,'e');
  await page.evaluate(() => TESTKIT.toggle('shadow'));
  await page.waitForFunction(() => shadowStock()===3 && P.cd[0]===0);
  await step(page,18);
  await press(page,'e');
  assert.deepEqual(await page.evaluate(() => [shadowStock(),P.cd[0]]),[3,0]);
  console.log('無冷卻開啟後及再施放後均為 3/3');
  await page.close();

  const one = await open(browser,'?shadowchg=1');
  await emptyArena(one);
  await press(one,'e'); await step(one,18); await press(one,'e');
  assert.equal(await one.evaluate(() => audit.casts),1);
  const trace=await one.evaluate(() => ART.trace(2400));
  assert.deepEqual(trace.rows,reference.rows);
  console.log('單格連按只施放 1 次；主遊戲 trace 2400/2400 相同');
}

(async () => {
  const browser=await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  try { await check(browser); } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
