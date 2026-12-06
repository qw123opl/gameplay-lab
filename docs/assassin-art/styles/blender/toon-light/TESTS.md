# 驗證完整結果

原版像素比較不更新基準；新模式另跑功能驗證。

`npm test`：2/2 passed。

## npm run verify · normal

passed：81/81；28 張全部 0 px。

- [x] environment：瀏覽器、GPU 後端、平台、尺寸必須和基準一致
- [x] configuration：種子、模型及畫質必須和基準一致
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

| 關鍵幀 | frame | changed px |
|---|---:|---:|
| idle | 30 | 0 |
| walk | 41 | 0 |
| near-target | 54 | 0 |
| basic-1-windup | 55 | 0 |
| basic-1-hit | 59 | 0 |
| basic-2-windup | 82 | 0 |
| basic-2-hit | 86 | 0 |
| basic-3-windup | 109 | 0 |
| basic-3-hit | 113 | 0 |
| basic-4-windup | 136 | 0 |
| basic-4-hit | 144 | 0 |
| smoke-start | 202 | 0 |
| smoke-bloom | 220 | 0 |
| smoke-sustain | 280 | 0 |
| smoke-cleared | 532 | 0 |
| charge-1 | 570 | 0 |
| flurry-1-hit-1 | 574 | 0 |
| flurry-1-hit-3 | 589 | 0 |
| flurry-1-hit-6 | 610 | 0 |
| flurry-1-recover | 658 | 0 |
| charge-2 | 747 | 0 |
| flurry-2-hit-1 | 751 | 0 |
| flurry-2-hit-3 | 758 | 0 |
| flurry-2-hit-6 | 779 | 0 |
| flurry-2-recover | 827 | 0 |
| roll-start | 828 | 0 |
| roll-mid | 834 | 0 |
| roll-recover | 858 | 0 |

## npm run verify · low

passed：81/81；28 張全部 0 px。

- [x] environment：瀏覽器、GPU 後端、平台、尺寸必須和基準一致
- [x] configuration：種子、模型及畫質必須和基準一致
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

| 關鍵幀 | frame | changed px |
|---|---:|---:|
| idle | 30 | 0 |
| walk | 41 | 0 |
| near-target | 54 | 0 |
| basic-1-windup | 55 | 0 |
| basic-1-hit | 59 | 0 |
| basic-2-windup | 82 | 0 |
| basic-2-hit | 86 | 0 |
| basic-3-windup | 109 | 0 |
| basic-3-hit | 113 | 0 |
| basic-4-windup | 136 | 0 |
| basic-4-hit | 144 | 0 |
| smoke-start | 202 | 0 |
| smoke-bloom | 220 | 0 |
| smoke-sustain | 280 | 0 |
| smoke-cleared | 532 | 0 |
| charge-1 | 570 | 0 |
| flurry-1-hit-1 | 574 | 0 |
| flurry-1-hit-3 | 589 | 0 |
| flurry-1-hit-6 | 610 | 0 |
| flurry-1-recover | 658 | 0 |
| charge-2 | 747 | 0 |
| flurry-2-hit-1 | 751 | 0 |
| flurry-2-hit-3 | 758 | 0 |
| flurry-2-hit-6 | 779 | 0 |
| flurry-2-recover | 827 | 0 |
| roll-start | 828 | 0 |
| roll-mid | 834 | 0 |
| roll-recover | 858 | 0 |

## 新模式功能 · v3-standard

passed；未使用像素基準。

