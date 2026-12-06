# FX01：用 AAA VFX 技能方法重做影襲

結論：**值得在新招式的 brief 與第一版輪廓上使用，現階段不建議取代定稿 FX01，也不建議整包移植它的渲染管線。** 這次實作證明時序、方向性 ribbon、共用噪聲／流場與侵蝕退場可以融入水墨場景；現版的三道人形殘影與擊殺十字，仍比新版更能辨識「影襲」。新版像一筆沿路掠過的墨刃，更適合未定稿的衝刺斬或直線穿刺。

## 怎麼試玩與比較

從專案根目錄執行 `python3 -m http.server 8000 --bind 127.0.0.1`：

- 現版：`http://127.0.0.1:8000/game/styles/blender/index.html?nocd=shadow`
- 新版：`http://127.0.0.1:8000/game/styles/blender/index.html?shadowfx=tjs&nocd=shadow`
- [比較播放器與逐幀圖](index.html)：`http://127.0.0.1:8000/docs/assassin-art/styles/blender/shadow-tjs/index.html`

E 影襲、WASD 移動、J 普攻／蓄力、Q 煙幕、R 奧義。`nocd=shadow` 只方便反覆試招，可移除；不要在手動試玩加 `verify=1`。TJS 僅取代「戊」的影襲，F 仍可切換既有其他候選。實驗版停用不適用的「戊影襲元素」控制，奧義元素仍可調整；去掉 `shadowfx=tjs` 就回到定稿。

這裡的「現版」是 main `8527772` 的無模型／打光參數預設：**inkhat + standard**。正式 `npm run verify` 保留 #39 的 **original + standard** 已審核基準；本次另外直接比對最新 main 的 inkhat 預設。

## 畫面證據與實際觀察

所有並排素材左邊是現版、右邊是 TJS；[一頁技能摘要](SKILL-STUDY.md)記錄實際閱讀的來源、差異與採用方式。

| 情境 | 60 FPS 固定步進影片 | 原尺寸關鍵幀 |
|---|---|---|
| 擊殺 | [並排影片](evidence/kill-side-by-side.mp4) | [起手 F1](evidence/kill-pair-001.png)、[命中 F5](evidence/kill-pair-005.png)、[退場 F18](evidence/kill-pair-018.png) |
| 命中未擊殺 | [並排影片](evidence/hit-side-by-side.mp4) | [命中 F5](evidence/hit-pair-005.png)、[退場 F24](evidence/hit-pair-024.png) |
| 無目標 | [並排影片](evidence/miss-side-by-side.mp4) | [路徑 F3](evidence/miss-pair-003.png)、[收束 F12](evidence/miss-pair-012.png) |

[連續 F1–F12](evidence/kill-first12.png)與播放器的逐幀按鈕可檢查起勢、接觸、主體與淡出；每個固定步進影片由 91 次完整遊戲更新／繪製產生，按 E 的影格一致。[正常 RAF 影片](evidence/live-side-by-side.mp4)另外證明未暫停遊玩時三次實際命中，兩段獨立錄影的牆鐘不同，不能拿它做逐格同步比較。

直接打開圖片後的判斷：新版的墨色底、朱色主體與紙白刃線有清楚層次，路徑方向明顯，角色頭身沒有被大面積亮光蓋住；但尖峰弧面仍偏規則，手寫筆觸感與人形敘事弱於現版。新版未擊殺也有墨刃命中，擊殺只略放大，因此擊殺辨識不如現版十字鮮明。這些是本次美術判斷，不是機器驗收分數；沒有宣稱已達 AAA 品質或已獲 HAO 美術驗收。

## 實作與效能

新增 `shadow-tjs.js`，只在 `shadowfx=tjs` 時配置：4 個固定 BufferGeometry batch、1 個 ShaderMaterial、1 張 128×128 RGBA DataTexture（64 KiB），新增燈光／全螢幕 pass 均為 0。主要採用五段節奏的編排、UV 沿運動方向的 banked ribbon、雙相流場、骨骼錨點與分析式 age 曲線。它使用現有 afterHit 事件，沒有改命中、冷卻、移動、血量或隨機數消耗。

現有瞬移在按鍵時立即發生，起手到命中只有約 35 ms；因此起勢與路徑預示共用前幾幀，沒有加入技能建議的 50–110 ms 停頓。沒有移植 HDR／DepthTexture／光學後製，也沒有新增音效、修改模型、角色材質或共用 GRADE。`reset`、降低動態與 `dispose` 有實測；降低動態只控制新增墨屑與局部峰值，既有遊戲鏡頭保持原樣。

[獨立取樣](performance.json)：Mac mini Apple M4／Metal、Chromium 159.0.8154.6、1280×900 視窗、1104×690 畫布、DPR 1。固定高血量靶，正常 RAF，各版兩輪，每輪 60 幀暖機後取 540 個間隔、實際命中 10 次；順序 A→B→B→A，未同時錄影或跑其他驗證瀏覽器。

