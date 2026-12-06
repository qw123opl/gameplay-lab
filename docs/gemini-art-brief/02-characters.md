# 02 角色：四位俠客

設定來源是 `game/index.html` 目前的替身模型與 `game/README.md` 的招式表。外型描述是「現況」，不是定案：你說過角色仍可調整，確定的只有體型比例與武器長度以現行模型為準、不要二頭身。

你當初提供的浪人、劍仙、刺客、鏢師四張參考圖沒有存進 repo。如果手邊還有，出圖時一併附給 Gemini，會比我的文字描述準。

## 共通規格

| 項目 | 規格 |
|---|---|
| 頭身 | 約 4.5 頭身，不要二頭身 |
| 辨識 | 輪廓＋一個主色＋武器；臉在遊戲中幾乎看不到 |
| 次要動態 | 每位至少一件會甩動的布料或飾物 |
| 設計稿背景 | 純淺灰，無場景、無文字 |
| 光影 | 平光，不畫強烈陰影 |

## 四位設定

| | 浪人 | 劍仙 | 刺客 | 鏢師 |
|---|---|---|---|---|
| 定位 | 均衡，講節奏 | 遠距離操控 | 最快、最短 | 最慢、最重 |
| 一句話 | 收刀再拔，後發先至 | 劍不在手，人在遠處 | 藏到最後一刻 | 守住一塊地 |
| 主色 | 靛藍 | 青白 | 黑配暗紅 | 赭橘 |
| 體型 | 中等 | 修長 | 精瘦、重心低 | 壯碩 |
| 頭部 | 髮髻，斗笠掛在背後 | 白色長髮，髮髻插簪 | 兜帽蒙面 | 髮髻，頭帶 |
| 服裝 | 破舊藍袍、綁手綁腿 | 青白長袍、大袖、後擺披風 | 黑色緊身衣、暗紅纏帶 | 厚棉襖 |
| 武器 | 單手刀 | 發光直劍，可離手懸浮 | 雙匕首 | 長柄刀，背後插鏢旗 |
| 會甩動的元素 | 紅腰布 | 長髮、披風 | 暗紅纏帶 | 頭帶、鏢旗 |
| 動作個性 | 停頓、收刀、一瞬拔刀 | 懸浮、比劍訣、瞬移 | 壓低、繞背、連刺 | 架擋、橫掃、站樁 |
| 典故 | 居合、《五輪書》的拍子 | 呂洞賓飛劍、御劍 | 專諸魚腸劍、荊軻圖窮匕見 | 鏢局的鏢旗與喊鏢 |

典故只用來抓氣質。刺客那欄提到的聶隱娘細節與「千里不留行」出處之前沒有查證到，不要拿去當正式設定。

## 每位要出的圖

| 編號 | 圖 | 用途 |
|---|---|---|
| C1 | 三視圖（正、側、背）加武器特寫 | 建模依據 |
| C2 | 45 度俯視圖，八個朝向 | 檢查遊戲鏡頭下的輪廓 |
| C3 | 關鍵姿勢表 | 給程式動作對照身體動態 |
| C4 | 配色表 | 換場景時維持辨識度 |

立繪另見 `06-ui-key-art.md`。

## Prompt 模板

把 `<HERO BLOCK>` 換成下面對應的角色區塊。每一則都附風格錨點圖與 `refs/ref-01-four-heroes.jpg`。

### C1 三視圖

```text
Character turnaround sheet in the style of the attached style reference.

<HERO BLOCK>

Layout: one image, three full-body views of the same character standing in a neutral A-pose, left to right: front, side (facing right), back. Same height, feet on the same ground line. On the far right, a separate close-up of the weapon(s) at larger scale.
Proportions about 4.5 heads tall, not chibi.
Flat even lighting, clean flat base colours, plain light grey background, no text, no props, no scenery. 16:9.
The three views must match exactly in costume, colours, and proportions.
```

### C2 俯視八方向

```text
Using the exact same character design as the turnaround you just made, draw a top-down direction sheet.

Camera: high above, looking down at 45 degrees, orthographic (no perspective distortion). We mostly see the top of the head, shoulders, back, and weapon.
Layout: 4x2 grid, the character in a ready stance facing eight directions in this order: down, down-right, right, up-right, up, up-left, left, down-left. Same size in every cell, small soft round shadow under the feet.
Plain light grey background, flat lighting, no text. 16:9.
The silhouette must stay recognisable in every direction.
```

### C3 關鍵姿勢

