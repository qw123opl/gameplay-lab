# 深墨斗笠預設：驗證完整結果

原版維持 #39 基準；新預設另跑功能驗證，沒有新增像素基準。

## npm test

```text

> assassin-visual-verify@1.0.0 test
> node --test compare.test.cjs

TAP version 13
# Subtest: identical RGBA passes, even one changed channel fails
ok 1 - identical RGBA passes, even one changed channel fails
  ---
  duration_ms: 1.151334
  type: 'test'
  ...
# Subtest: dimension changes and blank captures cannot pass
ok 2 - dimension changes and blank captures cannot pass
  ---
  duration_ms: 0.396666
  type: 'test'
  ...
1..2
# tests 2
# suites 0
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 46.561041
```

## verify-normal

passed；81/81。

頁面：`game/styles/blender/index.html?hero=nin&verify=1&seed=12345&model=original&shading=standard&low=0`。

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

| 關鍵幀 | frame | 差異 px |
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

## verify-low

passed；81/81。

頁面：`game/styles/blender/index.html?hero=nin&verify=1&seed=12345&model=original&shading=standard&low=1`。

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

| 關鍵幀 | frame | 差異 px |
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

## browser

functional-passed；62/62。

- [x] no-query-default：無參數頁載入深墨斗笠，頁首選中 inkhat，standard 打光未啟用額外 shader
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
- [x] variant:original/standard：既有模型／打光參數正常載入
- [x] variant:original/toon：既有模型／打光參數正常載入
- [x] variant:v2/standard：既有模型／打光參數正常載入
- [x] variant:v2/toon：既有模型／打光參數正常載入
- [x] variant:v3/standard：既有模型／打光參數正常載入
- [x] variant:v3/toon：既有模型／打光參數正常載入
- [x] variant:baked/standard：既有模型／打光參數正常載入
- [x] variant:baked/toon：既有模型／打光參數正常載入
- [x] variant:inkhat/standard：既有模型／打光參數正常載入
- [x] variant:inkhat/toon：既有模型／打光參數正常載入
- [x] toon-only-default：只指定 toon 仍載入預設 inkhat
- [x] link-preserves-toon：切回原版模型仍保留 toon 參數
- [x] compare:：三欄預設與指定組合正常載入
- [x] compare:?left=original&middle=v3&right=inkhat&rightShading=toon：三欄預設與指定組合正常載入

## functional/inkhat

functional-passed；52/52。

- [x] model：正確模型、骨頭、13 動作、彈簧狀態、材質與固定時鐘
- [x] standard-lighting：未指定 shading 時維持原版打光
- [x] default-model：未指定 model，確實走預設深墨斗笠路徑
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
- [x] spring-motion：配件彈簧有實際偏移且不超過角度上限
- [x] runtime-errors：沒有頁面或請求錯誤

## functional/v2

functional-passed；51/51。

- [x] model：正確模型、骨頭、13 動作、彈簧狀態、材質與固定時鐘
- [x] standard-lighting：未指定 shading 時維持原版打光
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
- [x] spring-motion：配件彈簧有實際偏移且不超過角度上限
- [x] runtime-errors：沒有頁面或請求錯誤

## functional/v3

functional-passed；51/51。

- [x] model：正確模型、骨頭、13 動作、彈簧狀態、材質與固定時鐘
- [x] standard-lighting：未指定 shading 時維持原版打光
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
- [x] spring-motion：配件彈簧有實際偏移且不超過角度上限
- [x] runtime-errors：沒有頁面或請求錯誤

## functional/baked

functional-passed；50/50。

- [x] model：正確模型、骨頭、13 動作、彈簧狀態、材質與固定時鐘
- [x] standard-lighting：未指定 shading 時維持原版打光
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
- [x] runtime-errors：沒有頁面或請求錯誤

## 離線單檔