- [x] fixture：固定練習靶，3200 HP，敵人 AI 暫停；玩家招式及冷卻照原邏輯
- [x] canvas:idle：960×600 非空白畫布
- [x] paused-clock：真實等待不會推進模擬
- [x] canvas:walk：960×600 非空白畫布
- [x] walk：WASD 移動 2.342 世界單位
- [x] canvas:near-target：960×600 非空白畫布
- [x] canvas:basic-1-windup：960×600 非空白畫布
- [x] canvas:basic-1-hit：960×600 非空白畫布
- [x] canvas:basic-2-windup：960×600 非空白畫布
- [x] canvas:basic-2-hit：960×600 非空白畫布
- [x] canvas:basic-3-windup：960×600 非空白畫布
- [x] canvas:basic-3-hit：960×600 非空白畫布
- [x] canvas:basic-4-windup：960×600 非空白畫布
- [x] canvas:basic-4-hit：960×600 非空白畫布
- [x] FX03-combo：light → light2 → light → finisher；靶損血 72.06
- [x] FX03-visible：普攻刃光確實顯示
- [x] FX04-smoke：Q 觸發煙幕、正常冷卻及致盲
- [x] canvas:smoke-start：960×600 非空白畫布
- [x] canvas:smoke-bloom：960×600 非空白畫布
- [x] canvas:smoke-sustain：960×600 非空白畫布
- [x] canvas:smoke-cleared：960×600 非空白畫布
- [x] charge-1：按住 J 30/60 秒，提示階級 1
- [x] charge-glow-1：刀刃蓄力亮光存在
- [x] canvas:charge-1：960×600 非空白畫布
- [x] FX05-tier-1：亂舞 tier=1
- [x] canvas:flurry-1-hit-1：960×600 非空白畫布
- [x] canvas:flurry-1-hit-3：960×600 非空白畫布
- [x] canvas:flurry-1-hit-6：960×600 非空白畫布
- [x] canvas:flurry-1-recover：960×600 非空白畫布
- [x] flurry-1-clear：收招後蓄力光與斬痕清除
- [x] flurry-1-damage：靶損血 42.96，六次判定已記錄
- [x] charge-2：按住 J 60/60 秒，提示階級 2
- [x] charge-glow-2：刀刃蓄力亮光存在
- [x] canvas:charge-2：960×600 非空白畫布
- [x] FX05-tier-2：亂舞 tier=2
- [x] canvas:flurry-2-hit-1：960×600 非空白畫布
- [x] canvas:flurry-2-hit-3：960×600 非空白畫布
- [x] canvas:flurry-2-hit-6：960×600 非空白畫布
- [x] canvas:flurry-2-recover：960×600 非空白畫布
- [x] flurry-2-clear：收招後蓄力光與斬痕清除
- [x] flurry-2-damage：靶損血 39.62，六次判定已記錄
- [x] roll-start：K + A 啟動翻滾
- [x] canvas:roll-start：960×600 非空白畫布
- [x] canvas:roll-mid：960×600 非空白畫布
- [x] canvas:roll-recover：960×600 非空白畫布
- [x] roll-distance：翻滾位移 4.083
- [x] fixed-step：每一步固定 1/60 秒
- [x] correct-model：v3 骨架與 13 動作
- [x] runtime-errors：[]

狀態 SHA-256：`85c0321fbebc503d2bc9d830285cc13c1657dfc725893e99af229765033d0a74`。

## 新模式功能 · v3-toon

passed；未使用像素基準。

- [x] fixture：固定練習靶，3200 HP，敵人 AI 暫停；玩家招式及冷卻照原邏輯
- [x] canvas:idle：960×600 非空白畫布
- [x] paused-clock：真實等待不會推進模擬
- [x] canvas:walk：960×600 非空白畫布
- [x] walk：WASD 移動 2.342 世界單位
- [x] canvas:near-target：960×600 非空白畫布
- [x] canvas:basic-1-windup：960×600 非空白畫布
- [x] canvas:basic-1-hit：960×600 非空白畫布
- [x] canvas:basic-2-windup：960×600 非空白畫布
- [x] canvas:basic-2-hit：960×600 非空白畫布
- [x] canvas:basic-3-windup：960×600 非空白畫布
- [x] canvas:basic-3-hit：960×600 非空白畫布
- [x] canvas:basic-4-windup：960×600 非空白畫布
- [x] canvas:basic-4-hit：960×600 非空白畫布
- [x] FX03-combo：light → light2 → light → finisher；靶損血 72.06
- [x] FX03-visible：普攻刃光確實顯示
- [x] FX04-smoke：Q 觸發煙幕、正常冷卻及致盲
- [x] canvas:smoke-start：960×600 非空白畫布
- [x] canvas:smoke-bloom：960×600 非空白畫布
- [x] canvas:smoke-sustain：960×600 非空白畫布
- [x] canvas:smoke-cleared：960×600 非空白畫布
- [x] charge-1：按住 J 30/60 秒，提示階級 1
- [x] charge-glow-1：刀刃蓄力亮光存在
- [x] canvas:charge-1：960×600 非空白畫布
- [x] FX05-tier-1：亂舞 tier=1
- [x] canvas:flurry-1-hit-1：960×600 非空白畫布
- [x] canvas:flurry-1-hit-3：960×600 非空白畫布
- [x] canvas:flurry-1-hit-6：960×600 非空白畫布
- [x] canvas:flurry-1-recover：960×600 非空白畫布
- [x] flurry-1-clear：收招後蓄力光與斬痕清除
- [x] flurry-1-damage：靶損血 42.96，六次判定已記錄
- [x] charge-2：按住 J 60/60 秒，提示階級 2
- [x] charge-glow-2：刀刃蓄力亮光存在
- [x] canvas:charge-2：960×600 非空白畫布
- [x] FX05-tier-2：亂舞 tier=2
- [x] canvas:flurry-2-hit-1：960×600 非空白畫布
- [x] canvas:flurry-2-hit-3：960×600 非空白畫布
- [x] canvas:flurry-2-hit-6：960×600 非空白畫布
- [x] canvas:flurry-2-recover：960×600 非空白畫布
- [x] flurry-2-clear：收招後蓄力光與斬痕清除
- [x] flurry-2-damage：靶損血 39.62，六次判定已記錄
- [x] roll-start：K + A 啟動翻滾
- [x] canvas:roll-start：960×600 非空白畫布
- [x] canvas:roll-mid：960×600 非空白畫布
- [x] canvas:roll-recover：960×600 非空白畫布
- [x] roll-distance：翻滾位移 4.083
- [x] fixed-step：每一步固定 1/60 秒
- [x] correct-model：v3 骨架與 13 動作
- [x] runtime-errors：[]
- [x] matte：粗糙度 1、金屬度 0；shader 清除鏡面項

