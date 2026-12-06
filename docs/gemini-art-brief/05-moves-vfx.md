# 05 招式與特效

## 先講限制

招式特效在遊戲裡是程式即時畫的（刀光拖尾、光環、粒子），會跟著出招時序與頓幀走。Gemini 的圖在這裡的角色是「設計圖」：定每一招的形狀、顏色、節奏，再由程式照著做。不要期待把 Gemini 的特效圖直接貼進遊戲，那樣特效會跟手感時序脫鉤。可以直接用的只有技能圖示。

現在的特效語彙見 `refs/ref-04-skills.jpg`：白色弧形刀光、地面光環、白色閃光。在 `main` 上四位俠客共用同一種白色，缺少各自的特效識別。未合併的 PR #8 已經在做各角色的程序式特效，如果它先合併，這份文件的現況與下面的提案要以它為準重新對過。

## 特效對打擊感的要求

- 每招三拍：前搖（蓄勢）、判定（最亮、最大的一瞬）、收招（殘留與消散）。設計圖要分三格畫。
- 輕重要有落差：輕擊細、短、快消散；重擊粗、長、有殘留與地面痕跡。
- 形狀要能從俯視讀懂攻擊範圍：弧形代表橫掃、直線代表突刺、圓環代表範圍。
- 特效不能蓋住怪物的預警紅光，那是玩家要讀的訊號。

## 四位的特效識別（提案，待決）

顏色沿用各角色主色，形狀從機制推出來。

| 角色 | 特效主色 | 形狀語彙 | 質感 |
|---|---|---|---|
| 浪人 | 冷白帶靛藍 | 極細的長弧線、一閃即逝；拔刀是一道完整半月 | 利、乾淨 |
| 劍仙 | 青色發光 | 直線光軌、懸浮的劍影、同心細環 | 輕、透明 |
| 刺客 | 暗紅帶黑煙 | 短促的交叉斜線、紅色菱形標記、煙 | 快、碎 |
| 鏢師 | 橘金帶塵土 | 粗厚的寬弧、地面裂紋、震波環 | 重、鈍 |

## 招式清單（來自 `game/README.md`）

| 角色 | 招式 | 類型 | 要表現的事 |
|---|---|---|---|
| 共通 | 輕擊兩段、第三下重擊、蓄力 | 普攻 | 輕重落差 |
| 浪人 | 拔刀 | 收刀後第一刀 | 靜止之後的一瞬 |
| 浪人 | 看破 | 架勢反擊 | 等待，然後爆發 |
| 浪人 | 燕返 | 轉身兩刀掃全周 | 兩道反向弧線 |
| 浪人 | 一閃（奧義） | 穿過直線，收刀時才中刀 | 先畫線，延遲後才裂開 |
| 劍仙 | 御劍 | 射出並懸浮 | 劍離手的軌跡與懸停 |
| 劍仙 | 身劍合一 | 瞬移到劍的位置 | 人消失，在劍處出現並炸開 |
| 劍仙 | 劍雨（奧義） | 範圍落劍 | 從天而降的直線與落點環 |
| 刺客 | 影襲 | 瞬移背刺 | 殘影與背後一擊 |
| 刺客 | 煙幕 | 範圍致盲 | 一團擴散的煙，邊界清楚 |
| 刺客 | 匕見 | 三層破綻後的重擊 | 三個紅菱形碎裂 |
| 刺客 | 千里不留行（奧義） | 連續瞬移六刺 | 六條交錯的紅線 |
| 鏢師 | 橫掃 | 滿蓄大範圍 | 寬厚的半圓 |
| 鏢師 | 震地 | 範圍衝擊 | 裂紋與震波環 |
| 鏢師 | 插旗 | 嘲諷領域 | 地面圓圈與旗幟光柱 |
| 鏢師 | 架擋／鐵壁 | 精準格擋 | 正面的盾形閃光與彈開 |
| 鏢師 | 橫掃千軍（奧義） | 邊走邊轉 | 持續的環狀刀光 |

## Prompt

每一則都附風格錨點圖、該角色的俯視八方向圖（C2）與 `refs/ref-04-skills.jpg`。

### V1 招式設計圖（三格）

```text
Attack effect design sheet in the style of the attached style reference, for a top-down melee action game. Camera: high above, looking down at 45 degrees.

HERO: <hero name and one-line look, e.g. "the assassin in black and dark red with two daggers">, use the attached character sheet.
MOVE: <move description>
EFFECT LANGUAGE: <colour + shape language from the table>

Layout: three panels left to right, same camera and scale:
1. Wind-up: the body gathering, a faint hint of the effect starting.
2. Impact: the brightest, largest moment, the effect clearly showing the exact area the attack covers on the ground.
3. Recovery: the effect fading, what lingers (trail, dust, ground mark), body settling.
Dark neutral ground so the effect reads, no enemies, no UI, small panel numbers only. 21:9.
```

範例（刺客・匕見）：

```text
HERO: the assassin in black and dark red with two daggers.
MOVE: a finishing heavy stab that triggers after three red diamond marks have built up above a target; the three marks shatter at the moment of impact.
EFFECT LANGUAGE: dark red with wisps of black smoke, short sharp crossing diagonal lines, small red diamond shapes, fast and fragmented.
```

範例（鏢師・震地）：

```text
HERO: the big escort guard in ochre orange with a long pole-arm.
MOVE: an overhead ground slam that sends a circular shockwave outward, slow heavy wind-up.
EFFECT LANGUAGE: orange-gold with dust, thick broad shapes, cracks in the ground radiating from the impact point, one heavy expanding ring.
```

### V2 輕重對照圖

```text
Using the same hero, draw a comparison sheet from the same top-down camera: left panel a LIGHT attack at its impact moment, right panel a HEAVY attack at its impact moment. Same scale and position. The light attack's effect is thin, short, and clean; the heavy attack's effect is thick, long, leaves a ground mark and throws debris. The difference in weight must be obvious at a glance. Dark neutral ground, no enemies, no text. 16:9.
```

### V3 技能圖示（可直接使用）

一次出同一位俠客的三顆，風格才會一致。

```text
Three square game skill icons in one image, side by side, in the style of the attached style reference.
Hero colour: <dominant colour>. Each icon is a single bold symbol on a dark rounded-square background, readable at 48x48 pixels, no text, no letters, no border decoration.
Icon 1: <skill 1 as a simple symbol>
Icon 2: <skill 2 as a simple symbol>
Icon 3 (ultimate, slightly more ornate, gold accent): <ultimate as a simple symbol>
3:1 aspect ratio.
```

各角色的圖示題目：

| 角色 | 圖示 1 | 圖示 2 | 奧義 |
|---|---|---|---|
| 浪人 | 看破：一把橫擋的刀 | 燕返：兩道反向弧線 | 一閃：一條貫穿的直線 |
| 劍仙 | 御劍：一把向上飛的劍 | 身劍合一：劍與人影重疊 | 劍雨：多把向下的劍 |
| 刺客 | 影襲：殘影與匕首 | 煙幕：一團煙 | 千里不留行：六條交錯斜線 |
| 鏢師 | 震地：裂開的地面與震波 | 插旗：三角鏢旗 | 橫掃千軍：一個完整圓環 |

## 驗收清單

- 三格之間看得出節奏，判定那一格明顯最亮最大。
- 從圖上能直接指出攻擊打得到哪裡。
- 四位的特效擺在一起，不看角色也分得出是誰的招。
- 圖示縮到 48 像素還認得出來。
