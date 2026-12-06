# 刺客自動驗收

狀態：**passed**；inkhat / normal；seed=12345。

機器檢查 82/82；錯誤 0。

- [x] appearance：實際載入 assassin_inkhat.glb；standard 打光；未指定 model/shading，驗證頁面預設
- [x] environment：瀏覽器、GPU 後端、平台、尺寸必須和基準一致
- [x] configuration：種子、模型、打光及畫質必須和基準一致（#39 未記 shading 時為 standard）
- [x] fixture：固定練習靶，3200 HP，敵人 AI 暫停；玩家招式及冷卻照原邏輯
- [x] canvas:idle：960×600 非空白畫布
- [x] pixels:idle：0 px，ratio=0
- [x] paused-clock：真實等待不會推進模擬
- [x] canvas:walk：960×600 非空白畫布
- [x] pixels:walk：0 px，ratio=0
- [x] walk：WASD 移動 2.342 世界單位
- [x] canvas:near-target：960×600 非空白畫布
- [x] pixels:near-target：0 px，ratio=0
- [x] canvas:basic-1-windup：960×600 非空白畫布
- [x] pixels:basic-1-windup：0 px，ratio=0
- [x] canvas:basic-1-hit：960×600 非空白畫布
- [x] pixels:basic-1-hit：0 px，ratio=0
- [x] canvas:basic-2-windup：960×600 非空白畫布
- [x] pixels:basic-2-windup：0 px，ratio=0
- [x] canvas:basic-2-hit：960×600 非空白畫布
- [x] pixels:basic-2-hit：0 px，ratio=0
- [x] canvas:basic-3-windup：960×600 非空白畫布
- [x] pixels:basic-3-windup：0 px，ratio=0
- [x] canvas:basic-3-hit：960×600 非空白畫布
- [x] pixels:basic-3-hit：0 px，ratio=0
- [x] canvas:basic-4-windup：960×600 非空白畫布
- [x] pixels:basic-4-windup：0 px，ratio=0
- [x] canvas:basic-4-hit：960×600 非空白畫布
- [x] pixels:basic-4-hit：0 px，ratio=0
- [x] FX03-combo：light → light2 → light → finisher；靶損血 72.06
- [x] FX03-visible：普攻刃光確實顯示
- [x] FX04-smoke：Q 觸發煙幕、正常冷卻及致盲
- [x] canvas:smoke-start：960×600 非空白畫布
- [x] pixels:smoke-start：0 px，ratio=0
- [x] canvas:smoke-bloom：960×600 非空白畫布
- [x] pixels:smoke-bloom：0 px，ratio=0
- [x] canvas:smoke-sustain：960×600 非空白畫布
- [x] pixels:smoke-sustain：0 px，ratio=0
- [x] canvas:smoke-cleared：960×600 非空白畫布
- [x] pixels:smoke-cleared：0 px，ratio=0
- [x] charge-1：按住 J 30/60 秒，提示階級 1
- [x] charge-glow-1：刀刃蓄力亮光存在
- [x] canvas:charge-1：960×600 非空白畫布
- [x] pixels:charge-1：0 px，ratio=0
- [x] FX05-tier-1：亂舞 tier=1
- [x] canvas:flurry-1-hit-1：960×600 非空白畫布
- [x] pixels:flurry-1-hit-1：0 px，ratio=0
- [x] canvas:flurry-1-hit-3：960×600 非空白畫布
- [x] pixels:flurry-1-hit-3：0 px，ratio=0
- [x] canvas:flurry-1-hit-6：960×600 非空白畫布
- [x] pixels:flurry-1-hit-6：0 px，ratio=0
- [x] canvas:flurry-1-recover：960×600 非空白畫布
- [x] pixels:flurry-1-recover：0 px，ratio=0
- [x] flurry-1-clear：收招後蓄力光與斬痕清除
- [x] flurry-1-damage：靶損血 42.96，六次判定已記錄
- [x] charge-2：按住 J 60/60 秒，提示階級 2
- [x] charge-glow-2：刀刃蓄力亮光存在
- [x] canvas:charge-2：960×600 非空白畫布
- [x] pixels:charge-2：0 px，ratio=0
- [x] FX05-tier-2：亂舞 tier=2
- [x] canvas:flurry-2-hit-1：960×600 非空白畫布
- [x] pixels:flurry-2-hit-1：0 px，ratio=0
- [x] canvas:flurry-2-hit-3：960×600 非空白畫布
- [x] pixels:flurry-2-hit-3：0 px，ratio=0
- [x] canvas:flurry-2-hit-6：960×600 非空白畫布
- [x] pixels:flurry-2-hit-6：0 px，ratio=0
- [x] canvas:flurry-2-recover：960×600 非空白畫布
- [x] pixels:flurry-2-recover：0 px，ratio=0
- [x] flurry-2-clear：收招後蓄力光與斬痕清除
- [x] flurry-2-damage：靶損血 39.62，六次判定已記錄
- [x] roll-start：K + A 啟動翻滾
- [x] canvas:roll-start：960×600 非空白畫布
- [x] pixels:roll-start：0 px，ratio=0
- [x] canvas:roll-mid：960×600 非空白畫布
- [x] pixels:roll-mid：0 px，ratio=0
- [x] canvas:roll-recover：960×600 非空白畫布
- [x] pixels:roll-recover：0 px，ratio=0
- [x] roll-distance：翻滾位移 4.083
- [x] fixed-step：每一步固定 1/60 秒
- [x] capture-set：關鍵幀清單與順序一致
- [x] input-replay：相同逐格鍵盤輸入
- [x] state-replay：每一格玩家、敵人、判定及特效狀態一致
- [x] runtime-errors：頁面、console、請求與 HTTP 錯誤合計 0

