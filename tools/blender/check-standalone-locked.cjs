// Run from the project root: node tools/blender/check-standalone-locked.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const art = path.join(root, 'docs/assassin-art/styles/blender');
const pageURL = pathToFileURL(path.join(art, 'play-standalone.html')).href;
const pageLibrary = fs.readFileSync(path.join(root, 'game/artcheck/page-lib.js'), 'utf8');
const stamps = ['trace_02', 'trace_06', 'dirt_01', 'scratch_01', 'slash_03', 'dirt_03', 'slash_02', 'trace_01', 'spark_07', 'spark_02', 'star_04', 'scorch_02', 'frost_arc', 'shard'];

async function check(browser, query, expected) {
  const page = await browser.newPage({ offline: true, viewport: { width: 1200, height: 880 } });
  const errors = [], external = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (!/^(file|data):/.test(r.url())) external.push(r.url()); });
  await page.addInitScript(() => {
    window.__manual = true;
    window.blockedCalls = [];
    const block = name => () => {
      window.blockedCalls.push(name);
      throw Error(name + ' is blocked');
    };
    window.fetch = block('fetch');
    XMLHttpRequest.prototype.open = block('XHR.open');
    URL.createObjectURL = block('URL.createObjectURL');
  });
  try {
    await page.goto(pageURL + (query ? '?fx='+query : ''));
    await page.waitForFunction(id => document.getElementById('shadow-fx-mode')?.dataset.fx === id, expected);
    await page.addScriptTag({ content: pageLibrary });
    const proof = await page.evaluate(names => {
      ART.init();
      ART.reset({ px: -3.8, pz: .7, enemies: [{ x: 1, z: 0, hp: 12 }] });
      skillDown(0);
      ART.step(1 / 60, 4);

      const ink = scene.getObjectByName('fx:shadow/ink');
      const atlas = ink.material.uniforms.stamps.value.image;
      const model = H.root.getObjectByName('Body').material;
      const map = model.map, albedo = map.image;
      if (!albedo.complete || !albedo.currentSrc.startsWith('data:image/') || !albedo.naturalWidth)
        throw Error('角色材質沒有已解碼的內嵌貼圖');
      const withMap = ART.grab().data;
      model.map = null; model.needsUpdate = true;
      const withoutMap = ART.grab().data;
      model.map = map; model.needsUpdate = true;
      let texturedPixels = 0;
      for (let i = 0; i < withMap.length; i += 4) {
        const diff = Math.abs(withMap[i] - withoutMap[i]) + Math.abs(withMap[i+1] - withoutMap[i+1]) +
          Math.abs(withMap[i+2] - withoutMap[i+2]);
        if (diff > 24) texturedPixels++;
      }

      // Use the game's actual GPU texture source and the restored game frame.
      ART.grab();
      const board = document.createElement('canvas');
      board.width = 960; board.height = 875;
      const ctx = board.getContext('2d');
      ctx.drawImage(ART.cv, 0, 0);
      ctx.fillStyle = '#24262c'; ctx.fillRect(0, 600, 960, 275);
      ctx.fillStyle = '#eee'; ctx.font = '16px sans-serif';
      ctx.fillText('封鎖環境實際載入的角色色圖與特效圖集', 12, 625);
      ctx.drawImage(albedo, 16, 635, 92, 90);
      ctx.fillText('c1-albedo', 16, 745);
      const source = atlas.getContext('2d');
      const cells = names.map((name, i) => {
        const x = i % 4 * 256 + 2, y = Math.floor(i / 4) * 256 + 2;
        const pixels = source.getImageData(x, y, 252, 252).data;
        let covered = 0;
        for (let p = 3; p < pixels.length; p += 4) if (pixels[p] > 16) covered++;
        const col = 116 + i%8 * 104, row = Math.floor(i/8)*123;
        ctx.drawImage(atlas, x, y, 252, 252, col, 635+row, 92, 90);
        ctx.fillText(name, col, 745+row);
        return covered;
      });
      return { blocked: window.blockedCalls, bitmap: typeof createImageBitmap, cells, texturedPixels,
        textureSize: [albedo.width, albedo.height], fxVisible: scene.children.some(m=>m.name.startsWith('fx:shadow/') && m.visible), image: board.toDataURL() };
    }, stamps);

    assert.equal(proof.bitmap, 'undefined');
    assert.equal(proof.fxVisible, expected !== '0');
    assert.ok(proof.texturedPixels > 0 && proof.cells.every(n => n > 0));
    const cycle = ['0','e','a','b','c','d'];
    for (let i=1; i<=cycle.length; i++) {
      const next=cycle[(cycle.indexOf(expected)+i)%cycle.length];
      await page.keyboard.press('f');
      const state=await page.evaluate(() => {
        ART.step(1/60,1); ART.S.render();
        const mode=document.getElementById('shadow-fx-mode');
        return [mode.dataset.fx,mode.value,document.getElementById('shadow-fx-toast').textContent];
      });
      assert.equal(state[0],next);
      assert.equal(state[2],'影襲特效：'+state[1]);
    }
    assert.deepEqual([errors, external, await page.evaluate(()=>window.blockedCalls)], [[], [], []]);
    if (!query) fs.writeFileSync(path.join(art, 'fx01/standalone-locked.png'), Buffer.from(proof.image.split(',')[1], 'base64'));
    console.log(query || 'default', { errors, external, blocked: proof.blocked, albedo: proof.textureSize,
      paintedPixels: proof.texturedPixels, atlasPixels: proof.cells });
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const [query, expected] of [['0','0'],['','e'],['1','e'],['e','e'],['a','a'],['b','b'],['c','c'],['d','d']])
      await check(browser, query, expected);
  }
  finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
