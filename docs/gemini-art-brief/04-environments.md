# 04 場景

## 現況

目前只有一個場地：石板鋪地的方形試劍場，四角有會發光的石燈，散落石塊、木樁與草叢。`art3d/` 與 `game/` 用同一套模型做了九種燈光配色（暮色庭院、水墨、逆光剪影、月夜寒霜、幽冥鬼火、赤焰煉獄、金秋古寺、敦煌彩繪、墨黑赤），見 `refs/ref-05-nine-looks.jpg`。九種裡沒有任何一種被選定（待決）。未合併的預覽版只放了其中四個當可選場景。

## 場景設計對打擊感的要求

- 地面要安靜。角色、怪物、刀光是主角，地面的明度與彩度都要低於它們。
- 地面要有方向感的紋理（石板縫、裂痕），角色被擊退時才看得出位移。
- 場地邊界要靠物件暗示（石燈、圍欄、崖邊），不要畫一道牆擋住鏡頭。
- 場景裡要留光源物件（燈、火、發光裂縫），即時光影才有東西可以打。
- 高的東西只能放在畫面上緣或場地外圈，否則 45 度鏡頭下會遮住戰鬥。

## 要出的圖

| 編號 | 圖 | 用途 |
|---|---|---|
| S1 | 場景概念圖（遊戲鏡頭） | 定氛圍、配色、光源位置 |
| S2 | 可拼接的地面貼圖（正上方俯視） | 可以直接用在遊戲地面 |
| S3 | 場景道具表 | 建模依據 |

S2 是這份資料包裡少數可以直接進遊戲的產出。圖像模型的「無縫拼接」不一定真的無縫，拿到後要自己把圖平鋪 2×2 檢查接縫。

## 場景主題

第一個是現況，其餘是把九種配色裡有場景差異的幾種寫成主題，都是候選不是定案。

| 主題 | 地面 | 光源 | 氛圍 |
|---|---|---|---|
| 暮色庭院（現況預設） | 紫灰石板、縫裡長草 | 夕陽暖光、石燈 | 安靜、將夜 |
| 月夜雪地 | 積雪、露出的石塊 | 冷藍月光、石燈是唯一暖色 | 冷、清晰 |
| 熔岩裂谷 | 黑岩、發光裂縫 | 由下往上的紅光 | 魔王關 |
| 金秋古寺 | 暖色石板、落葉 | 午後斜陽、長影子 | 明亮、不壓迫 |
| 壁畫沙地 | 赭石色沙地 | 平光 | 礦物色、神話感 |

## Prompt

每一則都附風格錨點圖。S1 另附 `refs/ref-03-gameplay.jpg`。

### S1 場景概念圖

把 `<THEME>` 換成下面的主題句。

```text
Environment concept in the style of the attached style reference, for a top-down melee action game.

Camera: orthographic, high above, looking down at 45 degrees. This is an empty combat arena about 24 metres wide; leave the centre open and flat for fighting.
THEME: <THEME>
Rules: the ground must be visually quiet (lower contrast and saturation than characters would be). Ground texture has clear directional lines so movement reads. Tall objects only along the top edge or the outer ring, nothing tall in the middle. Include 3-4 visible light-source objects. No characters, no creatures, no text. 16:9.
```

```text
<THEME> dusk courtyard: purple-grey stone paving with grass in the cracks, four stone lanterns glowing warm at the corners, scattered boulders and tree stumps, low warm sun with cool blue fill.
```

```text
<THEME> moonlit snowfield: trampled snow over half-buried paving stones, cold blue moonlight, the stone lanterns are the only warm colour, frosted dry grass.
```

```text
<THEME> lava rift: cracked black basalt with glowing molten fissures that light the scene from below, heat haze, charred stumps, no sky visible.
```

```text
<THEME> autumn temple yard: warm sandstone paving, drifts of yellow and red leaves, late-afternoon golden sun casting long shadows, weathered stone lanterns, a low temple step along the top edge.
```

```text
<THEME> mural desert: flat ochre sand with faint wind ripples, red sandstone blocks and broken pillars at the edges, mineral-pigment colours, soft flat light.
```

### S2 地面貼圖

```text
Seamless tileable ground texture, viewed from DIRECTLY above (90 degrees, no perspective), in the style of the attached style reference.
Subject: <GROUND> 
Even flat lighting with no cast shadows and no highlights, low contrast, no objects standing on it, no text. The left edge must match the right edge and the top edge must match the bottom edge so it can be tiled. Square 1:1.
```

`<GROUND>` 可填：`purple-grey irregular stone paving with thin dark gaps and a little moss`、`packed snow with subtle footprints and a few exposed stones`、`cracked black basalt with thin glowing orange fissures`、`warm sandstone slabs with a few fallen leaves`、`ochre sand with faint ripples`。

### S3 道具表

```text
Prop sheet in the style of the attached style reference. One image, eight props in a 4x2 grid, each shown twice: side view and high 45-degree top-down view. Same scale reference in every cell (a faint human-height bar).
Props: 1 stone lantern (lit), 2 boulder, 3 tree stump, 4 wooden training post, 5 broken stone pillar, 6 low wooden fence section, 7 weapon rack with plain practice weapons, 8 clump of tall grass.
Flat lighting, flat base colours, plain light grey background, no text. 16:9.
```

## 驗收清單

- 把 `ref-01` 的角色貼到場景概念圖上，角色還是畫面裡最顯眼的東西。
- 場地中央沒有高物件。
- 地面貼圖平鋪 2×2 看不到明顯接縫或重複的亮點。
