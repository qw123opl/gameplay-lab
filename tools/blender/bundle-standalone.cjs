// 把 game/styles/blender/index.html 打包成單一 HTML：所有指令稿與 assassin.glb 都內嵌，
// 直接雙擊（file://）或上傳成單檔頁面都能玩，不需要本機伺服器。
// 用法（在專案根目錄）：node tools/blender/bundle-standalone.cjs
// 只讀 game/，輸出到 docs/assassin-art/styles/blender/play-standalone.html。
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../..');
const pageDir = path.join(root, 'game/styles/blender');
const out = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'docs/assassin-art/styles/blender/play-standalone.html');
const read = file => fs.readFileSync(path.join(pageDir, file), 'utf8');
// 內嵌進 <script> 時，原始碼裡的 </script 會提早結束標籤。
const safe = code => code.replace(/<\/script/gi, '<\\/script');

function replaceOnce(text, from, to, label) {
  const at = text.indexOf(from);
  if (at < 0 || text.indexOf(from, at + from.length) >= 0) throw new Error('找不到或不只一處：' + label);
  return text.slice(0, at) + to + text.slice(at + from.length);
}

// GLTFLoader creates a blob URL for bufferView images. Give its image loader
// data URLs while preserving the BIN chunk and all existing geometry offsets.
function inlineModelImages(glb) {
  const jsonLength = glb.readUInt32LE(12);
  const binHeader = 20 + jsonLength;
  if (glb.toString('ascii', 0, 4) !== 'glTF' || glb.readUInt32LE(4) !== 2 ||
      glb.toString('ascii', 16, 20) !== 'JSON' || glb.readUInt32LE(binHeader + 4) !== 0x004e4942) {
    throw new Error('模型必須為含 JSON 與 BIN 的 GLB 2.0');
  }
  const model = JSON.parse(glb.toString('utf8', 20, binHeader));
  const bin = glb.subarray(binHeader + 8);
  for (const image of model.images || []) {
    if (image.uri?.startsWith('data:')) continue;
    const view = model.bufferViews[image.bufferView];
    const start = view?.byteOffset ?? 0;
    if (!view || view.buffer !== 0 || !image.mimeType || start + view.byteLength > bin.length)
      throw new Error('無法內嵌模型貼圖 ' + image.name);
    image.uri = 'data:' + image.mimeType + ';base64,' + bin.subarray(start, start + view.byteLength).toString('base64');
    delete image.bufferView;
  }
  const json = Buffer.from(JSON.stringify(model));
  const padded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 0x20);
  json.copy(padded);
  const packed = Buffer.concat([glb.subarray(0, 20), padded, glb.subarray(binHeader)]);
  packed.writeUInt32LE(packed.length, 8);
  packed.writeUInt32LE(padded.length, 12);
  return packed;
}

let html = replaceOnce(read('index.html'), '<head>', '<head>\n<script>window.createImageBitmap = undefined;</script>', '單檔圖片解碼');

html = replaceOnce(html, '<link rel="stylesheet" href="ui.css">', '<style>\n' + read('ui.css') + '\n</style>', '試玩介面樣式');

// 1. 靜態 <script src> 改成內嵌。
let inlined = 0;
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
  inlined++;
  return '<script>/* ' + src + ' */\n' + safe(read(src)) + '\n</script>';
});
if (inlined !== 8) throw new Error('預期 8 個靜態指令稿，實際 ' + inlined);

// 2. 模型改從內嵌的 base64 解出來，不用 fetch。
const glb = inlineModelImages(fs.readFileSync(path.join(pageDir, 'assets/assassin.glb')));
const glbV2 = inlineModelImages(fs.readFileSync(path.join(pageDir, 'assets/assassin_v2.glb')));
const glbV3 = inlineModelImages(fs.readFileSync(path.join(pageDir, 'assets/assassin_v3.glb')));
const glbBaked = inlineModelImages(fs.readFileSync(path.join(pageDir, 'assets/assassin_baked.glb')));
const glbInkhat = inlineModelImages(fs.readFileSync(path.join(pageDir, 'assets/assassin_inkhat.glb')));
const glbInkhatV4 = inlineModelImages(fs.readFileSync(path.join(pageDir, 'assets/assassin_inkhat_v4.glb')));
html = replaceOnce(html,
  "  const response = await fetch(model === 'original' ? 'assets/assassin.glb' : 'assets/assassin_' + model + '.glb');\n" +
  "  if (!response.ok) throw new Error('模型讀取失敗 ' + response.status);\n" +
  "  const bytes = await response.arrayBuffer();\n",
  "  const packed = atob(document.getElementById(model === 'original' ? 'assassin-glb' : 'assassin-glb-' + model).textContent.trim());\n" +
  "  const bytes = new ArrayBuffer(packed.length);\n" +
  "  { const view = new Uint8Array(bytes); for (let i = 0; i < packed.length; i++) view[i] = packed.charCodeAt(i); }\n",
  '模型 fetch');

// 3. 依序載入的指令稿也改成內嵌，順序不變。
const late = ['testkit.js', '../shared/game.js', '../shared/workshop.js', '../ink/art.js', '../shared/capture.js', 'character.js', 'shading.js', 'shadow-tjs.js', 'fx.js', 'ui.js'];
html = replaceOnce(html,
  "      tag.src = src; tag.onload = resolve; tag.onerror = () => reject(new Error(src));\n" +
  "      document.body.appendChild(tag);\n",
  "      tag.textContent = document.getElementById('late:' + src).textContent;\n" +
  "      document.body.appendChild(tag); resolve();\n",
  '延後載入的指令稿');
const holders = late.map(src =>
  '<script type="text/plain" id="late:' + src + '">\n' +
  (src==='shadow-tjs.js' ? '/*\n'+read('shadow-tjs-LICENSE.txt')+'*/\n' : '') +
  safe(read(src)) + '\n</script>').join('\n');
const model = '<script type="text/plain" id="assassin-glb">' + glb.toString('base64') + '</script>' +
  '<script type="text/plain" id="assassin-glb-v2">' + glbV2.toString('base64') + '</script>' +
  '<script type="text/plain" id="assassin-glb-v3">' + glbV3.toString('base64') + '</script>' +
  '<script type="text/plain" id="assassin-glb-baked">' + glbBaked.toString('base64') + '</script>' +
  '<script type="text/plain" id="assassin-glb-inkhat">' + glbInkhat.toString('base64') + '</script>' +
  '<script type="text/plain" id="assassin-glb-inkhat_v4">' + glbInkhatV4.toString('base64') + '</script>';
const fxDir = path.join(pageDir, 'assets/fx');
const packedFx = Object.fromEntries(fs.readdirSync(fxDir).filter(name => /\.(png|webp)$/.test(name)).map(name =>
  [name, 'data:image/' + path.extname(name).slice(1) + ';base64,' + fs.readFileSync(path.join(fxDir, name)).toString('base64')]));
const fxImages = '<script type="application/json" id="shadow-images">' + JSON.stringify(packedFx) + '</script>';
html = replaceOnce(html, '<script type="module">', fxImages + '\n' + holders + '\n' + model + '\n<script type="module">', '模組指令稿');

// 4. 單檔沒有上一層的風格選單。
html = html.replace(' <a href="../" style="color:inherit">← 選擇風格</a>\n', '');
html = html.replace('<a class="model-choice" href="compare.html">並排試玩</a>', '');

fs.writeFileSync(out, html);
console.log('已輸出', path.relative(root, out), (html.length / 1048576).toFixed(2), 'MB；模型', glb.length, 'bytes');