```text
Using the exact same character design, draw an action pose sheet seen from the same high 45-degree top-down camera.

<POSE LIST>

Layout: one row, poses left to right in the order listed, same scale, small number under each. Show the body doing the work: weight shift, torso twist, lean, and how the loose cloth elements trail behind the motion. No visual effects, no slash trails, no enemies. Plain light grey background, no other text. 21:9.
```

### C4 配色表

```text
Using the exact same character design, make a colour sheet: the front view on the left, and on the right a column of 6 flat colour swatches for main cloth, secondary cloth, accent, skin/mask, weapon metal, weapon grip. Then three small copies of the 45-degree top-down view placed on three flat backgrounds: dark purple-grey stone, pale snow blue, and warm ochre sand, to check the character stays readable. No text except swatch labels. 16:9.
```

## 角色區塊

### 浪人

```text
HERO: wandering ronin swordsman. Medium build. Dominant colour: indigo blue.
Hair in a topknot. A wide conical straw hat hangs on his back by a cord (it is a key silhouette shape from above).
Worn, frayed indigo robe, wrapped forearms and shins, a red waist cloth with long loose ends that trail in motion.
Weapon: one single-edged sword, gently curved, plain guard, worn at the left hip in a dark scabbard.
Personality in pose: still, patient, economical.
```

```text
POSE LIST (ronin):
1. Sheathed ready stance, hand resting on the hilt, knees bent.
2. Draw-cut: the instant the blade leaves the scabbard in a wide horizontal arc, body fully extended.
3. Heavy finisher: two-handed downward cut, body leaning into it.
4. Counter stance: blade held guard-high, waiting.
5. Sliding step dodge, low to the ground.
6. Re-sheathing the sword, head slightly bowed.
```

### 劍仙

```text
HERO: sword immortal, a Daoist-flavoured sword cultivator. Tall and slender. Dominant colour: pale celadon and white.
Long white hair, partly tied in a bun with a jade hairpin, the rest flowing loose.
Layered pale celadon and white robes, very wide sleeves, a long cape-like back panel that trails behind.
Weapon: a slim straight double-edged sword that glows cyan and can leave the hand and hover on its own. Sword tassel at the pommel.
Feet barely touch the ground. Personality in pose: calm, weightless, directing rather than striking.
```

```text
POSE LIST (sword immortal):
1. Hovering idle, sword floating beside the shoulder.
2. Launching the sword forward with a two-finger sword-seal gesture, sleeves thrown back.
3. Commanding the distant sword: arm extended, fingers pointing, body turned sideways.
4. Blink-step arrival pose, robes still catching up.
5. Sword wave release: big two-handed sweep.
6. Both arms raised calling down a rain of swords.
```

### 刺客

```text
HERO: assassin. Lean, compact, low centre of gravity. Dominant colour: black with dark red accents.
Hood and face wrap, only the eyes visible. Tight black clothing, dark red wrappings on forearms and waist, a long dark red sash end that trails in motion.
Weapons: two short straight daggers, held in reverse grip.
Personality in pose: coiled, low, always about to move.
```

```text
POSE LIST (assassin):
1. Low crouched idle, daggers hidden behind the forearms.
2. Fast two-hit slash, arms crossing.
3. Flurry: mid-combo forward lunge, body almost horizontal.
4. Backstab: appearing behind a target, dagger driven downward.
5. Dash-stab right out of a dodge, fully stretched.
6. Throwing down a smoke bomb, turning away.
```

### 鏢師

```text
HERO: armed escort guard (a caravan protector). Big, broad, heavy. Dominant colour: ochre orange with brown.
Hair in a topknot with a cloth headband whose ends trail in motion. Thick padded cotton coat, heavy boots, broad belt.
A small triangular escort banner on a pole is strapped to his back (key silhouette shape from above).
Weapon: a long pole-arm with a broad single-edged blade, held two-handed.
Personality in pose: planted, immovable, protective.
```

```text
POSE LIST (escort guard):
1. Planted idle, pole-arm butt on the ground.
2. Wide horizontal sweep, hips fully rotated.
3. Guard: pole-arm held crosswise in both hands, braced.
4. Ground slam: weapon overhead about to come down.
5. Planting the banner into the ground with one hand.
6. Whirlwind: mid-spin with the pole-arm at full extension.
```

## 驗收清單

- 三視圖的服裝、配色、比例互相對得上。
- 俯視八方向每一格都認得出是誰、拿什麼武器。
- 四位並排時，主色與輪廓不會互相混淆。
- 沒有畫成二頭身，也沒有畫死的強光影。
- 沒有出現任何既有作品的角色特徵或標誌。
