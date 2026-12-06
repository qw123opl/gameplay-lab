# 07 精靈圖實驗（逐格平面圖路線）

HAO 於 2026-11-12 表示想試「能不能穩定產出高品質精靈圖」，原因是 three.js 替身模型對設計稿的還原度有限。這份文件把它定義成一個有通過標準的實驗。它是實驗軌，不是已選定的路線；`02-characters.md` 的設計稿流程照舊有效，而且是這個實驗的前置（上皮需要定案的角色三視圖）。

## 先定義「有解」

沒有通過標準的實驗只會得到「看起來還行」。以下門檻是我提的起始值，不是業界標準，請你改成你能接受的數字。

| 檢查 | 門檻 | 怎麼量 | PR #7 的結果 |
|---|---|---|---|
| 同一方向各格身高 | 各格「產出輪廓高度 ÷ 骨架表同格輪廓高度」的比值，差距 5% 以內 | 量測程式 | 未達（浪人正面 148–177 px，當時是量絕對高度） |
| 不同方向身高 | 差距 8% 以內 | 同上 | 未達（刺客正面約 145、側面約 102 px） |
| 視角 | 每格都看得到頭頂與肩背，不露正臉 | 人看 | 未達（劍仙偏平視） |
| 配件側別 | 武器、劍鞘、背旗在八方向都在正確的一側 | 人看 | 未達（鏡射造成） |
| 攻擊三拍 | 不看特效，光看身體就分得出前搖、判定、收招 | 人看，遮掉特效 | 沒測（只做了走路） |
| 重跑穩定度 | 同一份輸入重跑三次，至少兩次全部通過 | 重跑 | 沒測（每位只生成一次） |
| 進遊戲 | 走路不腳滑、頓幀與擊退時不違和 | 放進 `game/` 實玩 | 沒測 |

第一項在 2026-11-12 改過：原本寫的是絕對輪廓高度，但第一輪實驗（PR #10）發現骨架表自己就過不了（下蹲、後仰、舉起的武器都會改變輪廓高度），所以改成相對骨架表的比值。

最後兩項最容易被跳過，也最關鍵。「穩定產出」的意思是重跑也過，不是挑到一張好的。

## 走這條路會換掉什麼

這張表是判斷維度，結論留給實驗結果。

| 維度 | 立體模型（現況） | 精靈圖 |
|---|---|---|
| 設計還原度 | 低，幾何體拼的 | 高，這是你想換的原因 |
| 改手感數值 | 改數字就好，動作跟著變 | 幀數固定；前搖從 5 幀改成 8 幀可以靠停格撐，但姿勢內容改了就要重生 |
| 朝向 | 360 度，攻擊可以朝任意角度 | 八方向，攻擊方向會被吸到最近的 45 度 |
| 身體動態 | 程式即時算（下壓、前傾、反震） | 要畫進每一格；程式只剩整體位移、縮放、閃白、抖動 |
| 次要動態 | 布料、綾巾、劍穗是物理模擬 | 畫死在格子裡，或另外拆件 |
| 即時光影 | 有，這是你說質感上升最多的地方 | 沒有，除非另外做法線圖（我沒驗證過圖像模型能不能產出可用的法線圖） |
| 每加一招的成本 | 寫程式 | 該招格數 × 八方向 × 生成與檢查 |

數量先算一下：PR #8 列了 51 個招式與狀態。就算每招只畫 5 格、鏡射後只需生成 5 個方向，四位俠客也是一千多格，而且要彼此一致。所以實驗要回答的不只是「做不做得出一張好圖」，而是「單格的失敗率低到能撐一千格嗎」。

## 兩個要先對齊的地方

1. **鏡頭角度不一致。** PR #7 的骨架表用 75 度俯視，遊戲是 45 度。精靈圖要放進現有場景，就得用 45 度；想改成 75 度的話場景與怪物都要跟著改。這個實驗一律用 45 度。
2. **畫風。** PR #7 的四位產出畫風不一致（劍仙柔亮、其他三位暗硬）。先做完 `01-style-anchor.md`，每次上皮都附錨點圖。

## 建議的做法：拿遊戲本身當骨架表

PR #7 的結論是「先修人偶骨架表」。我建議換個來源：直接從 `game/` 截圖，用現有的替身模型在遊戲鏡頭下擺出每一格的姿勢，當成上皮的底圖。

