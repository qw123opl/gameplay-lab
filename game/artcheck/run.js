#!/usr/bin/env node
// 美術驗收工具。用法：node game/artcheck/run.js <套件...> [--out 資料夾] [--update-lock]
// 例：node game/artcheck/run.js lock smoke b01
// 需要 playwright（npm i -D playwright && npx playwright install chromium），其餘零相依。
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const args = process.argv.slice(2), flag = n => { const i = args.indexOf(n); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
const OUT = path.resolve(flag('--out') || path.join(__dirname, 'out'));
const UPDATE = args.includes('--update-lock'); if (UPDATE) args.splice(args.indexOf('--update-lock'), 1);
const PAGE = flag('--page') || 'game/index.html'; // 風格頁：--page game/styles/<代號>/index.html
const LOW = args.includes('--low'); if (LOW) args.splice(args.indexOf('--low'), 1); // 省電畫質（關泛光）
const SUITES = require('./suites.js');
const want = args.length ? args : ['lock', 'smoke'];

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.glb': 'model/gltf-binary', '.css': 'text/css' };
const server = http.createServer((q, s) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s);
});

const OPS = { '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '==': (a, b) => a === b, 'between': (a, b) => a >= b[0] && a <= b[1] };
function judge(checks, m) {
  return (checks || []).map(([key, op, val, note]) => {
    const got = key.split('.').reduce((o, k) => (o == null ? o : o[k]), m);
    return { key, op, val, got, pass: got != null && OPS[op](got, val), note: note || '' };
  });
}

(async () => {
  const { chromium } = require('playwright');
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(`http://localhost:${port}/${PAGE}?hero=nin&low=${LOW ? 1 : 0}`);
  await page.waitForFunction('typeof update=="function"&&typeof P!="undefined"&&(window.STYLE_API||typeof composer!="undefined")', null, { timeout: 30000 }); await page.waitForTimeout(500);
  await page.addScriptTag({ path: path.join(__dirname, 'page-lib.js') });
  await page.evaluate('ART.init()');
  fs.mkdirSync(OUT, { recursive: true });
  const savePng = (name, dataUrl) => { if (!dataUrl) return; fs.writeFileSync(path.join(OUT, name + (LOW ? '-low' : '') + '.png'), Buffer.from(dataUrl.split(',')[1], 'base64')); };
  const ctx = { page, savePng, ROOT, UPDATE, dir: __dirname };
  const report = { when: new Date().toISOString(), suites: {} }; let fails = 0, reviews = 0;
  for (const name of want) {
    const suite = SUITES[name]; if (!suite) { console.log('沒有這個套件：' + name); fails++; continue; }
    console.log('\n== ' + name + '：' + suite.title + ' ==');
    report.suites[name] = [];
    for (const c of suite.cases) {
      let m, rows;
      try { m = await c.run(ctx); rows = c.judge ? c.judge(m, ctx) : judge(c.expect, m); }
      catch (e) { m = { error: String(e.message || e) }; rows = [{ key: '執行', op: '', val: '', got: m.error, pass: false }]; }
      report.suites[name].push({ id: c.id, title: c.title, metrics: m, checks: rows });
      console.log('· ' + c.id + '　' + c.title);
      for (const r of rows) {
        const tag = r.pass ? '通過' : r.review ? '待審' : '不通過'; if (!r.pass) { if (r.review) reviews++; else fails++; }
        console.log(`    [${tag}] ${r.key} ${r.op} ${JSON.stringify(r.val)}　實測 ${JSON.stringify(r.got)}${r.note ? '　' + r.note : ''}`);
      }
      if (!rows.length) console.log('    （只量測，沒有門檻）' + JSON.stringify(m).slice(0, 600));
    }
  }
  if (errs.length) { fails++; console.log('\n頁面錯誤：\n' + errs.join('\n')); }
  report.pageErrors = errs; report.fails = fails; report.reviews = reviews;
  fs.writeFileSync(path.join(OUT, LOW ? 'report-low.json' : 'report.json'), JSON.stringify(report, null, 1));
  console.log(`\n結果：不通過 ${fails} 項，待審 ${reviews} 項。報告與截圖在 ${path.relative(process.cwd(), OUT)}`);
  await browser.close(); server.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
