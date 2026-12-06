# 06 立繪與主視覺

這一類是 Gemini 的圖可以直接放進遊戲的地方，也是唯一看得到角色正面與臉的地方。

注意：選角畫面與標題畫面目前只存在於未合併的預覽版（見 `refs/ref-02-select-screen.jpg`），版位可能還會改。遊戲名稱「四俠試劍」是暫定（待決），所以主視覺一律不放文字，標題之後用網頁字體疊上去。

## 要出的圖

| 編號 | 圖 | 規格 | 用途 |
|---|---|---|---|
| U1 | 選角立繪，四位各一張 | 5:4 橫式，半身到膝上 | 選角卡片上半部 |
| U2 | 標題主視覺 | 16:9，另備 9:16 直式 | 標題畫面背景 |
| U3 | 頭像，四位各一張 | 1:1，臉或頭部特寫 | 血條旁、結算畫面 |

現在的選角卡片圖是遊戲鏡頭的截圖，卡片寬高比大約 5:4。立繪要在卡片下半留暗，因為下方接深色文字區。

## Prompt

每一則都附風格錨點圖與該角色的三視圖（C1）。

### U1 選角立繪

```text
Character select portrait in the style of the attached style reference, using the exact character from the attached turnaround sheet.

Framing: from the knees up, three-quarter view, the hero in a signature pose with the weapon clearly visible. <SIGNATURE POSE>
Background: simple, dark, slightly blurred hint of a stone courtyard at dusk, in the hero's dominant colour family but darker. The bottom fifth of the image fades to near black.
One strong rim light from behind, the loose cloth elements caught mid-movement. No text, no logo, no frame. 5:4.
```

| 角色 | `<SIGNATURE POSE>` |
|---|---|
| 浪人 | `Standing still, head slightly lowered, thumb pushing the sword an inch out of the scabbard, straw hat on his back.` |
| 劍仙 | `Hovering just above the ground, two fingers raised in a sword-seal gesture, the glowing sword floating free beside her or him, hair and sleeves drifting.` |
| 刺客 | `Half-turned away, crouched low, one dagger hidden behind the forearm, only the eyes visible under the hood.` |
| 鏢師 | `Planted square to the viewer, pole-arm upright in one hand, escort banner behind the shoulder, chin up.` |

劍仙的性別沒有定過（待決），現行模型看不出來。prompt 留了 `her or him`，用之前請改成你要的。

### U2 標題主視覺

```text
Key art for the title screen in the style of the attached style reference.

Four wuxia heroes seen from behind and slightly above, standing in a loose line at the edge of a stone arena at dusk, facing a field of glowing yellow eyes in the dark beyond: left to right, a ronin in indigo with a straw hat on his back, a sword immortal in pale celadon with a glowing floating sword, an assassin in black and dark red crouched low, a big escort guard in ochre with a pole-arm and a banner. Stone lanterns glow warm at the sides.
Composition: the heroes occupy the lower third; the upper centre is calm, dark, and empty so a title can be placed there later. No text, no logo. 16:9.
```

直式版本：同一則 prompt，把最後改成 `Vertical 9:16, heroes in the lower third, the upper half calm and empty.`

從背後畫的原因：玩家在遊戲裡看到的就是俠客的背與頭頂，主視覺和遊戲內的輪廓能對上；也避開四張臉要畫得一致的風險。

### U3 頭像

```text
Four square avatar icons in one image, side by side, in the style of the attached style reference: head-and-shoulders of each hero from the attached sheets, each on a flat dark background tinted with that hero's dominant colour. Strong simple shapes, readable at 64x64 pixels. No text. 4:1.
```

## 驗收清單

- 立繪與三視圖是同一個人，服裝配色沒有跑掉。
- 立繪下方五分之一夠暗，疊文字不會糊。
- 主視覺上方中央夠乾淨，放得下標題。
- 頭像縮到 64 像素還分得出四位。
