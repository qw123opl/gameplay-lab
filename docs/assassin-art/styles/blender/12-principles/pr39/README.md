# PR #39 機器人與差異圖

固定種子 v3 候選擷取的功能檢查 48/48，頁面錯誤 0，28 張圖已產生。這是未審核候選，**不是 v3 黃金圖回歸通過**；原版基準未覆寫。

在臨時副本載入 PR #39 的 testkit，僅加 v3 參數／模型路徑與測試初始化 hook；實際交付頁的 testkit 沒有改。採同版 Playwright / Chromium / SwiftShader，逐格鍵盤輸入雜湊與原版相同；排除 model 名稱後，828 格遊戲與 FX 狀態全部相同。原版-v3 畫面本來就會因模型與動作不同，以下嚴格零差異只有 0/28 張；差異不能當成通過，也不能直接認定 FX 回歸。

[完整機器人報告](robot-report.json) · [差異量測](differences.json) · [輸入](inputs.json) · [逐格狀態](trace.json)

| 關鍵幀 | F | 差異像素 | 畫面 |
|---|---:|---:|---|
| idle | 30 | 602 | [原版](idle-original.png) / [v3](idle.png) / [差異](idle-diff.png) |
| walk | 41 | 1550 | [原版](walk-original.png) / [v3](walk.png) / [差異](walk-diff.png) |
| near-target | 54 | 1075 | [原版](near-target-original.png) / [v3](near-target.png) / [差異](near-target-diff.png) |
| basic-1-windup | 55 | 2693 | [原版](basic-1-windup-original.png) / [v3](basic-1-windup.png) / [差異](basic-1-windup-diff.png) |
| basic-1-hit | 59 | 4905 | [原版](basic-1-hit-original.png) / [v3](basic-1-hit.png) / [差異](basic-1-hit-diff.png) |
| basic-2-windup | 82 | 3932 | [原版](basic-2-windup-original.png) / [v3](basic-2-windup.png) / [差異](basic-2-windup-diff.png) |
| basic-2-hit | 86 | 4752 | [原版](basic-2-hit-original.png) / [v3](basic-2-hit.png) / [差異](basic-2-hit-diff.png) |
| basic-3-windup | 109 | 3043 | [原版](basic-3-windup-original.png) / [v3](basic-3-windup.png) / [差異](basic-3-windup-diff.png) |
| basic-3-hit | 113 | 5306 | [原版](basic-3-hit-original.png) / [v3](basic-3-hit.png) / [差異](basic-3-hit-diff.png) |
| basic-4-windup | 136 | 3855 | [原版](basic-4-windup-original.png) / [v3](basic-4-windup.png) / [差異](basic-4-windup-diff.png) |
| basic-4-hit | 144 | 7702 | [原版](basic-4-hit-original.png) / [v3](basic-4-hit.png) / [差異](basic-4-hit-diff.png) |
| smoke-start | 202 | 1298 | [原版](smoke-start-original.png) / [v3](smoke-start.png) / [差異](smoke-start-diff.png) |
| smoke-bloom | 220 | 1397 | [原版](smoke-bloom-original.png) / [v3](smoke-bloom.png) / [差異](smoke-bloom-diff.png) |
| smoke-sustain | 280 | 969 | [原版](smoke-sustain-original.png) / [v3](smoke-sustain.png) / [差異](smoke-sustain-diff.png) |
| smoke-cleared | 532 | 1141 | [原版](smoke-cleared-original.png) / [v3](smoke-cleared.png) / [差異](smoke-cleared-diff.png) |
| charge-1 | 570 | 2099 | [原版](charge-1-original.png) / [v3](charge-1.png) / [差異](charge-1-diff.png) |
| flurry-1-hit-1 | 574 | 1437 | [原版](flurry-1-hit-1-original.png) / [v3](flurry-1-hit-1.png) / [差異](flurry-1-hit-1-diff.png) |
| flurry-1-hit-3 | 589 | 1585 | [原版](flurry-1-hit-3-original.png) / [v3](flurry-1-hit-3.png) / [差異](flurry-1-hit-3-diff.png) |
| flurry-1-hit-6 | 610 | 1470 | [原版](flurry-1-hit-6-original.png) / [v3](flurry-1-hit-6.png) / [差異](flurry-1-hit-6-diff.png) |
| flurry-1-recover | 658 | 865 | [原版](flurry-1-recover-original.png) / [v3](flurry-1-recover.png) / [差異](flurry-1-recover-diff.png) |
| charge-2 | 747 | 215 | [原版](charge-2-original.png) / [v3](charge-2.png) / [差異](charge-2-diff.png) |
| flurry-2-hit-1 | 751 | 1434 | [原版](flurry-2-hit-1-original.png) / [v3](flurry-2-hit-1.png) / [差異](flurry-2-hit-1-diff.png) |
| flurry-2-hit-3 | 758 | 1443 | [原版](flurry-2-hit-3-original.png) / [v3](flurry-2-hit-3.png) / [差異](flurry-2-hit-3-diff.png) |
| flurry-2-hit-6 | 779 | 1520 | [原版](flurry-2-hit-6-original.png) / [v3](flurry-2-hit-6.png) / [差異](flurry-2-hit-6-diff.png) |
| flurry-2-recover | 827 | 962 | [原版](flurry-2-recover-original.png) / [v3](flurry-2-recover.png) / [差異](flurry-2-recover-diff.png) |
| roll-start | 828 | 1686 | [原版](roll-start-original.png) / [v3](roll-start.png) / [差異](roll-start-diff.png) |
| roll-mid | 834 | 1813 | [原版](roll-mid-original.png) / [v3](roll-mid.png) / [差異](roll-mid-diff.png) |
| roll-recover | 858 | 1318 | [原版](roll-recover-original.png) / [v3](roll-recover.png) / [差異](roll-recover-diff.png) |
