# v4 最終驗證

測試時間：2026-11-30，macOS arm64。基底 `8527772e4c3eb56db01fa869b7636dae45f1c0a8`；測試在提交前執行，`report.json` 的 `sources` 記錄實際工作樹 SHA-256，不能把 report 的基底 commit 誤讀為只測未修改 main。GLB SHA-256 見 [build.json](build.json)，所有機器報告已核對為正式 GLB。

| 指令／檢查 | 結果 | 證據 |
|---|---|---|
| `npm test`（`tools/blender/verify`） | 2／2，exit 0 | [完整輸出](npm-test.log) |
| `npm run verify` | 81／81，28 張全部 0 px，exit 0 | [報告](verify-normal/report.json) · [完整輸出](verify-normal.log) |
| `npm run verify -- --quality low` | 81／81，28 張全部 0 px，exit 0 | [報告](verify-low/report.json) · [完整輸出](verify-low.log) |
| 未修改 bot：inkhat 一般 | 53／53，28 張非空白畫布 | [報告](functional/inkhat-normal/report.json) |
| 未修改 bot：inkhat_v4 一般 | 53／53，28 張非空白畫布 | [報告](functional/inkhat_v4-normal/report.json) |
| 未修改 bot：inkhat_v4 低畫質 | 53／53，28 張非空白畫布，三組流程 exit 0 | [報告](functional/inkhat_v4-low/report.json) · [輸出](functional.log) |
| 官方 v4：controls／smoke／show／anim | 17／17、5／5、10／10、17／17 | [報告](artcheck/report.json) · [完整輸出](artcheck.log) |
| 官方 v4 完整 `trace controls smoke show anim` | **50／52，exit 1**；trace 1／3 | 同上 |
| 官方 v4 `--low show` | 10／10，exit 0 | [報告](artcheck-low/report-low.json) · [完整輸出](artcheck-low.log) |
| 未修改 inkhat `trace` 對照 | **1／3，exit 1**；相同兩項失敗，2400 格與 v4 相同 | [報告](inkhat-trace/report.json) · [完整輸出](inkhat-trace.log) |
| Blender 輸出重匯入與來源保護 | 通過；四段各 121 格，最大矩陣誤差 6.62e-6 | [verification.json](verification.json) |
| 121 個既有 GLB／邏輯／FX／驗證輸入 | 對基底逐檔完全相同 | [protected-files.json](protected-files.json) |
| 原生瀏覽器 UI、預設、比較頁、離線六模型／WASD／J／K | **16／17，exit 1**；手機寬度一項失敗 | [ui-checks.json](ui-checks.json) |

正式驗證用 Playwright 1.65.1、Chromium／SwiftShader，沿用基準指定環境。並排影片與 UI 使用 Ego Lite 的 Apple M4 Metal，兩者證據分開，不將 SwiftShader 的通過稱為實體手機或真實 GPU 效能通過。

三組功能機器人各記錄 828 格，另有 30 格暖機，測四段普攻、煙幕、一／二階蓄力六刀亂舞與翻滾。排除唯一的 `model` 標籤，三組逐格遊戲／敵人／FX03／FX04／FX05 顯示狀態雜湊相同，鍵盤輸入雜湊也相同。姿勢與貼刀 FX 的像素有意變更；v4 沒有已審核黃金圖，不列為新模型像素回歸通過。

## 保留的失敗與限制

1. 官方 trace 第一個不一致在 F264：基準冷卻 -0.0167、本頁 0；完美閃避基準 3 次、本頁 2 次；擊倒 12 次通過。v4 和未改 inkhat 的 2400 格逐值相同，[trace-equivalence.json](trace-equivalence.json) 記錄雜湊。沒有修改基準、遊戲邏輯或驗收容差。
2. 手機寬度設定 390 px，原墨笠和 v4 的 `scrollWidth` 都是 432 px，`clientWidth` 是 390 px。初版補查把會被內容撐大的 `innerWidth` 當分母，經打開截圖發現後改為直接比較指定 390 px，最終明確失敗；[手機圖](mobile-page.png) 保留問題。這是既有 UI，不在本動畫工單擴修；不是實體手機驗收。
3. 輕擊二官方最快刀速 F2、判定 F4–12、最大 .762；位於容許的判定前 2 格邊界。符合現有機器門檻，仍不是判定窗內峰值，未宣稱時序最佳化。
4. 完整身體／刀／斗笠碰撞、所有方向與接招組合、Safari 和長時間效能未驗。亂舞刀路急轉 14→16 未改善，十二法則不是十二項全通過；參見 [README](README.md)。

## 證據保存範圍

repo 提交四段 MP4、四段原始座標 JSON、連續逐幀圖、Blender 修正層、來源雜湊、完整機器 JSON／文字輸出及精選畫面。正式 verifier 與功能 bot 的全部單張 PNG、完整逐格 trace／inputs 仍在本機 `tools/blender/verify/out/v4-final-*`，沒有重複提交數百張基準／差異圖；報告中的這些檔名描述本機原始輸出。正式基準仍在原本 `docs/assassin-art/styles/blender/verify/baselines/`。

建置前第一次 `npm test` 因未安裝 pngjs 失敗；依 lockfile 執行 `npm ci` 後重跑通過。沙箱曾擋本機 HTTP／IPC／uv 快取，取得本機工具權限後完成重跑；沒有跳過或繞過官方驗證。測試程式與最終產物清單見 [delivery-audit.json](delivery-audit.json)。