```json
{
  "default": {
    "model": "inkhat",
    "shading": "standard",
    "query": ""
  },
  "toonDefault": true,
  "rows": [
    {
      "variant": "inkhat",
      "x": 1.3274664286857996,
      "smoke": true,
      "materials": [
        "MeshStandardMaterial",
        "MeshStandardMaterial",
        "MeshStandardMaterial",
        "MeshStandardMaterial"
      ],
      "offline": true
    },
    {
      "variant": "original",
      "x": 1.3274664286857996,
      "smoke": true,
      "materials": [
        "MeshStandardMaterial",
        "MeshStandardMaterial",
        "MeshStandardMaterial",
        "MeshStandardMaterial"
      ],
      "offline": true
    },
    {
      "variant": "v2",
      "x": 1.3274664286857996,
      "smoke": true,
      "materials": [
        "MeshStandardMaterial",
        "MeshStandardMaterial",
        "MeshStandardMaterial",
        "MeshStandardMaterial"
      ],
      "offline": true
    },
    {
      "variant": "v3",
      "x": 1.3274664286857996,
      "smoke": true,
      "materials": [
        "MeshStandardMaterial",
        "MeshStandardMaterial",
        "MeshStandardMaterial",
        "MeshStandardMaterial"
      ],
      "offline": true
    },
    {
      "variant": "baked",
      "x": 1.3274664286857996,
      "smoke": true,
      "materials": [
        "MeshBasicMaterial",
        "MeshBasicMaterial",
        "MeshBasicMaterial",
        "MeshBasicMaterial"
      ],
      "offline": true
    }
  ],
  "retiredModelRejected": true,
  "mobile": {
    "viewport": [
      390,
      844
    ],
    "touchAttack": true
  },
  "errors": []
}
```

## artcheck-normal.log