| 指標 | 現版 | TJS |
|---|---:|---:|
| FPS（兩輪） | 60.002／60.003 | 60.003／60.003 |
| frame time P95 | 16.8／16.7 ms | 16.8／16.7 ms |
| 尖峰 geometry／texture | 71／36 | 69–70／34–35 |
| 尖峰完整影格 draw calls | 82 | 79 |
| 尖峰三角形 | 30,545 | 30,963–30,965 |

兩版都受 60 Hz 上限限制，**不能據此說新版更快**。`renderer.info.memory` 是已上傳 GPU 的資源，不等於 JS 配置數；TJS 新增 4 個 geometry／1 texture，但不再繪製部分現版 FX01 資源，因此全場已上傳數量反而稍低。完整影格統計包住 `composer.render`，包括後製；固定步進 960×600 比較是另一種場景，不能混用其數字。截圖回歸使用 SwiftShader，不能拿跑完的速度當作實機 FPS。

## 驗收

| 項目 | 結果 | 證據 |
|---|---|---|
| `npm test` | 2／2 通過 | [輸出](checks/npm-test.txt) |
| `npm run verify` normal | 81／81；28 張，全部 **0 px** | [JSON](checks/verify-normal.json) |
| `npm run verify -- --quality low` | 81／81；28 張，全部 **0 px** | [JSON](checks/verify-low.json) |
| inkhat 預設對最新 main | 擊殺／未擊殺／空揮各 91 幀，逐格 RGBA 完全一致 | [比較回執](evidence/report.json) |
| FX03／FX04／FX05 | 既有 bot 的 28 張關鍵幀、完整狀態／輸入 hash，在 main／預設／TJS 相同 | [比較回執](evidence/report.json) |
| 奧義 | 241 張（F0–F240）逐格 RGBA 一致，涵蓋收招；整份比較 **92／92** 通過 | [比較回執](evidence/report.json) |
| 官方 normal artcheck | **50／52**；controls 17／17、smoke 5／5、show 10／10、anim 17／17；trace 1／3 | [JSON](checks/artcheck-normal.json) |
| 官方 low show | 10／10 | [JSON](checks/artcheck-low.json) |
| TJS 開啟的官方 controls／smoke | 22／22；無錯誤，暖機後 geometry +1／texture +0，在原門檻內 | [JSON](checks/artcheck-tjs.json) |
| normal／low 各 50 次施放、reset／dispose、觸控、離線單檔 | 11／11；normal 暖機後 32 geometry／33 texture，low 32／22，無成長；釋放減少 4 geometry／1 texture | [JSON](runtime/report.json)、[normal](runtime/impact-normal.png)、[low](runtime/impact-low.png)、[觸控](runtime/mobile.png)、[離線](runtime/offline.png) |

官方 trace 的 **兩項失敗未修、未勾通過**：第一個差異 F264（冷卻 -0.0167 對 0），完美閃避 2 次對預期 3 次。以這次遠端確認的 main `8527772` 另行解出 `game/` 重跑，[main trace](checks/main-trace.json)與本分支整個 trace suite 逐字相同。沒有修改 artcheck、門檻或既有基準。

第一輪比較工具只錄到奧義中段，且用牆鐘間隔在低速軟體渲染器上連按 E，未完成三次施放；初次 FPS 也選到 SwiftShader 並逾時。保留 [初次回執](evidence/initial-report.json)，後續延長奧義並等待實際命中，FPS 改用完整 Chromium 的 Metal 後端，不能把初次失敗當成已通過的硬體證據。

## 重現與範圍限制

```sh
cd tools/blender/verify
npm ci
npm test
npm run verify
npm run verify -- --quality low
cd ../../..
mkdir -p /tmp/shadow-main-8527772
git archive 8527772 game | tar -x -C /tmp/shadow-main-8527772
node tools/blender/shadow-study.cjs /tmp/shadow-new-evidence /tmp/shadow-main-8527772
# 關閉其他驗證瀏覽器後單獨取樣；先啟動上面的 HTTP server。
node tools/blender/shadow-performance.cjs http://127.0.0.1:8000 /tmp/shadow-new-performance.json
node tools/blender/bundle-standalone.cjs /tmp/shadow-new-standalone.html
node tools/blender/check-shadow-tjs.cjs /tmp/shadow-new-runtime http://127.0.0.1:8000 /tmp/shadow-new-standalone.html
```

`checks/` 保留原始 JSON 與測試輸出；正式回歸工具的完整實際／基準／差異 PNG 可用上面的指令重產，本資料夾不重複存放全部零差異圖片。比較工具的逐格原始 PNG 留在回執的暫存路徑；版本庫保留並排影片、36 張全尺寸關鍵幀與連續 12 幀圖。

沒有覆寫任何 GLB。打包器已納入新程式及 MIT 授權，並在新暫存單檔上驗證；版本庫原本的 `play-standalone.html` 未重產，因此要試新版離線單檔請執行上述打包指令。觸控只有 Chromium 模擬，未測實體 iPhone／Safari；Orca 的背景遊戲頁曾停在載入，沒有算作遊戲通過證據，靜態比較播放器則另外檢視。全套技能的深度前置 pass、HDR、光學特效、外部資產／音訊生成沒有測，本次結論只適用於已採用的方法子集。