- 鏡頭就是遊戲的 45 度正交鏡頭，不用再證明角度。
- 模型有軀幹、有武器、有背旗，身高每格相同。
- 姿勢直接來自 `MOVES` 的前搖、判定、收招時間點，格子和手感時序對得上。
- 八個方向都能真的轉過去截，不需要鏡射，配件側別自然正確。

這等於把兩條路接起來：立體模型負責姿勢、比例、視角，圖像模型只負責把外觀畫好。這個做法我沒有實測過，是推論；它能不能壓住圖像模型的漂移，正是這個實驗要驗的。

## 最小實驗

範圍刻意小，失敗也只花一個下午。

| 項目 | 選擇 | 原因 |
|---|---|---|
| 角色 | 刺客 | 輪廓最緊、沒有長袍遮腳，PR #7 裡視角也最準 |
| 動作 | 待機 1 格、走路 4 格、輕擊 5 格、受擊 2 格 | 共 12 格；輕擊是打擊感的最小單位 |
| 方向 | 先做 S 與 E 兩個 | 正面與側面是 PR #7 身高差最大的一組 |
| 重跑 | 每個方向三次 | 量穩定度 |

輕擊 5 格對應 `MOVES.light`（前搖 0.085 秒、判定 0.06 秒、收招 0.17 秒）：前搖 1 格、判定 1 格、收招 3 格。

兩個方向都通過再擴到八方向；八方向通過再加重擊與一個技能；之後才談其他三位。任何一關沒過就停下來看是骨架表的問題還是模型的極限。

## Prompt

每一則附三張圖：風格錨點、該角色的三視圖（`02-characters.md` 的 C1）、該方向的骨架表（一列 N 格的遊戲截圖）。

### P1 上皮

```text
Sprite sheet task. I attach three images:
(A) the style reference,
(B) the character turnaround sheet,
(C) a pose guide: one row of <N> frames showing a rough placeholder figure, seen from the game's fixed camera (orthographic, 45 degrees downward).

Redraw image (C) frame by frame as the character from (B) in the style of (A).

Strict rules:
- Same number of frames, same order, same layout, same canvas size as (C). One row, <N> equal cells.
- In every frame, match the placeholder's pose, facing direction, camera angle, body height, and foot position exactly. Do not re-pose, re-frame, zoom, or change the viewing angle.
- The character's height in pixels must be identical in every frame.
- Keep the costume, colours, and weapon identical in every frame and identical to (B). The weapon stays in the same hand and on the same side as in (C).
- Flat even lighting, no cast shadow on the ground, no visual effects, no slash trails.
- Background: solid pure magenta (#FF00FF) in every cell, no gradients, no texture. No text, no numbers, no borders.
```

洋紅底是為了去背。PR #7 用白底去背留下白邊；純色背景比較好處理，但圖像模型不一定會給出完全均勻的顏色，邊緣還是要檢查。

### P2 修正單格

整張大致通過、只有一兩格出錯時用，避免整張重生又漂掉。

```text
Frame <K> does not match. Problem: <what is wrong, e.g. "the character is taller than in the other frames" / "the dagger switched to the left hand" / "the camera is too low and we see the face">.
Redraw ONLY frame <K>, keep every other frame pixel-identical, and keep the same canvas and layout.
```

## 還不知道的事

- 我沒有實測過 Gemini 做這件事，上面的 prompt 是起點。
- 我不確定業界有沒有「圖像模型穩定產出八方向攻擊精靈圖」的成熟做法；我看過的公開流程多半是側視、走路或待機，快速攻擊動作的案例我手上沒有可靠的。
- 一次生成一整列，還是一次一格再拼，哪個比較穩，要試。

## 第一輪結果（2026-11-12，PR #10）

刺客、S 與 E 各三次、4 欄 3 列、Gemini Argon 經 Orca 執行。沒有通過。細節在 PR #10 的 `sprite-exp/README.md`，這裡只記會影響下一輪的結論：

- 拿遊戲截圖當骨架表有效：沒漂移的格子姿勢、朝向、武器側別、腳底位置都跟著骨架表。
- 一列 12 格行不通：生圖工具最寬 16:9，輸出約 1200 至 1400 像素寬。
- 六次裡兩次有整列漂移（一整列被畫成站直、平視的大人物），一次自己加了格線。
- 正面方向每格都露臉；原畫本身露臉，prompt 也沒要求遮。
- 人物比例跟著替身模型變矮胖，不是原畫的修長比例。骨架表會把自己的比例帶進成品，所以想要高還原度，骨架表的模型比例要先對。
- 每格只有約 300 像素見方，細節與各次之間的臉、服裝不一致。
