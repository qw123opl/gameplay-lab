# 01 風格錨點（最先做）

畫風還沒定（待決）。先讓 Gemini 用同一個題目畫出幾種畫風，你挑一張當「風格錨點」，之後所有 prompt 都附上它。沒有這一步，角色、怪物、場景會各畫各的。

## 已知的線索

- 你看過九種燈光配色後說「只是顏色調整」，想要的是畫風本身不同。
- 你當時舉的例子是一張十格 AI 插畫（剪紙、哥德剪影、橡皮管卡通、油畫筆觸、像素、和風墨繪、粉彩、歐系清晰線、霓虹合成波、可愛恐怖），最後挑了像素那格的角色。
- 但像素那位角色放進俯視鏡頭後，你覺得遠不如赤綾好看。
- 你對即時光影、刀光拖尾、會飄的綾巾很滿意。
- 你後來說「對外觀的要求好像還好」，印象深的是職業和招式差異。

我對這些線索的解讀（不是你的原話）：你要的畫風必須在「俯視、小尺寸、有即時光影」這三個條件下還成立。很多插畫畫風靠的是臉、線條細節和畫死的光影，這三樣在遊戲鏡頭下都會消失。所以這一步的題目刻意選「俯視的戰鬥瞬間」，而不是正面立繪。

## Prompt A：畫風探索

附上 `refs/ref-01-four-heroes.jpg` 與 `refs/ref-03-gameplay.jpg`。

```text
Style exploration. Generate ONE image divided into a 3x2 grid of six panels. Every panel shows the SAME scene in a DIFFERENT art style.

Scene (identical in all six panels): seen from a high 45-degree top-down camera, an assassin in black with a dark red sash lunges with a short dagger at a boar-sized stone demon with rock spikes on its back and glowing yellow eyes. Stone-paved courtyard at dusk, one stone lantern glowing warm. A bright crescent slash trail follows the dagger.

Six styles, one per panel:
1. Bold toon shading with thick black ink outlines and flat colours.
2. East Asian ink wash: black ink shapes on off-white paper with a single vermilion accent.
3. Cut-paper / shadow-puppet look: layered flat paper shapes with soft drop shadows.
4. Painterly gouache with visible brush strokes and limited palette.
5. Clean hard-edged cel shading with no outlines, strong rim light.
6. Mineral-pigment mural look: ochre, azurite blue, cinnabar red, malachite green, flat lighting.

Keep camera angle, character size, and composition the same in every panel so the styles can be compared fairly. Characters are small in frame, about one sixth of the panel height. Small number label in the corner of each panel, no other text. 16:9.
```

六種畫風是我挑的，原因：1、5 最接近現在引擎做得到的卡通渲染；2、3、6 是之前樣張裡你看過、也最有東方辨識度的方向；4 是引擎最難重現的，放進來當對照。想換題目直接改清單。

## Prompt B：把選中的畫風放大成錨點

把 `<N>` 換成你選的格子編號。

```text
I choose style <N>. Redraw that panel alone as a full 16:9 image in exactly that style, same scene and camera. This image will be the style reference for every later request in this project, so keep the line weight, colour handling, and level of detail representative and repeatable. No text.
```

把產出的圖存成 `refs/style-anchor.png` 放回這個資料夾，之後各份文件提到「風格錨點」指的就是它。

## 挑選時要問自己的三題

1. 把圖縮到手機大小，還分得出刺客和石魈嗎？
2. 這個畫風靠的是線條與色塊，還是靠畫出來的光影？如果是後者，進了引擎會被即時光影蓋掉或打架。
3. 這個畫風能不能套到四位體型差很多的俠客和一隻石頭怪物上，而不走樣？
