# 深墨斗笠設為預設，維持原版打光

基於最新 main `60cac4cc0a26cc0dcaa1f9665be282f6872ba8f5`（PR #42 合併後）。試玩頁與離線單檔不帶參數時載入 `assassin_inkhat.glb`，頁首模型選項也選中深墨斗笠。比較頁三欄各自預設 inkhat／standard，可獨立切換參照模型。

standard 仍為原版場景光：`key=scene`、`ramp=off`、`rim=0`、`active=false`。本次只改模型選擇，沒有修改 `shading.js`、`character.js`、FX03／04／05、共享遊戲邏輯或任何 GLB；[94 個受保護輸入的 SHA-256 比對](unchanged-inputs.json) 也包含所有 #39 基準與官方 artcheck。單檔由原打包器重新產生，包含 PR #42 的深墨模型及 opt-in 打光。

## 試玩

在專案根目錄執行 `python3 -m http.server 8768 --bind 127.0.0.1`，開啟 `http://127.0.0.1:8768/game/styles/blender/index.html`。也可直接以瀏覽器開啟 [離線單檔](../play-standalone.html)，無需網路或伺服器。

- 無參數：深墨斗笠／standard。
- `?model=original`、`?model=v2`、`?model=v3`、`?model=baked`：既有模型。
- `?shading=toon`：深墨斗笠／水墨打光；可與各模型參數合併使用。
- `compare.html`：三欄預設深墨斗笠／standard；指定參照組合可用 `?left=original&middle=v3&right=inkhat&rightShading=toon`。
- WASD 移動、J／Space 普攻與按住蓄力、K／Shift 翻滾、E 影襲、Q 煙幕、R 奧義。

## 畫面證據

- [不帶任何參數的八方向](browser/default-eight-directions.png)；直接打開圖確認深墨斗笠、灰色細邊與紅巾可見，場景仍為原版照明。
- [無參數完整頁面](browser/default-page.png)、[無參數比較頁](browser/compare-default.png)、[無參數離線單檔](offline-final/offline-default.png)。
- [16 格實際輸入影格](browser/effects-contact-sheet.png)：普攻、煙幕、二階亂舞及翻滾；每格標示原機器人的 frame，僅縮小並排及加字，未重畫遊戲內容。

八方向在無參數頁載入後，注入未修改的 `game/artcheck/page-lib.js`，用標準八方向場景擷取；原始網址仍沒有 query。功能關鍵幀只帶 `verify=1&seed=12345` 以啟用固定時鐘，不指定 model／shading。Ego Browser 使用 Apple M4 Metal GPU；它不是 SwiftShader 像素基準，也不是 FPS 測量。

## 驗證

[完整檢查明細](TESTS.md)。原版像素驗收明確帶 `model=original&shading=standard`，保留 #39 已審核基準，不新增或覆寫基準。

| 驗證 | 結果 | 證據 |
|---|---|---|
| `npm test` | 2／2 | TESTS.md |
| `npm run verify` | 81／81，28 張皆 0 px | [normal](verify-normal/report.json) |
| `npm run verify -- --quality low` | 81／81，28 張皆 0 px | [low](verify-low/report.json) |
| 無參數 HTTP 頁與功能機器人、5 模型 × 2 打光、比較頁 | 62／62 | [browser](browser/report.json) |
| 離線 inkhat 功能機器人 | 52／52，28 張非空白畫面 | [inkhat](functional/inkhat/report.json) |
| 離線模型選擇、鍵盤輸入、模擬觸控、toon | 通過 | [offline](offline-final/offline-input.json) |
| 官方 controls／smoke／show／anim | 49／49 | [normal](artcheck/report.json) |
| 官方 low show | 10／10 | [low](artcheck/report-low.json) |

官方 `trace` **仍有兩項失敗**：frame 264 冷卻值為 0，舊 trace 基準為 -0.0167；完美閃避 2 次，舊基準為 3 次。未修改的 main 封存副本重現完全相同結果（[報告](main-trace/report.json)、[輸出](main-trace.log)）；本次不改邏輯或門檻。整套 artcheck 不得標成全過。

inkhat 沒有已審核像素基準，功能通過不等於新模型像素回歸通過。未測真實手機／Safari／即時效能；觸控是 Chromium 模擬。首輪 verify 曾受沙箱 `listen EPERM` 阻擋，允許本機伺服器後已重跑成功。

提交的證據包含機器報告、全部檢查明細、原始 artcheck 日誌及精選畫面；報告內其餘逐格 PNG、trace／inputs 原檔保留本機輸出，未重複提交。報告 `commit` 為測試前的 main HEAD；`sources` 雜湊記錄實際測試的工作樹檔案。

## 重現

```sh
npm ci --prefix tools/blender/verify
node tools/blender/bundle-standalone.cjs
cd tools/blender/verify
npm test
npm run verify
npm run verify -- --quality low
# 回專案根目錄，各輸出資料夾須用新的路徑
node tools/blender/check-bake-functional.cjs tools/blender/verify/out/default-functional
NODE_PATH=tools/blender/verify/node_modules node tools/blender/check-bake-page.cjs tools/blender/verify/out/default-offline
NODE_PATH=tools/blender/verify/node_modules node game/artcheck/run.js --page game/styles/blender/index.html trace controls smoke show anim
NODE_PATH=tools/blender/verify/node_modules node game/artcheck/run.js --page game/styles/blender/index.html --low show
```

Ego Browser 的 `check-inkhat-default.mjs` 以 `globalThis.inkhatDefault={spaceId,baseUrl,root,out}` 設定 task space、靜態伺服器與絕對路徑，再 import 執行；它會驗證無參數頁、使用原始 bot、保存 28 張關鍵幀及測試既有網址。`uv run --with pillow python tools/blender/inkhat-default-media.py <browser-output>` 可重排逐幀圖。
