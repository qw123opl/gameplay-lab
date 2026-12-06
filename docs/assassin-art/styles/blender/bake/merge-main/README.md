# #40 合入 #39／#38／#41 的驗證

已將 main `36ce446`（包含 #39 verify、#38 跟隨骨、#41 動作修正）merge 到 #40，保留兩邊歷史；沒有重製任何模型、修改彈簧參數或動畫修正層。三個衝突檔是 `index.html`、`compare.html`、`bundle-standalone.cjs`。

保留 main 的 `ASSASSIN_MODEL`、`TESTKIT.install()`／`ready`、固定時鐘與未知模型拒絕邏輯，再加入 `baked`；舊 Tripo 參數現在依 main 規則顯示載入失敗，不再回退原版。保留 v2／v3 切換連結，增加 Blender 烘焙連結；烘焙版仍是原版 57 骨／13 動作，v2／v3 為 60 骨並啟用配件彈簧。

比較頁保留 **三欄**，預設原版／v2／v3，各欄可選 baked；`compare.html?right=baked` 直接放入右欄，`left`／`middle` 同理。三側獨立遊玩，沒有同步輸入。單檔已重產為四模型版，約 21.93 MB。

![三欄保留，右欄切至 baked](compare-page.png)

## 指定驗收

在 `tools/blender/verify` 使用 `npm ci --ignore-scripts --offline` 安裝原 lockfile 相依，沒有更改版本。

| 指令 | 結果 | 證據 |
|---|---|---|
| `npm test` | **2/2 通過** | [完整輸出](unit.log) |
| `npm run verify -- --out out/bake-merge-original` | **81/81 通過，28 張均為 0 差異像素** | [JSON](original-report.json) · [log](original.log) |
| `npm run verify -- --model v2 --out out/bake-merge-v2` | **exit 1：缺獨立基準**，0 項、0 張，不能算通過 | [JSON](v2-report.json) · [log](v2.log) |
| `npm run verify -- --model v3 --out out/bake-merge-v3` | **exit 1：缺獨立基準**，0 項、0 張，不能算通過 | [JSON](v3-report.json) · [log](v3.log) |
| `npm run verify -- --model baked --out out/bake-merge-baked` | **exit 1：缺獨立基準**，0 項、0 張，不能算通過 | [JSON](baked-report.json) · [log](baked.log) |

verify 只在模型參數白名單增加 baked；既有通用路徑自然載入 `assassin_baked.glb`，沒有修改 bot、比較器、測試或門檻，也沒有建立／接受新基準。原版 28 張像素基準、逐格狀態與輸入雜湊全部相同。完整 PNG／差異圖／trace 留在本機 `tools/blender/verify/out/bake-merge-original/`；這裡保存評分與雜湊，避免重複提交零差異圖。

## 缺基準模型的功能證據

沿用 #38／#41 的方式，直接呼叫未修改的 `bot.cjs`，另行記錄功能與非空白畫面，**不當作像素回歸通過**。本輪採用與正式驗收相同的 Chromium／SwiftShader，從四模型單檔在 Network offline 下執行：

```sh
node tools/blender/check-bake-functional.cjs tools/blender/verify/out/bake-merge-functional
```

輸出目錄必須不存在。每版 858 格（828 格記錄與 30 格暖機）、28 張 960×600 畫布，涵蓋 WASD、四段普攻、煙幕、兩階蓄力亂舞與翻滾。

| 模型 | 結果 | 完整回執 |
|---|---|---|
| v2 | **50/50**；正確 60 骨／13 動作；彈簧實際偏移且不超角度上限 | [JSON](v2-functional.json) |
| v3 | **50/50**；正確 60 骨／13 動作；彈簧實際偏移且不超角度上限 | [JSON](v3-functional.json) |
| baked | **49/49**；正確 57 骨／13 動作、unlit、未啟用跟隨骨 | [JSON](baked-functional.json) |

三版皆沒有頁面／console／請求錯誤；鍵盤輸入與原版相同，去除 model 標籤後的 828 格遊戲／FX 狀態逐格相同：[核對結果](replay-comparison.json)。這不代表角色與貼刀 FX 的像素完全相同。已實際打開 baked 的四張代表圖及 v2／v3 收尾圖，角色與特效均可見；每張完整畫面 SHA 保留在回執。

| 關鍵幀 | baked | v2 | v3 |
|---|---|---|---|
| 輕擊二 | [圖](baked-basic-2-hit.png) | [圖](v2-basic-2-hit.png) | [圖](v3-basic-2-hit.png) |
| 收尾 | [圖](baked-basic-4-hit.png) | [圖](v2-basic-4-hit.png) | [圖](v3-basic-4-hit.png) |
| 二階亂舞第三次判定 | [圖](baked-flurry-2-hit-3.png) | [圖](v2-flurry-2-hit-3.png) | [圖](v3-flurry-2-hit-3.png) |
| 翻滾中段 | [圖](baked-roll-mid.png) | [圖](v2-roll-mid.png) | [圖](v3-roll-mid.png) |

另外以正常頁面版面實際點擊原版→v2→v3→baked 連結，檢查選取標記、網址參數、材質、彈簧啟用狀態、鍵盤移動與煙幕，再測 390×844 觸控攻擊及 Tripo 舊網址拒絕：[回執](offline-input.json) · [log](offline.log) · [手機尺寸畫面](mobile-baked.png)。比較頁先確認預設三版，再實際把右欄切為 baked，三頁完成載入且無錯誤：[回執](compare.log)。

## 保留性與限制

[檔案核對](preservation.json)：14 個重要檔案與 main 位元組相同，包含原版／v2／v3 GLB、修正層 `.blend`、Blender 建置腳本、testkit、共享遊戲、ui、bot／比較器／測試與 lockfile；58 個基準檔案全部不變。`character.js` 的彈簧函式與 v3 phase 處理逐字相同，只有 #40 原有 unlit／受擊閃光分支不同；`fx.js` 也僅保留原有 unlit 煙幕相容分支。baked GLB 沒有變動，仍通過 2210 個非圖片 bufferView 不變性檢查。

檢查在 merge commit 前執行，報告 `commit` 是第一父提交 `0943904`；JSON 的 `sources` 才是實際解衝突後檔案雜湊，已核對與提交內容一致。沒有重新調動作或招式數值，也沒有恢復 Tripo 方案。

本輪未重跑舊 `game/artcheck` 或省電像素基準；先前 artcheck 的 F264 冷卻與完美閃避 2／3 缺口仍列為歷史未解問題，不能把新 verify 通過解讀成它們已修好。v2／v3／baked 的正式像素基準仍待另行建立與人工審查；手機只測 Chromium 觸控模擬，未驗真實 iPhone／Safari 或原生 GPU 效能。PR 保留 draft，合併由協調者執行。
