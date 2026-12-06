# 03 怪物

## 現況

遊戲裡只有一種敵人「石魈」，場上同時五隻。原創設定，名字取自山精「魈」。

| 項目 | 現況（`game/index.html` 的 `buildEnemy`） |
|---|---|
| 體型 | 四足、圓胖，像野豬大小的石頭獸 |
| 特徵 | 背上兩排岩刺、頭前一支角、下顎突出、兩顆發光黃眼 |
| 配色 | 灰褐石色身體、深色岩殼、淺色角 |
| 行為 | 身體亮紅預警約 0.6 秒後直線衝撞；同時只會有一隻出招；重擊可打斷 |
| 受擊 | 後仰彈回、破韌時被挑飛落地、瞬間閃白 |

怪物設計要服務打擊感，所以每隻怪物都要回答三件事：玩家怎麼看出牠要出招（預警姿勢）、被打時哪裡會動（受擊反應）、死掉時怎麼碎（擊殺回饋）。這三張圖比怪物的帥氣立繪重要。

## 新怪物（提案，待決）

以下四種是我依玩法缺口提的，沒有任何一種被同意或實作。現在只有「直線衝撞」一種威脅，四位俠客的機制（看破、御劍、背刺、架擋）缺少能讓它們各自發光的對手。要不要做、做哪幾種，由你決定。

| 暫名 | 定位 | 讓誰發光 | 輪廓重點 |
|---|---|---|---|
| 石魈（現有） | 衝撞型雜兵 | 全員 | 圓、矮、背刺 |
| 碑甲 | 正面有石碑盾，只能從背後或破韌打 | 刺客（背刺）、鏢師（破韌） | 高、扁，正面一塊大石板 |
| 礫蛛 | 小而成群，血少速度快 | 鏢師（橫掃）、劍仙（劍雨） | 小、多腳、低 |
| 擲石猿 | 遠距離丟石頭，會後退保持距離 | 劍仙（遠端出招）、刺客（瞬移貼身） | 長臂、駝背、手上有石塊 |
| 山魈王 | 首領，多段預警招式 | 浪人（看破）、全員 | 巨大，石魈的三到四倍 |

所有怪物都屬於「石頭妖怪」同一個家族：岩石身體、發光的眼睛、身上長草或苔。這樣一個畫風錨點就能涵蓋全部。

## 每隻要出的圖

| 編號 | 圖 | 用途 |
|---|---|---|
| E1 | 三視圖加俯視圖 | 建模依據 |
| E2 | 狀態表：待機、預警、攻擊、受擊、破韌倒地、死亡碎裂 | 動作與回饋依據 |
| E3 | 家族比例圖：所有怪物與一位俠客並排 | 檢查大小與輪廓差異 |

## Prompt

每一則都附風格錨點圖與 `refs/ref-03-gameplay.jpg`。

### E1 石魈三視圖

```text
Creature design sheet in the style of the attached style reference.

CREATURE: a stone demon the size of a wild boar. Four short legs, round heavy body made of weathered rock. Two rows of jagged rock spikes along the back, a single pale horn pointing forward from the snout, a heavy protruding lower jaw, two small glowing yellow eyes. Patches of moss and a few grass blades growing in the cracks. Colours: grey-brown stone body, darker rock shell and spikes, pale bone-coloured horn.
It is an original creature. Do not base it on any existing game or film monster.

Layout: one image with four views at the same scale: side (facing right), front, back, and a high 45-degree top-down view. Flat even lighting, flat base colours, plain light grey background, no text. 16:9.
The top-down view matters most: the spikes, horn direction, and eyes must make it obvious which way it is facing.
```

### E2 石魈狀態表

```text
Using the exact same creature design, draw a state sheet seen from a high 45-degree top-down camera. One row, six states left to right, same scale, small number under each:
1. Idle, breathing, low to the ground.
2. Attack warning: rearing back and pawing the ground, whole body tensed, cracks in the stone glowing hot red.
3. Charging: stretched forward, horn leading, dust behind.
4. Hit reaction: struck from the front, body compressed and knocked backward, small rock chips flying.
5. Staggered: flipped on its side, legs in the air, spikes cracked.
6. Death: body breaking apart into several large rock chunks, the eye glow fading.
Plain light grey background, no slash effects, no hero, no other text. 21:9.
```

### 新怪物模板

把 `<CREATURE BLOCK>` 換成下面的區塊，套用 E1 的 Layout 段落與 E2 的六個狀態（把第 2、3 格改成該怪物自己的預警與攻擊）。

```text
CREATURE (stele guard, working name): a tall, flat stone demon that walks upright on two thick legs. Its entire front is one massive carved stone slab it carries like a tower shield, blank and weathered with no readable writing. Behind the slab the body is thinner and cracked, with glowing yellow eyes peeking over the top edge. Same stone-demon family as the boar-like one: weathered rock, moss, glowing eyes. From above, the slab reads as a thick straight bar across its front.
```

```text
CREATURE (gravel spider, working name): a small, fast stone demon the size of a dog, like a handful of sharp pebbles walking on six thin rock legs. One glowing yellow eye. Always appears in swarms. From above it reads as a small dark star shape.
```

```text
CREATURE (rock-thrower ape, working name): a hunched, long-armed stone demon, taller than a human when it stands. Small head, glowing yellow eyes, huge forearms made of stacked rocks, always holding a boulder in one hand. Moss on the shoulders. From above, the long arms and the carried boulder are the key shapes.
```

```text
CREATURE (mountain demon king, working name): a boss. A huge version of the boar-like stone demon, three to four times its size, with a crown of tall rock spires on its back, two great curved horns, an old tree growing from its shoulder, and cracks that glow from within. Ancient, heavy, slow to turn.
```

### E3 家族比例圖

```text
Line-up sheet in the style reference: all the stone demons designed so far standing side by side on one ground line, smallest to largest, with the assassin hero standing at the left for scale. Side view, same lighting, plain light grey background, no text. 21:9. Then below, the same line-up from a high 45-degree top-down camera.
```

## 驗收清單

- 俯視圖一眼看得出朝向。
- 預警姿勢與待機姿勢的輪廓差異大到不靠顏色也看得出來。
- 不同怪物縮成小圖後不會互相混淆，也不會跟俠客混淆。
- 配色不搶俠客的主色（靛藍、青白、黑紅、赭橘）。
