# 合入 #39 的驗證紀錄

2026-11-30 將 main `47929229d96c654f183091a8c6622fd0ff7a5788`（#39）merge 到 #38 的 `qw123opl/assassin-follow-bones`，保留兩邊歷史。只有 `index.html` 與 `bundle-standalone.cjs` 衝突：採用 #39 的初始化順序、固定亂數／時鐘、`TESTKIT.ready`、模型名稱驗證，同時保留 v2 連結、彈簧骨、雙模型打包與 `compare.html`。

`testkit.js`、驗收工具程式及原版基準與 #39 完全一致；`character.js`、兩個 GLB、`compare.html` 與 #38 初次交付完全一致。未修改 FX03／04／05 或驗收門檻。以下結果是解完衝突後、merge commit 前取得，因此原始 JSON 的 `commit` 仍為第一父提交 `8e8f875`；`sources` 記錄實際測試檔案的 SHA-256，已逐檔核對與提交內容相同。

## 必跑驗收

在 `tools/blender/verify` 執行：

| 指令 | 結果 | 證據 |
| --- | --- | --- |
| `npm ci` | 成功，audit 0 vulnerabilities | 使用 #39 的 lockfile |
| `npm test` | 2／2 通過 | 像素差異與非空白畫布檢查 |
| `npm run verify` | exit 0；**81／81 通過**；28 張 960×600 畫面皆 **0 差異像素**；逐格輸入與狀態雜湊一致 | [原始 JSON](original-report.json)、[指令輸出](original.log) |
| `npm run verify -- --model v2` | exit 1；**缺少 `baselines/v2-normal/manifest.json`**；0 項檢查、0 張截圖，不能算通過 | [原始 JSON](v2-report.json)、[指令輸出](v2.log) |

正式驗收使用 macOS arm64、Playwright 1.65.1、Chromium 159.0.8154.6、SwiftShader，環境與 #39 基準一致。完整原版輸出在本機 `tools/blender/verify/out/2026-11-30T07-33-47-333Z-original-normal/`（含 report.html、PNG、trace.json、inputs.json）；本目錄保存原始評分與雜湊，未重複提交全部零差異 PNG。v2 不套用原版基準，未執行 baseline 指令或接受新畫面。

## v2 補充功能驗證

執行 `node tools/blender/bundle-standalone.cjs /tmp/assassin-follow-merge39-standalone.html` 成功，輸出 12.10 MB。透過 Ego Lite 開啟新單檔的 `?model=v2&verify=1`，執行 #39 同一個 `bot.cjs`，確認 `ASSASSIN_MODEL=v2`、60 根骨頭、跟隨骨啟用、固定時鐘啟用。

- **19／19 功能檢查通過、28 張非空白畫面**，858 格／14.3 秒模擬；WASD、FX03 四段普攻、FX04 煙幕、FX05 兩階蓄力亂舞、翻滾皆完成：[原始回執](v2-functional.json)。
- 已打開檢查 [翻滾中段](v2-roll-mid.png) 與 [二階亂舞第三次判定](v2-flurry-hit-3.png)：角色及特效可見。這是實際 Metal 畫面與功能驗證，**不是 v2 的像素回歸驗收**。
- 離開 `verify=1` 後，實際點擊「原版」連結，確認載入 57 根骨頭且跟隨骨停用；一般遊玩仍使用原本時鐘。固定驗收模式刻意把畫布鋪在左上，會遮住頁首，因此模型連結測試在一般模式進行。
- 既有 `play-standalone.html` 未重產；HTTP 試玩仍使用 `game/styles/blender/index.html?model=v2` 與 `game/styles/blender/compare.html`。

本次未重跑舊 artcheck、低畫質、手機或長時間效能測試；初次交付的舊 artcheck trace 缺口仍見上一層 README。剩餘事項是另行建立及審查 v2 的正式畫面基準；未將本次補充截圖自動設成基準，也沒有合併 PR。