```text

== trace：遊戲性軌跡：同樣的輸入，玩家與敵人每一格的狀態要和主遊戲完全一樣 ==
· trace　固定輸入 2400 格（40 秒），涵蓋移動、連段、蓄力、翻滾、完美閃避、兩個技能、奧義、殺機
    [不通過] 第一個不一致的格 == -1　實測 264　主遊戲：2.7232,7.5245,64,39.152,-,0,-0.0167,7.55,0,1.7889,0,0.882,-0.1842,95.8,idle,0,0.71,2.0922,100,idle,0,2.2069,2.0356,10.52,idle,0,2.536,7.8882,95.8,recover,0,-0.8476,1.6282,160,idle,0　這頁：2.7232,7.5245,64,39.152,-,0,0,7.55,0,1.7889,0,0.882,-0.1842,95.8,idle,0,0.71,2.0922,100,idle,0,2.2069,2.0356,10.52,idle,0,2.536,7.8882,95.8,recover,0,-0.8476,1.6282,160,idle,0
    [通過] 擊倒數 == 12　實測 12
    [不通過] 完美閃避次數 == 3　實測 2

== controls：操作：鍵盤、滑鼠、觸控按鍵都要能用 ==
· controls　用真的輸入事件逐一按
    [通過] walkD == true　實測 true
    [通過] walkS == true　實測 true
    [通過] attackJ == true　實測 true
    [通過] attackSpace == true　實測 true
    [通過] charge == true　實測 true
    [通過] dodgeShift == true　實測 true
    [通過] dodgeK == true　實測 true
    [通過] skill1 == true　實測 true
    [通過] skill2 == true　實測 true
    [通過] ult == true　實測 true
    [通過] mouseL == true　實測 true
    [通過] mouseR == true　實測 true
    [通過] touchAtk == true　實測 true
    [通過] touchDodge == true　實測 true
    [通過] touchSk0 == true　實測 true
    [通過] touchSk1 == true　實測 true
    [通過] touchPad == true　實測 true

== smoke：冒煙測試：亂按 20 秒不出錯、不漏資源 ==
· bot　固定亂數的亂按機器人 1200 格
    [通過] errors == 0　實測 0
    [通過] geoGrowth <= 2　實測 1　暖機後幾何體數量不能越跑越多（現況 2）
    [通過] texGrowth <= 0　實測 0
    [通過] calls <= 580　實測 92　單格繪製呼叫上限（現況 504）
    [通過] tris <= 40000　實測 32379　單格三角形上限（現況約 25600）

== show：標準畫面：給 HAO 挑風格用的對照圖，加上不分風格都要守的可讀性底線 ==
· show-arena　標準場面（一般／殺機）
    [通過] hero >= 1.6　實測 9.361　主角對背景的對比
    [通過] heroRage >= 1.45　實測 7.659
    [通過] heroCover between [0.3,1.2]　實測 0.637　主角在畫面上的大小不能差太多（攻擊距離是世界單位）
    [通過] tele >= 1.8　實測 5.691　敵人預警要看得到
    [通過] teleRage >= 1.6　實測 4.604
· show-hero　八方向
    [通過] minContrast >= 1.6　實測 8.877
    [通過] minH between [65,125]　實測 96
    [通過] maxH between [65,125]　實測 116
· show-light　輕擊一空揮
    [通過] peakInActive == 1　實測 1　最大的一格在判定時間內
    [通過] peakCover >= 0.5　實測 0.578
· show-light-hit　輕擊一打中
    （只量測，沒有門檻）{"atk":{"f0":0,"su":0.05865,"ac":0.14,"rc":0.09350000000000001,"name":"light"},"peakFrame":10,"peakArea":1628,"peakCover":0.283,"peakRed":0.074,"peakWhite":0.033,"peakGold":0,"peakLumP90":0.391,"peakContrast":4.4,"peakW":177,"peakH":94,"firstFrame":4,"lastFrame":24,"lifeFrames":21,"series":[0,0,0,0,1233,1293,1450,1314,1274,1560,1628,1465,1595,1564,1464,1098,482,385,525,649,619,669,911,992,863,0,0,0,0,0,0,0,0,0,0,0],"activeFrom":4,"activeTo":12,"peakInActive":1,"tailFrames":12,"info":{"calls":51,"tris":26713,"geos":98,"texs":41}}
· show-finisher　第四段收尾
    （只量測，沒有門檻）{"atk":{"f0":0,"su":0.1173,"ac":0.07,"rc":0.165,"name":"finisher"},"peakFrame":8,"peakArea":4349,"peakCover":0.755,"peakRed":0.122,"peakWhite":0.052,"peakGold":0,"peakLumP90":0.3495,"peakContrast":4.772,"peakW":237,"peakH":114,"firstFrame":6,"lastFrame":25,"lifeFrames":20,"series":[0,0,0,0,0,0,2799,2989,4349,3529,2152,1797,1513,1283,845,655,685,1546,1754,1934,1898,1824,1665,1136,705,710,299,257,217,139,0,0,0,0,0,0],"activeFrom":7,"activeTo":11,"peakInActive":1,"tailFrames":14,"info":{"calls":51,"tris":26719,"geos":98,"texs":41}}
· show-shadow　影襲
    （只量測，沒有門檻）{"atk":{"f0":0,"su":0.034499999999999996,"ac":0.06,"rc":0.14300000000000002,"name":"backstab"},"peakFrame":2,"peakArea":15677,"peakCover":2.722,"peakRed":0.138,"peakWhite":0.039,"peakGold":0.001,"peakLumP90":0.6821,"peakContrast":2.795,"peakW":385,"peakH":170,"firstFrame":0,"lastFrame":16,"lifeFrames":17,"series":[9552,11121,15677,10625,10314,10290,9615,9266,8993,8870,8858,8666,8510,8759,9264,7628,4270,1214,1267,1144,757,462,295,210,148,108,60,0,0,0,0,0,0,0,0,0,0,0,0,2],"activeFrom":2,"activeTo":6,"peakInActive":1,"tailFrames":10,"info":{"calls":55,"tris":26233,"geos":98,"texs":41}}
· show-smoke　煙幕
    （只量測，沒有門檻）{"atk":null,"peakFrame":23,"peakArea":388609,"peakCover":67.467,"peakRed":0,"peakWhite":0.064,"peakGold":0,"peakLumP90":0.4903,"peakContrast":3.289,"peakW":900,"peakH":573,"firstFrame":2,"lastFrame":59,"lifeFrames":58,"series":[6728,20352,41749,71636,105609,139951,176499,209459,239670,268774,293878,313389,328376,342652,354819,364466,372886,379927,385447,388025,388259,388479,388586,388609,388542,388313,387880,387262,386821,386506,386232,385704,385164,384702,384369,384045,383589,383200,382965,382684,382387,382274,382299,382218,382243,382221,381886,381774,381512,381280,380398,379951,379816,379636
· show-ult　千里不留行
    （只量測，沒有門檻）{"atk":{"f0":1,"su":0.0138,"ac":0.05,"rc":0.05500000000000001,"name":"chainhit"},"peakFrame":39,"peakArea":17834,"peakCover":3.096,"peakRed":0.032,"peakWhite":0.018,"peakGold":0,"peakLumP90":0.1782,"peakContrast":1.742,"peakW":293,"peakH":205,"firstFrame":1,"lastFrame":48,"lifeFrames":48,"series":[0,1822,2052,3317,7547,7429,8153,11014,10631,10865,9553,8658,8692,8096,7731,7389,6896,6348,6171,12543,13456,14381,16588,15577,14771,16712,16871,16441,16073,16097,16393,16011,16102,15821,15351,14842,14206,16235,16136,17834,15867,13868,13221,10324,5869,5258,5151,4884,4660,1235,892,702,424,141,0,0,0,0,0,
· show-perf　繪製量（資訊用，實機幀率要另外試玩）
    （只量測，沒有門檻）{"msPerFrameSoftware":0.3,"calls":120,"tris":34861,"geos":98,"texs":41}

== anim：Blender 角色：資源大小與動作時序 ==
· anim-asset　資源與動作清單
    [通過] missing == "無"　實測 "無"　每個遊戲狀態都要有對應動作
    [通過] bones between [12,60]　實測 60
    [通過] tris between [3000,20000]　實測 18237　刺客本體加武器
    [通過] mb between [0.05,4]　實測 3.91　glb 加貼圖
    [通過] meshes between [1,5]　實測 4　不是一堆幾何體拼起來
    [通過] bodyTris >= 4000　實測 17201
    [通過] bodySkinned == true　實測 true
· anim-light　light：刀尖最快的一格要落在判定時間內
    [通過] ok == 1　實測 1　刀尖速度最快的那格在判定前 2 格到判定後 1 格之間
    [通過] peakSpeed >= 0.08　實測 1.425　刀要真的揮出去（每格世界單位）
· anim-light2　light2：刀尖最快的一格要落在判定時間內
    [通過] ok == 1　實測 1　刀尖速度最快的那格在判定前 2 格到判定後 1 格之間
    [通過] peakSpeed >= 0.08　實測 1.163　刀要真的揮出去（每格世界單位）
· anim-finisher　finisher：刀尖最快的一格要落在判定時間內
    [通過] ok == 1　實測 1　刀尖速度最快的那格在判定前 2 格到判定後 1 格之間
    [通過] peakSpeed >= 0.08　實測 1.759　刀要真的揮出去（每格世界單位）
· anim-dashstab　dashstab：刀尖最快的一格要落在判定時間內
    [通過] ok == 1　實測 1　刀尖速度最快的那格在判定前 2 格到判定後 1 格之間
    [通過] peakSpeed >= 0.08　實測 1.874　刀要真的揮出去（每格世界單位）
· anim-backstab　backstab：刀尖最快的一格要落在判定時間內
    [通過] ok == 1　實測 1　刀尖速度最快的那格在判定前 2 格到判定後 1 格之間
    [通過] peakSpeed >= 0.08　實測 2.25　刀要真的揮出去（每格世界單位）

結果：不通過 2 項，待審 0 項。報告與截圖在 docs/assassin-art/styles/blender/inkhat-default/artcheck

```