狀態 SHA-256：`85c0321fbebc503d2bc9d830285cc13c1657dfc725893e99af229765033d0a74`。

## 新模式功能 · inkhat-toon

passed；未使用像素基準。

- [x] fixture：固定練習靶，3200 HP，敵人 AI 暫停；玩家招式及冷卻照原邏輯
- [x] canvas:idle：960×600 非空白畫布
- [x] paused-clock：真實等待不會推進模擬
- [x] canvas:walk：960×600 非空白畫布
- [x] walk：WASD 移動 2.342 世界單位
- [x] canvas:near-target：960×600 非空白畫布
- [x] canvas:basic-1-windup：960×600 非空白畫布
- [x] canvas:basic-1-hit：960×600 非空白畫布
- [x] canvas:basic-2-windup：960×600 非空白畫布
- [x] canvas:basic-2-hit：960×600 非空白畫布
- [x] canvas:basic-3-windup：960×600 非空白畫布
- [x] canvas:basic-3-hit：960×600 非空白畫布
- [x] canvas:basic-4-windup：960×600 非空白畫布
- [x] canvas:basic-4-hit：960×600 非空白畫布
- [x] FX03-combo：light → light2 → light → finisher；靶損血 72.06
- [x] FX03-visible：普攻刃光確實顯示
- [x] FX04-smoke：Q 觸發煙幕、正常冷卻及致盲
- [x] canvas:smoke-start：960×600 非空白畫布
- [x] canvas:smoke-bloom：960×600 非空白畫布
- [x] canvas:smoke-sustain：960×600 非空白畫布
- [x] canvas:smoke-cleared：960×600 非空白畫布
- [x] charge-1：按住 J 30/60 秒，提示階級 1
- [x] charge-glow-1：刀刃蓄力亮光存在
- [x] canvas:charge-1：960×600 非空白畫布
- [x] FX05-tier-1：亂舞 tier=1
- [x] canvas:flurry-1-hit-1：960×600 非空白畫布
- [x] canvas:flurry-1-hit-3：960×600 非空白畫布
- [x] canvas:flurry-1-hit-6：960×600 非空白畫布
- [x] canvas:flurry-1-recover：960×600 非空白畫布
- [x] flurry-1-clear：收招後蓄力光與斬痕清除
- [x] flurry-1-damage：靶損血 42.96，六次判定已記錄
- [x] charge-2：按住 J 60/60 秒，提示階級 2
- [x] charge-glow-2：刀刃蓄力亮光存在
- [x] canvas:charge-2：960×600 非空白畫布
- [x] FX05-tier-2：亂舞 tier=2
- [x] canvas:flurry-2-hit-1：960×600 非空白畫布
- [x] canvas:flurry-2-hit-3：960×600 非空白畫布
- [x] canvas:flurry-2-hit-6：960×600 非空白畫布
- [x] canvas:flurry-2-recover：960×600 非空白畫布
- [x] flurry-2-clear：收招後蓄力光與斬痕清除
- [x] flurry-2-damage：靶損血 39.62，六次判定已記錄
- [x] roll-start：K + A 啟動翻滾
- [x] canvas:roll-start：960×600 非空白畫布
- [x] canvas:roll-mid：960×600 非空白畫布
- [x] canvas:roll-recover：960×600 非空白畫布
- [x] roll-distance：翻滾位移 4.083
- [x] fixed-step：每一步固定 1/60 秒
- [x] correct-model：v3 骨架與 13 動作
- [x] runtime-errors：[]
- [x] matte：粗糙度 1、金屬度 0；shader 清除鏡面項

