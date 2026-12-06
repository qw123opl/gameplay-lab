// Diagnostic original-v3 differences, never a golden-image acceptance pass.
// NODE_PATH=<PR39 dependencies> node tools/blender/compare-pr39-principles.cjs /tmp/principles-pr39
const fs=require('node:fs'),path=require('node:path');
const {PNG}=require('pngjs');
const {execFileSync}=require('node:child_process');
const scratch=path.resolve(process.argv[2]);
const {compare}=require(path.join(scratch,'tools/blender/verify/compare.cjs'));
const root=path.resolve(__dirname,'../..'),out=path.join(root,'docs/assassin-art/styles/blender/12-principles/pr39');
fs.mkdirSync(out,{recursive:true});
const baseline=path.join(scratch,'docs/assassin-art/styles/blender/verify/baselines/original-normal');
const original=JSON.parse(fs.readFileSync(path.join(baseline,'manifest.json')));
const actual=JSON.parse(fs.readFileSync(path.join(scratch,'run/report.json')));
const originalTrace=JSON.parse(execFileSync('git',['show','6f4a767a1c22f4e4adadbfb8497e4c0659d78196:docs/assassin-art/styles/blender/verify/runs/run-1/trace.json'],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024}));
const currentTrace=JSON.parse(fs.readFileSync(path.join(scratch,'run/trace.json')));
const withoutModel=row=>{const {model,...rest}=row;return rest;};
const sameState=JSON.stringify(originalTrace.map(withoutModel))===JSON.stringify(currentTrace.map(withoutModel));
if(JSON.stringify(original.environment)!==JSON.stringify(actual.environment))throw Error('Different rendering environment');
const rows=[];
for(const c of actual.captures){
  const name=c.name+'.png',a=fs.readFileSync(path.join(baseline,name)),b=fs.readFileSync(path.join(scratch,'run',name));
  const {diff,...metrics}=compare(PNG.sync.read(a),PNG.sync.read(b));
  rows.push({name:c.name,frame:c.frame,...metrics});
  fs.writeFileSync(path.join(out,c.name+'-original.png'),a);
  fs.writeFileSync(path.join(out,name),b);
  fs.writeFileSync(path.join(out,c.name+'-diff.png'),PNG.sync.write(diff));
}
for(const [from,to] of [['report.json','robot-report.json'],['trace.json','trace.json'],['inputs.json','inputs.json']])
  fs.copyFileSync(path.join(scratch,'run',from),path.join(out,to));
const report={status:'diagnostic-differences-not-golden-pass',sourcePR39:'6f4a767a1c22f4e4adadbfb8497e4c0659d78196',
  robotChecks:actual.score,errors:actual.errors,environment:actual.environment,
  inputHashMatchesOriginal:original.inputSha256===actual.inputSha256,
  gameplayAndFxStateMatchesOriginalIgnoringModelLabel:sameState,stateFrames:currentTrace.length,
  zeroDifferenceFrames:rows.filter(r=>r.changedPixels===0).length,totalFrames:rows.length,rows};
fs.writeFileSync(path.join(out,'differences.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(out,'README.md'),`# PR #39 機器人與差異圖\n\n固定種子 v3 候選擷取的功能檢查 ${actual.score.passed}/${actual.score.total}，頁面錯誤 ${actual.errors.length}，28 張圖已產生。這是未審核候選，**不是 v3 黃金圖回歸通過**；原版基準未覆寫。\n\n在臨時副本載入 PR #39 的 testkit，僅加 v3 參數／模型路徑與測試初始化 hook；實際交付頁的 testkit 沒有改。採同版 Playwright / Chromium / SwiftShader，逐格鍵盤輸入雜湊與原版${report.inputHashMatchesOriginal?'相同':'不同'}；排除 model 名稱後，${currentTrace.length} 格遊戲與 FX 狀態${sameState?'全部相同':'有差異'}。原版-v3 畫面本來就會因模型與動作不同，以下嚴格零差異只有 ${report.zeroDifferenceFrames}/28 張；差異不能當成通過，也不能直接認定 FX 回歸。\n\n[完整機器人報告](robot-report.json) · [差異量測](differences.json) · [輸入](inputs.json) · [逐格狀態](trace.json)\n\n| 關鍵幀 | F | 差異像素 | 畫面 |\n|---|---:|---:|---|\n`+
  rows.map(r=>`| ${r.name} | ${r.frame} | ${r.changedPixels} | [原版](${r.name}-original.png) / [v3](${r.name}.png) / [差異](${r.name}-diff.png) |`).join('\n')+'\n');
fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>原版與 v3 差異診斷</title><style>body{font:16px system-ui;background:#eee9d9;margin:20px;color:#273a32}img{width:32.5%}article{margin:25px 0}</style><h1>原版 / v3 / 差異</h1><p>這是有意修改動作後的診斷，不是零差異驗收通過。<a href="README.md">完整說明</a></p>'+rows.map(r=>`<article><h2>${r.name} F${r.frame} · ${r.changedPixels} px</h2><img src="${r.name}-original.png"><img src="${r.name}.png"><img src="${r.name}-diff.png"></article>`).join('')+'</html>');
console.log(report);