| 關鍵幀 | frame | 差異像素（門檻 0） | 證據 |
|---|---:|---:|---|
| idle | 30 | 0 | [目前](idle.png) / [差異](idle-diff.png) |
| walk | 41 | 0 | [目前](walk.png) / [差異](walk-diff.png) |
| near-target | 54 | 0 | [目前](near-target.png) / [差異](near-target-diff.png) |
| basic-1-windup | 55 | 0 | [目前](basic-1-windup.png) / [差異](basic-1-windup-diff.png) |
| basic-1-hit | 59 | 0 | [目前](basic-1-hit.png) / [差異](basic-1-hit-diff.png) |
| basic-2-windup | 82 | 0 | [目前](basic-2-windup.png) / [差異](basic-2-windup-diff.png) |
| basic-2-hit | 86 | 0 | [目前](basic-2-hit.png) / [差異](basic-2-hit-diff.png) |
| basic-3-windup | 109 | 0 | [目前](basic-3-windup.png) / [差異](basic-3-windup-diff.png) |
| basic-3-hit | 113 | 0 | [目前](basic-3-hit.png) / [差異](basic-3-hit-diff.png) |
| basic-4-windup | 136 | 0 | [目前](basic-4-windup.png) / [差異](basic-4-windup-diff.png) |
| basic-4-hit | 144 | 0 | [目前](basic-4-hit.png) / [差異](basic-4-hit-diff.png) |
| smoke-start | 202 | 0 | [目前](smoke-start.png) / [差異](smoke-start-diff.png) |
| smoke-bloom | 220 | 0 | [目前](smoke-bloom.png) / [差異](smoke-bloom-diff.png) |
| smoke-sustain | 280 | 0 | [目前](smoke-sustain.png) / [差異](smoke-sustain-diff.png) |
| smoke-cleared | 532 | 0 | [目前](smoke-cleared.png) / [差異](smoke-cleared-diff.png) |
| charge-1 | 570 | 0 | [目前](charge-1.png) / [差異](charge-1-diff.png) |
| flurry-1-hit-1 | 574 | 0 | [目前](flurry-1-hit-1.png) / [差異](flurry-1-hit-1-diff.png) |
| flurry-1-hit-3 | 589 | 0 | [目前](flurry-1-hit-3.png) / [差異](flurry-1-hit-3-diff.png) |
| flurry-1-hit-6 | 610 | 0 | [目前](flurry-1-hit-6.png) / [差異](flurry-1-hit-6-diff.png) |
| flurry-1-recover | 658 | 0 | [目前](flurry-1-recover.png) / [差異](flurry-1-recover-diff.png) |
| charge-2 | 747 | 0 | [目前](charge-2.png) / [差異](charge-2-diff.png) |
| flurry-2-hit-1 | 751 | 0 | [目前](flurry-2-hit-1.png) / [差異](flurry-2-hit-1-diff.png) |
| flurry-2-hit-3 | 758 | 0 | [目前](flurry-2-hit-3.png) / [差異](flurry-2-hit-3-diff.png) |
| flurry-2-hit-6 | 779 | 0 | [目前](flurry-2-hit-6.png) / [差異](flurry-2-hit-6-diff.png) |
| flurry-2-recover | 827 | 0 | [目前](flurry-2-recover.png) / [差異](flurry-2-recover-diff.png) |
| roll-start | 828 | 0 | [目前](roll-start.png) / [差異](roll-start-diff.png) |
| roll-mid | 834 | 0 | [目前](roll-mid.png) / [差異](roll-mid-diff.png) |
| roll-recover | 858 | 0 | [目前](roll-recover.png) / [差異](roll-recover-diff.png) |

限制：

- SwiftShader 畫面回歸，不代表真實 GPU 效能。
- 固定練習靶，敵人 AI 暫停；不是自動戰術或勝率評估。
- 只比較遊戲畫布；DOM、手機觸控及視覺美感由其他驗收覆蓋。


[完整 JSON](report.json) · [逐格軌跡](trace.json) · [輸入紀錄](inputs.json)
