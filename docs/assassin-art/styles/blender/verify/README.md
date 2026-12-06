# 刺客 3D 自動驗收

> 以下保留 PR #39 當時的證據。現行 `npm run verify` 已預設驗 original／inkhat × normal／low 四組；新增基準與兩輪結果見 [inkhat／standard 基準](inkhat/README.md)，執行參數與需 HAO 同意的更新流程見[工具說明](../../../../../tools/blender/verify/README.md)。

本次以最新 main `69d2cc7c28b857acd9843461e069bc7d752d261e`（FX05 定稿合併）為基底，建立固定種子／60 Hz 的試玩入口、真實鍵盤機器人、基準圖、精確 RGBA 比對和評分表。`assassin.glb`、`character.js`、`fx.js`、共享遊戲邏輯及 `game/artcheck/` 均未修改。

原版模型 SHA-256：`cab346dcea95383b7c111cb314379d33c65445a5bde240cd019f9a45129aac5c`。

## 執行結果

每輪使用全新 Chromium，seed `12345`、960×600 畫布、DPR 1，完整模擬 858 格／14.3 秒（含 30 格暖機）。從走近敵人開始，依序完成四段普攻、Q 煙幕、J 按住 30 格後放開、J 按住 60 格後放開、A + K 翻滾。共 28 張關鍵幀，輸入、逐格狀態與程式／資產雜湊一併保存。

| 驗收 | 檢查 | 畫面 | 證據 |
|---|---:|---|---|
| 一般畫質重播 1 | 81／81 | 28 張，差異全部 0 px | [報告](runs/run-1/report.md)／[並排 HTML](runs/run-1/report.html) |
| 一般畫質重播 2 | 81／81 | 28 張，差異全部 0 px | [報告](runs/run-2/report.md)／[並排 HTML](runs/run-2/report.html) |
| 低畫質重播 | 81／81 | 28 張，差異全部 0 px | [報告](runs/low/report.md)／[並排 HTML](runs/low/report.html) |
| 比對器單元測試 | 2／2 | 單通道差 1 即被偵測；尺寸差與空白圖被拒絕 | `cd tools/blender/verify && npm test` |
| 既有官方一般畫質 | **50／52** | 兩項 trace 失敗，見下節 | [完整清單](official/README.md)／[JSON](official/normal.json) |
| 既有官方低畫質 | 10／10 | 無失敗 | [JSON](official/low.json) |
| 即時 HTTP／離線單檔 | 2／2 | 真實 RAF、移動、煙幕、nocd 正常，無頁面錯誤 | [紀錄](live/live-check.json)／[HTTP 圖](live/http-normal.png)／[離線圖](live/standalone-offline.png) |
| v2 | **跳過** | `assassin_v2.glb` 尚不存在 | [JSON](v2-absent/report.json) |

三輪的逐格狀態 SHA-256 都是 `a2cc5a3c2d74e0d100bd656318096c6ddd33285fba3b1a4592b7ef1726e4dd62`，輸入 SHA-256 都是 `56fa5095a612fefbe0cd1360b18a2397bc9009044bc9d67958226256c50971f9`。其中一般畫質兩輪分別對照預先建立的同一組基準，沒有邊驗收邊更新圖片。低畫質使用獨立基準。

環境：Mac mini、macOS arm64、Playwright **1.65.1**、Chromium **159.0.8154.6**、ANGLE Vulkan SwiftShader。工具會拒絕與基準不同的瀏覽器／平台／繪圖後端。精確差異門檻是 **0 像素**，不豁免反鋸齒差異。

## 畫面證據與人工檢視

已打開下方 28 幀總覽，並以原尺寸檢視普攻命中、煙幕、蓄力、低畫質亂舞及差異圖。普攻刃光、煙幕展開與消散、半蓄與滿蓄亂舞斬痕、收招清除及翻滾姿勢均有截到；這是回歸基準確認，不是重新評定已定稿特效的美術品質。

![28 個關鍵幀](overview.png)

[原尺寸基準](baselines/original-normal/manifest.json)列出每張圖的影格、角色／敵人狀態及 SHA-256。[第一輪差異圖範例](runs/run-1/smoke-bloom-diff.png)的淡灰底代表相同像素；如有差異會標紅。每輪的 `report.html` 都可離線並排瀏覽基準／目前／差異。

## 既有失敗與限制

官方 `trace` 的兩項失敗不能列為通過：第一個不同影格是 **264**（影襲冷卻 `-0.0167` 對 `0`），完美閃避是 **2** 次、預期 **3** 次。將未修改的 main `69d2cc7` 以 `git archive HEAD game` 解到獨立暫存目錄，使用同一套 Playwright 重跑後，[main 的整個 trace suite](official/main-trace.json)與本分支結果逐字相同；擊倒數兩者均為 12。本任務未更新 trace 基準、未改門檻，也不宣稱整套官方驗收全綠。

- 固定練習靶有 3200 HP、AI 暫停；只在起始擺場。其後所有技能、傷害、位移和冷卻走遊戲原邏輯，機器人不直接呼叫攻擊函式。這不是敵人戰術／勝率測試。
- 按住 J 原本會先出一記普攻，接著才蓄力；保持原行為。六次亂舞判定已追蹤，但不保證六刀都接觸敵人，實際扣血另有紀錄。
- 截圖只保護畫布，HUD、FPS 和觸控 DOM 不進像素比較。官方 controls 的 17 個操作均通過，但真實手機、Safari 和真實 GPU 效能尚未驗證。
- 本次沒有候選模型，所以 v2 美術、骨架契約及並排候選的實際畫面尚未驗證。程式已支援網址 `?model=v2`，驗收缺檔會明確跳過；存在後必須建立其獨立基準。
- 初期本機 HTTP 被 sandbox 阻擋，改在允許 localhost／Chromium 的環境執行。元素截圖的穩定等待曾與固定時鐘衝突；改為檢查固定畫布矩形後做 Playwright 裁切截圖，正式兩輪均通過。
- 最後補強輸出／基準目錄的排他建立，避免同時執行者覆寫；已驗證既有輸出和既有基準均以非零結束碼拒絕。此檔案寫入保護不變更上述機器人或遊戲畫面。

## 重跑與試玩

從 repo 根目錄：

```sh
cd tools/blender/verify
npm ci
npx playwright install chromium
npm run verify
npm run verify -- --quality low
npm run verify -- --model v2
```

輸出會放在新的 `tools/blender/verify/out/<時間>-<model>-<quality>/`，有失敗會回傳非零結束碼。基準更新需明確指定新的路徑，現有基準不會被自動覆寫；完整設計與指令見[工具說明](../../../../../tools/blender/verify/README.md)。

手動試玩可從 repo 根目錄執行 `python3 -m http.server 8000 --bind 127.0.0.1`，開啟 `http://127.0.0.1:8000/game/styles/blender/index.html`。WASD 移動，J 普攻／按住蓄力，Q 煙幕，K 或 Shift 翻滾；不要加 `verify=1`，該參數是手動逐格測試模式。

正式官方驗收使用局部安裝的 Playwright，不需 root package.json：

```sh
NODE_PATH="$PWD/tools/blender/verify/node_modules" node game/artcheck/run.js --page game/styles/blender/index.html trace controls smoke show anim
NODE_PATH="$PWD/tools/blender/verify/node_modules" node game/artcheck/run.js --page game/styles/blender/index.html --low show
```

方法參考 [threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) 的固定種子、Playwright 回歸、真實輸入機器人與評分表；只借方法，未安裝整包。兩個具體範例的連結列在工具說明。
