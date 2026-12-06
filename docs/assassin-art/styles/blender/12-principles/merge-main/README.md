# #41 合入最新 main 的驗證紀錄

2026-11-30 將 main `8373fec73eeb088d472c316009b6d0c8c70510cd`（已合併 #38、#39）merge 到 `qw123opl/assassin-12-principles`，保留兩邊歷史。衝突只有 `index.html` 與 `bundle-standalone.cjs`：保留 main 的 testkit 提前載入、固定時鐘初始化、`TESTKIT.ready`、`ASSASSIN_MODEL` 與未知模型拒絕邏輯，再加入 v3 選項及三模型打包。

v2／原版資產、彈簧實作、v3 資產與 Blender 修正層均未重製；三欄 compare 保留。`character.js` 相對 main 只有原先 v3 的三段 phase 直通，其他動作與跟隨骨不變。verify 僅增加 v3 參數與模型路徑，未修改 bot、比較器、測試、原版基準或任何通過門檻；FX03／04／05 與共享遊戲程式相對 main 不變。[主要檔案雜湊核對](preservation.json) 11／11 相同。

## 指定驗收

在 `tools/blender/verify` 執行 `npm ci --ignore-scripts --offline`，安裝成功、audit 0 vulnerabilities，然後：

| 指令 | 結果 | 原始證據 |
|---|---|---|
| `npm test` | **2／2 通過** | [log](unit.log) |
| `npm run verify -- --out out/merge-main-original` | **81／81 通過，28 張全部 0 差異像素**；環境、逐格輸入與狀態雜湊一致 | [JSON](original-report.json) · [log](original.log) |
| `npm run verify -- --model v2 --out out/merge-main-v2` | **exit 1**，缺 `baselines/v2-normal/manifest.json`；0 項、0 張，不能算通過 | [JSON](v2-report.json) · [log](v2.log) |
| `npm run verify -- --model v3 --out out/merge-main-v3` | **exit 1**，缺 `baselines/v3-normal/manifest.json`；0 項、0 張，不能算通過 | [JSON](v3-report.json) · [log](v3.log) |

正式驗收使用 macOS arm64、Playwright 1.65.1、Chromium 159.0.8154.6、SwiftShader，與原版基準環境相同。以上在 merge commit 前執行，JSON 的 `commit` 是第一父提交 `4d24aff`；`sources` 是實際解衝突後檔案的 SHA-256，已逐檔核對。本機 `tools/blender/verify/out/merge-main-original/` 留有完整 PNG、差異圖、trace、inputs、HTML；本目錄保存評分及雜湊，不重複提交 28 張零差異圖。

## v2／v3 補充功能驗證

依 #38 合入 #39 時的方式，用原封不動的 `bot.cjs` 在 Ego Lite／Apple M4 Metal 執行真實鍵盤輸入；補充功能結果和缺少基準的正式驗收分開呈現，**沒有產生或接受新基準**。

`node tools/blender/bundle-standalone.cjs /tmp/assassin-principles-merged.html` 產出 16.90 MB 單檔。在 Network offline 下，兩版各完成 **49／49 功能檢查、28 張非空白 960×600 畫布**：19 項原 bot 斷言、28 項畫布、正確模型與時鐘、執行錯誤檢查。每版 858 格／14.3 秒（828 格記錄＋30 格暖機），覆蓋 WASD、四段普攻、煙幕、兩階蓄力亂舞及翻滾。

- [v2 完整回執](v2-functional.json)、[v3 完整回執](v3-functional.json)：兩版皆 60 骨、13 動作、跟隨骨啟用，window error／unhandled rejection 為 0。
- [重播核對](replay-comparison.json)：兩版鍵盤輸入與原版相同；排除 model 標籤後，828 格遊戲／FX 狀態全部相同。這不等於角色與貼刀 FX 的像素相同。
- 已打開檢查輕擊二、收尾、亂舞與翻滾的代表圖，角色及特效可見；完整 28 張各在本機 `out/merge-main-v2-functional/`、`out/merge-main-v3-functional/`，每張 SHA-256 記在回執中。

| 關鍵幀 | v2 | v3 |
|---|---|---|
| 輕擊二 F86 | [畫面](v2-basic-2-hit.png) | [畫面](v3-basic-2-hit.png) |
| 收尾 F144 | [畫面](v2-basic-4-hit.png) | [畫面](v3-basic-4-hit.png) |
| 二階亂舞第三次判定 F758 | [畫面](v2-flurry-2-hit-3.png) | [畫面](v3-flurry-2-hit-3.png) |
| 翻滾中段 F834 | [畫面](v2-roll-mid.png) | [畫面](v3-roll-mid.png) |

離開 `verify=1` 後，在同一離線單檔實際點擊 v3→v2→原版→v3：三版載入正確、選取標記正確、一般時鐘會前進且非手動模式；原版 57 骨／無配件彈簧，v2／v3 60 骨／彈簧開啟。[切換回執](switching.json) · [單檔畫面](standalone-v3.png)。HTTP `compare.html` 三欄也都成功載入及運行：[回執](compare.json) · [三欄畫面](compare.png)。

功能重跑：先依 ego-browser skill 開自己的 task space、載入新版單檔並設定 Network offline；設定 `globalThis.mergeCheck={root:repo絕對路徑,spaceId:實際ID,model:'v2或v3',url:完整單檔網址含model與verify=1及seed=12345,out:不存在的輸出資料夾}`，再以 async wrapper 執行本目錄的 [functional-ego.mjs](functional-ego.mjs)。腳本使用 verify 的已安裝相依與原 bot，只寫輸出，不寫任何基準。每版使用新頁載入狀態，不能重複 prepare。

## 範圍與限制

本次只整合 main，沒有重新調動作或改招式數值。未重跑舊 artcheck、低畫質、手機或長時間效能；原交付的 F264 冷卻、完美閃避 2／3 缺口及輕擊二刀路限制仍見[原報告](../README.md)。v2／v3 尚待另行建立並審查正式畫面基準，Metal 功能驗證不等於 SwiftShader 像素回歸或真實裝置效能。既有 `play-standalone.html` 未覆寫；PR 的合併交由協調者執行。