## artcheck-low.log

```text

== show：標準畫面：給 HAO 挑風格用的對照圖，加上不分風格都要守的可讀性底線 ==
· show-arena　標準場面（一般／殺機）
    [通過] hero >= 1.6　實測 9.36　主角對背景的對比
    [通過] heroRage >= 1.45　實測 7.659
    [通過] heroCover between [0.3,1.2]　實測 0.637　主角在畫面上的大小不能差太多（攻擊距離是世界單位）
    [通過] tele >= 1.8　實測 5.686　敵人預警要看得到
    [通過] teleRage >= 1.6　實測 4.603
· show-hero　八方向
    [通過] minContrast >= 1.6　實測 8.877
    [通過] minH between [65,125]　實測 96
    [通過] maxH between [65,125]　實測 116
· show-light　輕擊一空揮
    [通過] peakInActive == 1　實測 1　最大的一格在判定時間內
    [通過] peakCover >= 0.5　實測 0.563
· show-light-hit　輕擊一打中
    （只量測，沒有門檻）{"atk":{"f0":0,"su":0.05865,"ac":0.14,"rc":0.09350000000000001,"name":"light"},"peakFrame":12,"peakArea":1451,"peakCover":0.252,"peakRed":0,"peakWhite":0.041,"peakGold":0,"peakLumP90":0.3604,"peakContrast":5.177,"peakW":99,"peakH":71,"firstFrame":4,"lastFrame":24,"lifeFrames":21,"series":[0,0,0,0,1177,1114,1253,1223,1035,1403,1441,1321,1451,1433,1347,987,363,264,417,577,614,666,907,972,865,0,0,0,0,0,0,0,0,0,0,0],"activeFrom":4,"activeTo":12,"peakInActive":1,"tailFrames":12,"info":{"calls":37,"tris":26274,"geos":64,"texs":22}}
· show-finisher　第四段收尾
    （只量測，沒有門檻）{"atk":{"f0":0,"su":0.1173,"ac":0.07,"rc":0.165,"name":"finisher"},"peakFrame":8,"peakArea":3514,"peakCover":0.61,"peakRed":0.114,"peakWhite":0.036,"peakGold":0,"peakLumP90":0.2225,"peakContrast":6.298,"peakW":147,"peakH":113,"firstFrame":6,"lastFrame":23,"lifeFrames":16,"series":[0,0,0,0,0,0,2718,2915,3514,2572,1275,924,772,532,124,0,512,1272,1394,1484,1419,1310,1194,675,274,333,0,0,0,0,0,0,0,0,0,0],"activeFrom":7,"activeTo":11,"peakInActive":1,"tailFrames":12,"info":{"calls":37,"tris":26274,"geos":64,"texs":22}}
· show-shadow　影襲
    （只量測，沒有門檻）{"atk":{"f0":0,"su":0.034499999999999996,"ac":0.06,"rc":0.14300000000000002,"name":"backstab"},"peakFrame":2,"peakArea":15687,"peakCover":2.723,"peakRed":0.139,"peakWhite":0.039,"peakGold":0.001,"peakLumP90":0.6805,"peakContrast":2.794,"peakW":385,"peakH":170,"firstFrame":0,"lastFrame":16,"lifeFrames":17,"series":[9566,11129,15687,10666,10740,10030,9919,9088,8919,8962,8853,8708,8506,8714,9026,7629,4254,1211,1224,1127,732,457,293,215,146,101,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"activeFrom":2,"activeTo":6,"peakInActive":1,"tailFrames":10,"info":{"calls":42,"tris":26220,"geos":71,"texs":25}}
· show-smoke　煙幕
    （只量測，沒有門檻）{"atk":null,"peakFrame":29,"peakArea":383030,"peakCover":66.498,"peakRed":0,"peakWhite":0.097,"peakGold":0,"peakLumP90":0.5609,"peakContrast":2.728,"peakW":899,"peakH":563,"firstFrame":2,"lastFrame":59,"lifeFrames":58,"series":[6444,20087,40613,69330,102984,138347,174123,205613,234523,262613,285193,303738,319193,333032,345037,353891,361084,367440,373678,377472,378362,379268,380074,380828,381522,382155,382665,382979,382955,383030,382975,382667,382236,381737,381128,380574,379749,378898,377915,376535,375155,373793,373492,373398,373306,373200,373004,372744,372428,371862,371452,370844,369999,369040
· show-ult　千里不留行
    （只量測，沒有門檻）{"atk":{"f0":1,"su":0.0138,"ac":0.05,"rc":0.05500000000000001,"name":"chainhit"},"peakFrame":21,"peakArea":9840,"peakCover":1.708,"peakRed":0.03,"peakWhite":0,"peakGold":0,"peakLumP90":0.1492,"peakContrast":1.623,"peakW":209,"peakH":177,"firstFrame":1,"lastFrame":49,"lifeFrames":49,"series":[0,1949,2036,2997,3235,3413,3863,4055,4063,4076,4052,4165,4103,3995,3829,3453,3009,2481,2244,7458,8859,9840,8045,6679,6899,6883,6803,7164,7213,7174,7078,7098,6972,6767,6441,6086,5625,7873,7220,7722,6327,5083,5382,3751,3239,3162,2757,2630,2458,1276,814,660,432,53,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0
· show-perf　繪製量（資訊用，實機幀率要另外試玩）
    （只量測，沒有門檻）{"msPerFrameSoftware":0.3,"calls":107,"tris":34848,"geos":81,"texs":30}

結果：不通過 0 項，待審 0 項。報告與截圖在 docs/assassin-art/styles/blender/inkhat-default/artcheck

```