狀態 SHA-256：`85c0321fbebc503d2bc9d830285cc13c1657dfc725893e99af229765033d0a74`。

## 新模式功能 · inkhat-toon-low

passed；未使用像素基準。

- [x] fixture：固定練習靶，3200 HP，敵人 AI 暫停；玩家招式及冷卻照原邏輯
- [x] canvas:idle：960×600 非空白畫布
- [x] paused-clock：真實等待不會推進模擬
- [x] canvas:walk：960×600 非空白畫布
- [x] walk：WASD 移動 2.342 世界單位
- [x] canvas:near-target：960×600 非空白畫布
- [x] canvas:basic-1-windup：960×600 非空白畫布
- [x] canvas:basic-1-hit：960×600 非空白畫布
- [x] canvas:basic-2-windup：960×600 非空白畫布
- [x] canvas:basic-2-hit：960×600 非空白畫布
- [x] canvas:basic-3-windup：960×600 非空白畫布
- [x] canvas:basic-3-hit：960×600 非空白畫布
- [x] canvas:basic-4-windup：960×600 非空白畫布
- [x] canvas:basic-4-hit：960×600 非空白畫布
- [x] FX03-combo：light → light2 → light → finisher；靶損血 72.06
- [x] FX03-visible：普攻刃光確實顯示
- [x] FX04-smoke：Q 觸發煙幕、正常冷卻及致盲
- [x] canvas:smoke-start：960×600 非空白畫布
- [x] canvas:smoke-bloom：960×600 非空白畫布
- [x] canvas:smoke-sustain：960×600 非空白畫布
- [x] canvas:smoke-cleared：960×600 非空白畫布
- [x] charge-1：按住 J 30/60 秒，提示階級 1
- [x] charge-glow-1：刀刃蓄力亮光存在
- [x] canvas:charge-1：960×600 非空白畫布
- [x] FX05-tier-1：亂舞 tier=1
- [x] canvas:flurry-1-hit-1：960×600 非空白畫布
- [x] canvas:flurry-1-hit-3：960×600 非空白畫布
- [x] canvas:flurry-1-hit-6：960×600 非空白畫布
- [x] canvas:flurry-1-recover：960×600 非空白畫布
- [x] flurry-1-clear：收招後蓄力光與斬痕清除
- [x] flurry-1-damage：靶損血 42.96，六次判定已記錄
- [x] charge-2：按住 J 60/60 秒，提示階級 2
- [x] charge-glow-2：刀刃蓄力亮光存在
- [x] canvas:charge-2：960×600 非空白畫布
- [x] FX05-tier-2：亂舞 tier=2
- [x] canvas:flurry-2-hit-1：960×600 非空白畫布
- [x] canvas:flurry-2-hit-3：960×600 非空白畫布
- [x] canvas:flurry-2-hit-6：960×600 非空白畫布
- [x] canvas:flurry-2-recover：960×600 非空白畫布
- [x] flurry-2-clear：收招後蓄力光與斬痕清除
- [x] flurry-2-damage：靶損血 39.62，六次判定已記錄
- [x] roll-start：K + A 啟動翻滾
- [x] canvas:roll-start：960×600 非空白畫布
- [x] canvas:roll-mid：960×600 非空白畫布
- [x] canvas:roll-recover：960×600 非空白畫布
- [x] roll-distance：翻滾位移 4.083
- [x] fixed-step：每一步固定 1/60 秒
- [x] correct-model：v3 骨架與 13 動作
- [x] runtime-errors：[]
- [x] matte：粗糙度 1、金屬度 0；shader 清除鏡面項

狀態 SHA-256：`85c0321fbebc503d2bc9d830285cc13c1657dfc725893e99af229765033d0a74`。

## 官方 artcheck · newNormal

失敗 0；待審 0。


controls / controls

