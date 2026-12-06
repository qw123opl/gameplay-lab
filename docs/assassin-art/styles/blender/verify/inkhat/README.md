# 深墨斗笠／standard 截圖基準

依本工單中 HAO 同意，以 main `8527772e4c3eb56db01fa869b7636dae45f1c0a8` 的預設畫面建立基準。新增 [inkhat-normal](../baselines/inkhat-normal/manifest.json) 與 [inkhat-low](../baselines/inkhat-low/manifest.json)，各含 28 張 960×600 原尺寸 PNG。基準首建各 49／49 功能與非空白檢查通過。

驗收工具與下列正式執行的來源 commit 為 `8f45ba84e0ce17a51b1057844674dd6d8e261ffb`；後續提交只加入證據與總覽工具。完整程式、資產與工具 SHA-256 存於各次 `report.json`。相對 main 的 [範圍核對](scope.json) 涵蓋 127 個受保護檔案：整個 `game/`、原版 normal／low 基準、bot 與 RGBA 比對器均無變更，沒有覆寫任何 GLB。原版基準仍是 PR #39 的原始檔案。

## 連續兩輪結果

兩輪完整 `npm run verify` 依序執行，**8 組全部通過、656／656 檢查、224 幀全部 0 px**。兩輪均比對事先建立的同一批基準，中間沒有更新基準或修改驗收程式。

| 組合 | 第一輪 | 第二輪 | 每輪畫面差異 |
|---|---|---|---|
| original／normal | [82／82](runs/run-1/original-normal/report.md) | [82／82](runs/run-2/original-normal/report.md) | 28 幀全部 0 px |
| original／low | [82／82](runs/run-1/original-low/report.md) | [82／82](runs/run-2/original-low/report.md) | 28 幀全部 0 px |
| inkhat／normal | [82／82](runs/run-1/inkhat-normal/report.md) | [82／82](runs/run-2/inkhat-normal/report.md) | 28 幀全部 0 px |
| inkhat／low | [82／82](runs/run-1/inkhat-low/report.md) | [82／82](runs/run-2/inkhat-low/report.md) | 28 幀全部 0 px |

[第一輪總報告](runs/run-1/report.md)／[JSON](runs/run-1/report.json)；[第二輪總報告](runs/run-2/report.md)／[JSON](runs/run-2/report.json)。各組目錄保留目前／基準／差異 PNG、並排 `report.html`、`report.json`、逐格 `trace.json` 及 `inputs.json`。已打開原版與 inkhat 的煙幕差異圖，沒有紅色差異像素。

[交付完整性核對](integrity.json) 確認八組報告的全部來源雜湊仍對應交付時檔案，截圖 SHA-256、逐格軌跡與輸入檔也全部吻合報告。

## 28 幀總覽與目視檢查

![inkhat 一般畫質 28 幀](overview-normal.png)

![inkhat 低畫質 28 幀](overview-low.png)

已實際打開兩張總覽，另以原尺寸檢視第四段普攻命中、煙幕展開、滿蓄提示、低畫質第六刀亂舞與翻滾中段。可見深墨斗笠與既有普攻刃光、煙幕展開／清除、亂舞斬痕／收招及翻滾殘影；沒有新增美術調整。總覽只將截圖等比縮小排列並標示名稱／影格，像素比較使用未加工的原尺寸 PNG。這是已核准畫面的回歸記錄，不是重新評定 FX03／FX04／FX05 美術品質。

## 執行與環境

從 repo 根目錄：

```sh
cd tools/blender/verify
npm ci
npx playwright install chromium
npm test
npm run verify -- --out out/replay-1
npm run verify -- --out out/replay-2
```

`verify` 預設依序跑 original-normal、original-low、inkhat-normal、inkhat-low。original 明確帶 `model=original&shading=standard`；inkhat 不帶 `model`／`shading`，並驗證實際 `assassin_inkhat.glb` 與 standard 打光狀態，所以也會攔住之後無意改掉預設入口的回歸。`--model inkhat` 可只跑 inkhat 的兩種畫質，`--model original --quality normal` 可限縮單一組。

環境：Mac mini、macOS arm64、Playwright 1.65.1、Chromium 159.0.8154.6、ANGLE Vulkan SwiftShader；1280×900 viewport、960×600 畫布、DPR 1、seed 12345。每組全新 Chromium，858 格／14.3 秒模擬時間，包含 30 格暖機。每輪四組共 112 張，像素差異門檻為 **0 px**；功能檢查、完整狀態重播、輸入重播與 28 幀清單都必須一致。

inkhat 兩種畫質的狀態 SHA-256 為 `3592d6d67d38a8d7491443b0d371ecb27a46b3f29951d134f9c4e3e7ccab68a9`，輸入 SHA-256 為 `56fa5095a612fefbe0cd1360b18a2397bc9009044bc9d67958226256c50971f9`。original 仍比對自己的舊基準，不將不同模型的狀態雜湊混用。

比對器與矩陣單元測試 4／4 通過，涵蓋單通道差 1、空白／尺寸錯誤、四組預設、篩選、基準參數歧義，以及 skipped／不足 28 幀／差異／程序失敗不能計為通過。[實際負向執行](guard-checks.json) 3／3 通過：缺基準回傳非零、既有輸出目錄被拒絕、既有基準不能覆寫。

## 之後更新預設畫面或基準

**必須先取得 HAO 同意，並在 PR 記錄核准範圍。** 不可因測試變紅就替換基準。先將核准的畫面在新目錄建立候選，保留舊基準，產生 normal／low 的 28 幀總覽與前後差異供 HAO 看圖；原版基準不能隨 inkhat 一起更新。

```sh
# 在 tools/blender/verify 執行；下列 normal 完成後，low 也須用獨立新目錄完整重做
npm run baseline -- --model inkhat --quality normal --baseline out/proposed-inkhat-normal
npm run verify -- --model inkhat --quality normal --baseline out/proposed-inkhat-normal --out out/proposed-replay-1
npm run verify -- --model inkhat --quality normal --baseline out/proposed-inkhat-normal --out out/proposed-replay-2
```

兩次比對都必須對同一個候選基準達到 0 px。HAO 核准採用後才依核准內容替換版本庫基準，再連跑兩次完整 `npm run verify`，附四組報告與圖片。工具本身拒絕覆寫既有基準；更新是明確受審查的變更，不是驗收副作用。若改了預設模型種類，也須同步調整驗收預期及受保護組合，不能繼續假稱它是 inkhat。

## 試玩與限制

從 repo 根目錄執行 `python3 -m http.server 8000 --bind 127.0.0.1`，開啟 `http://127.0.0.1:8000/game/styles/blender/index.html` 即是 inkhat／standard；原版用 `?model=original`，低畫質加 `?low=1`。WASD 移動、J 普攻／按住蓄力、Q 煙幕、K 或 Shift 翻滾。正常試玩不要加 `verify=1`，該參數會固定時鐘。

- SwiftShader 精確畫面回歸不代表真實 GPU 效能；真實手機、Safari 與實機幀率本工單未驗證。
- 截圖只比較 WebGL 畫布，沒有驗 DOM／HUD／觸控排版。固定練習靶暫停 AI，不是完整敵人戰術測試。
- 本次僅擴充 verify；沒有重跑既有 `game/artcheck/` 全套，也沒有宣稱其歷史失敗已修好。PR #39 的 trace 差異記錄保留在[原驗收說明](../README.md)。
- 其他模型 v2／v3／baked 的像素基準、toon 打光與離線單檔不在本次涵蓋範圍。