## main-trace.log

```text

== trace：遊戲性軌跡：同樣的輸入，玩家與敵人每一格的狀態要和主遊戲完全一樣 ==
· trace　固定輸入 2400 格（40 秒），涵蓋移動、連段、蓄力、翻滾、完美閃避、兩個技能、奧義、殺機
    [不通過] 第一個不一致的格 == -1　實測 264　主遊戲：2.7232,7.5245,64,39.152,-,0,-0.0167,7.55,0,1.7889,0,0.882,-0.1842,95.8,idle,0,0.71,2.0922,100,idle,0,2.2069,2.0356,10.52,idle,0,2.536,7.8882,95.8,recover,0,-0.8476,1.6282,160,idle,0　這頁：2.7232,7.5245,64,39.152,-,0,0,7.55,0,1.7889,0,0.882,-0.1842,95.8,idle,0,0.71,2.0922,100,idle,0,2.2069,2.0356,10.52,idle,0,2.536,7.8882,95.8,recover,0,-0.8476,1.6282,160,idle,0
    [通過] 擊倒數 == 12　實測 12
    [不通過] 完美閃避次數 == 3　實測 2

結果：不通過 2 項，待審 0 項。報告與截圖在 ../../..docs/assassin-art/styles/blender/inkhat-default/main-trace

```

未驗：真實手機、Safari、即時效能；inkhat 沒有已審核像素基準。官方 trace 的兩項失敗已在未修改 main 重現，不能標全過。