- [x] walkD == true；實測 true
- [x] walkS == true；實測 true
- [x] attackJ == true；實測 true
- [x] attackSpace == true；實測 true
- [x] charge == true；實測 true
- [x] dodgeShift == true；實測 true
- [x] dodgeK == true；實測 true
- [x] skill1 == true；實測 true
- [x] skill2 == true；實測 true
- [x] ult == true；實測 true
- [x] mouseL == true；實測 true
- [x] mouseR == true；實測 true
- [x] touchAtk == true；實測 true
- [x] touchDodge == true；實測 true
- [x] touchSk0 == true；實測 true
- [x] touchSk1 == true；實測 true
- [x] touchPad == true；實測 true

smoke / bot

- [x] errors == 0；實測 0
- [x] geoGrowth <= 2；實測 1
- [x] texGrowth <= 0；實測 0
- [x] calls <= 580；實測 93
- [x] tris <= 40000；實測 32381

show / show-arena

- [x] hero >= 1.6；實測 9.689
- [x] heroRage >= 1.45；實測 7.903
- [x] heroCover between [0.3,1.2]；實測 0.637
- [x] tele >= 1.8；實測 5.692
- [x] teleRage >= 1.6；實測 4.602

show / show-hero

- [x] minContrast >= 1.6；實測 9.024
- [x] minH between [65,125]；實測 96
- [x] maxH between [65,125]；實測 116

show / show-light

- [x] peakInActive == 1；實測 1
- [x] peakCover >= 0.5；實測 0.578

show / show-light-hit

只量測，無門檻；完整數值見 verification.json。

show / show-finisher

只量測，無門檻；完整數值見 verification.json。

show / show-shadow

只量測，無門檻；完整數值見 verification.json。

show / show-smoke

只量測，無門檻；完整數值見 verification.json。

show / show-ult

只量測，無門檻；完整數值見 verification.json。

show / show-perf

只量測，無門檻；完整數值見 verification.json。

anim / anim-asset

- [x] missing == "無"；實測 "無"
- [x] bones between [12,60]；實測 60
- [x] tris between [3000,20000]；實測 18237
- [x] mb between [0.05,4]；實測 3.91
- [x] meshes between [1,5]；實測 4
- [x] bodyTris >= 4000；實測 17201
- [x] bodySkinned == true；實測 true

anim / anim-light

- [x] ok == 1；實測 1
- [x] peakSpeed >= 0.08；實測 1.425

anim / anim-light2

- [x] ok == 1；實測 1
- [x] peakSpeed >= 0.08；實測 1.163

anim / anim-finisher

- [x] ok == 1；實測 1
- [x] peakSpeed >= 0.08；實測 1.759

anim / anim-dashstab

- [x] ok == 1；實測 1
- [x] peakSpeed >= 0.08；實測 1.874

anim / anim-backstab

- [x] ok == 1；實測 1
- [x] peakSpeed >= 0.08；實測 2.25

## 官方 artcheck · newLow

失敗 0；待審 0。


show / show-arena

- [x] hero >= 1.6；實測 9.688
- [x] heroRage >= 1.45；實測 7.903
- [x] heroCover between [0.3,1.2]；實測 0.637
- [x] tele >= 1.8；實測 5.686
- [x] teleRage >= 1.6；實測 4.603

show / show-hero

- [x] minContrast >= 1.6；實測 9.024
- [x] minH between [65,125]；實測 96
- [x] maxH between [65,125]；實測 116

show / show-light

- [x] peakInActive == 1；實測 1
- [x] peakCover >= 0.5；實測 0.563

show / show-light-hit

只量測，無門檻；完整數值見 verification.json。

show / show-finisher

只量測，無門檻；完整數值見 verification.json。

show / show-shadow

只量測，無門檻；完整數值見 verification.json。

show / show-smoke

只量測，無門檻；完整數值見 verification.json。

show / show-ult

只量測，無門檻；完整數值見 verification.json。

show / show-perf

只量測，無門檻；完整數值見 verification.json。

## 官方 artcheck · originalNormal

失敗 2；待審 0。


trace / trace

- [ ] 第一個不一致的格 == -1；實測 264
- [x] 擊倒數 == 12；實測 12
- [ ] 完美閃避次數 == 3；實測 2

controls / controls

- [x] walkD == true；實測 true
- [x] walkS == true；實測 true
- [x] attackJ == true；實測 true
- [x] attackSpace == true；實測 true
- [x] charge == true；實測 true
- [x] dodgeShift == true；實測 true
- [x] dodgeK == true；實測 true
- [x] skill1 == true；實測 true
- [x] skill2 == true；實測 true
- [x] ult == true；實測 true
- [x] mouseL == true；實測 true
- [x] mouseR == true；實測 true
- [x] touchAtk == true；實測 true
- [x] touchDodge == true；實測 true
- [x] touchSk0 == true；實測 true
- [x] touchSk1 == true；實測 true
- [x] touchPad == true；實測 true

smoke / bot

- [x] errors == 0；實測 0
- [x] geoGrowth <= 2；實測 1
- [x] texGrowth <= 0；實測 0
- [x] calls <= 580；實測 92
- [x] tris <= 40000；實測 32379

show / show-arena

- [x] hero >= 1.6；實測 6.407
- [x] heroRage >= 1.45；實測 5.426
- [x] heroCover between [0.3,1.2]；實測 0.637
- [x] tele >= 1.8；實測 5.691
- [x] teleRage >= 1.6；實測 4.604

show / show-hero

- [x] minContrast >= 1.6；實測 6.057
- [x] minH between [65,125]；實測 96
- [x] maxH between [65,125]；實測 116

show / show-light

- [x] peakInActive == 1；實測 1
- [x] peakCover >= 0.5；實測 0.564

show / show-light-hit

只量測，無門檻；完整數值見 verification.json。

show / show-finisher

只量測，無門檻；完整數值見 verification.json。

show / show-shadow

只量測，無門檻；完整數值見 verification.json。

show / show-smoke

只量測，無門檻；完整數值見 verification.json。

show / show-ult

只量測，無門檻；完整數值見 verification.json。

show / show-perf

只量測，無門檻；完整數值見 verification.json。

anim / anim-asset

- [x] missing == "無"；實測 "無"
- [x] bones between [12,60]；實測 57
- [x] tris between [3000,20000]；實測 18237
- [x] mb between [0.05,4]；實測 3.42
- [x] meshes between [1,5]；實測 4
- [x] bodyTris >= 4000；實測 17201
- [x] bodySkinned == true；實測 true

anim / anim-light

- [x] ok == 1；實測 1
- [x] peakSpeed >= 0.08；實測 1.691

anim / anim-light2

- [x] ok == 1；實測 1
- [x] peakSpeed >= 0.08；實測 1.171

anim / anim-finisher

- [x] ok == 1；實測 1
- [x] peakSpeed >= 0.08；實測 1.829

anim / anim-dashstab

- [x] ok == 1；實測 1
- [x] peakSpeed >= 0.08；實測 1.874

anim / anim-backstab

- [x] ok == 1；實測 1
- [x] peakSpeed >= 0.08；實測 2.25

## 官方 artcheck · originalLow

失敗 0；待審 0。


show / show-arena

- [x] hero >= 1.6；實測 6.407
- [x] heroRage >= 1.45；實測 5.426
- [x] heroCover between [0.3,1.2]；實測 0.637
- [x] tele >= 1.8；實測 5.686
- [x] teleRage >= 1.6；實測 4.603

show / show-hero

- [x] minContrast >= 1.6；實測 6.057
- [x] minH between [65,125]；實測 96
- [x] maxH between [65,125]；實測 116

show / show-light

- [x] peakInActive == 1；實測 1
- [x] peakCover >= 0.5；實測 0.551

show / show-light-hit

只量測，無門檻；完整數值見 verification.json。

show / show-finisher

只量測，無門檻；完整數值見 verification.json。

show / show-shadow

只量測，無門檻；完整數值見 verification.json。

show / show-smoke

只量測，無門檻；完整數值見 verification.json。

show / show-ult

只量測，無門檻；完整數值見 verification.json。

show / show-perf

只量測，無門檻；完整數值見 verification.json。

## 官方 artcheck · mainTrace

失敗 2；待審 0。


trace / trace

- [ ] 第一個不一致的格 == -1；實測 264
- [x] 擊倒數 == 12；實測 12
- [ ] 完美閃避次數 == 3；實測 2

## 限制

- 新模式無已審核像素基準；功能驗證不是像素回歸通過。
- 原版及 main 的官方 trace 同樣有兩項既有失敗。
- 功能與影片使用 Apple M4；官方像素基準使用 SwiftShader。
- 手機圖為尺寸模擬；實機手機、Safari 與即時 FPS 未驗。
- 功能／影片捕捉後只補了工具列換行 CSS 與比較欄位中文標籤；最終像素回歸與 UI 組合檢查使用交付程式。
