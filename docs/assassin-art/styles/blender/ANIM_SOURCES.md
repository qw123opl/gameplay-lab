# 刺客動作來源

本輪將 c1 的 13 個遊戲動作及第二種閃避製作為獨立預覽。骨架與動作取自 Quaternius 的兩套 CC0 動畫庫，雙刀和布料使用刺客自己的模型。[雙視角影片](ual-preview/showcase-ual.mp4) · [逐格審看](ual-preview/REVIEW.md)

## 來源與授權

只用了一個來源：Quaternius 的 Universal Animation Library（第一套與第二套的 Standard 免費版）。沒有用 Mixamo，沒有用任何付費服務。

| 檔案（在 `tools/blender/anim_sources/`） | 原始下載 | 下載檔 SHA-256 |
|---|---|---|
| `UAL1_Standard.glb`、`UAL1_License.txt` | <https://opengameart.org/sites/default/files/universal_animation_librarystandard.zip>（頁面 <https://opengameart.org/content/universal-animation-library>） | `18ff1a7215f4852b320203e8aaf02a1578b5c8eef9027fbaedfcedc7b85a3ac2` |
| `UAL2_Standard.glb`、`UAL2_License.txt` | <https://opengameart.org/sites/default/files/universal_animation_library_2standard.zip>（頁面 <https://opengameart.org/content/universal-animation-library-2>） | `ec0e40d6d78fe9aaad59e322f40865a8675c22f0745e291622e54520391a9217` |

作者頁：<https://quaternius.com/packs/universalanimationlibrary.html>、<https://quaternius.com/packs/universalanimationlibrary2.html>。動作預覽：<https://quaternius.com/animviewer.html>。

兩份本地授權檔均標示 **CC0 1.0（公眾領域貢獻）**。下列網站紀錄與上表壓縮檔雜湊沿用 2026-11-19 隨素材提供的下載紀錄。

- OpenGameArt 兩個頁面的授權欄都標 CC0，上傳者是 quaternius，連到 <https://creativecommons.org/publicdomain/zero/1.0/>。
- 兩個壓縮檔裡各附一份 `License.txt`，原文如下（已原樣存成 `UAL1_License.txt`、`UAL2_License.txt`）：

```text
License:
CC0 1.0 Universal (CC0 1.0)
Public Domain Dedication
https://creativecommons.org/publicdomain/zero/1.0/

Models by @Quaternius
Consider supporting me on Patreon!
https://www.patreon.com/quaternius
```

CC0 可以任意使用、修改、商用，不需要標註。這裡仍然記下來源。

## 動作庫裡有什麼

- 第一套：53 根骨頭的人形骨架（Rigify 的 DEF 命名：髖、三節脊椎、頸、頭、左右肩、上臂、前臂、手、十指、大腿、小腿、腳、腳趾），46 段動作，24 fps。
- 第二套：65 根骨頭，43 段動作，24 fps。

## 兩套骨架的相容性

第一套以 T 字為靜止姿勢，第二套使用另一組骨名。例如 `DEF-hips` 對 `pelvis`，`DEF-forearm.R` 對 `lowerarm_r`。匯入後逐一比對，53 個共用關節的靜止樞紐位置最大差為 0 公尺。第二套額外的 12 根都在末端，為左右各五根 `{index,middle,pinky,ring,thumb}_04_leaf_{l,r}` 與兩根 `ball_leaf_{l,r}`。第二套原檔完整保留。

預覽用第一套的 53 根，加四根頸巾骨。身體在 c1 的 A 字姿勢取得權重，再依各頂點的混合骨骼矩陣反算 T 字靜止形狀，保留第一套原有的骨軸。以右大腿與小腿長度總和計算，髖部位移乘以 0.99448。第二套劍招按 53 根骨的語意配對，取來源相對靜止姿勢的旋轉，換到第一套骨軸後烘焙。兩套庫的動作共用同一個 57 骨 GLB。[姿勢檢視與量測](ual-preview/REVIEW.md)

## 14 段採用內容

來源格號從 0 起算，原庫時間基準為 24 fps。小數代表來源的子格時間。成品以每秒 150 個姿勢烘焙。攻擊欄的兩個格號分別落在成品的 30%、48%，這兩個界點之內和之外各自調速。待機接合與持刀修正也包含在成品裡。

| Action | 來源與裁切 | 30% / 48% 對應來源格 | 編輯 |
|---|---|---|---|
| `idle` | UAL1 `Sword_Idle` 0–40 | — | 收攏腳距和手距，將肩線側轉，保持一腳在前。 |
| `run` | UAL1 `Sprint_Loop` 0–16 | — | 保留原來的原地疾跑和支撐腳補償。 |
| `dodge` | UAL1 `Roll` 0–26 | — | A 保留斜向肩側的前滾、收頭和壓縮前撲，首尾接新備戰。 |
| `dodge_c` | UAL1 `Crouch_Fwd_Loop` 0–24 | — | C 取半個蹲行週期，從低位蹬向前腳、收後腳，0.24 秒回備戰。 |
| `light` | UAL2 `Melee_Hook` 1–11 | 4.8／7.6 | 保留鉤拳由外向內的肩肘順序，縮小軀幹轉幅，右手反握走水平弧。 |
| `light2` | UAL2 `Melee_Hook` 1–11 | 4.8／7.6 | 鏡像右手橫揮的身體骨架，過渡到兩側共用的備戰姿勢。 |
| `finisher` | UAL2 `Sword_Regular_C` 8.8–48 | 13.6／18.4 | 保留旋身、落步和下壓，右袖在收臂時留出空間。 |
| `flurry` | UAL2 `Melee_Hook` 3.5–10、`Sword_Regular_B` 3–9、`Sword_Regular_C` 13.6–19 | 六次命中對應 7.3、6.5、16.2、7.3、6.5、16.2 | 三段各用兩次。依序右、左、右、左、右、左，分別處理橫切、反向切、斜劈的手路；腳、髖和肩同步換邊。 |
| `dashstab` | UAL2 `Sword_Regular_C` 13–32 | 14.4／18.4 | 取落地弓步、後腳蹬伸段，加大身體前探，右手伸至最遠，根骨水平位移為零。 |
| `backstab` | UAL1 `Sword_Attack` 2–23 | 8／10.4 | 取高位提手和前跨下切，把刀尖終點提到身前的腰胸之間。 |
| `chainhit` | UAL1 `Sword_Attack` 6–12 | 8.4／10 | 裁去大跨和長收招，保留 0.28 秒的反手下刺。 |
| `cast` | UAL2 `OverhandThrow` 3–16（出手段 7–10） | — | 保留右臂提肘、過肩、下甩的節奏。縮小跨步與轉腰，把手路移到帽緣外，煙丸在成品第 45 格離手、第 65 格落在前腳旁，首尾接備戰。 |
| `charge` | UAL2 `Sword_Regular_A` 0–4 | — | 由新備戰拉刀，70% 後持住第 4 格。 |
| `hurt` | UAL1 `Hit_Chest` 0–8 | — | 保留原有胸口後仰，首尾接新備戰。 |

輕擊候選的側前方骨架逐格比較中，`Punch_Cross` 第 4–8 格主要沿前方送拳，`Sword_Regular_B` 第 5–8 格帶出較大的旋身，`Melee_Hook` 第 5–8 格已有清楚的橫移手路。輕擊取 Hook，劍 B 留給亂舞的反向切。背刺取 `Sword_Attack` 的提手段，與煙幕採不同原始表演。

刺客的 `HEROES.nin.style.dodge.dur` 為 0.24 秒，`P.dodge` 採用這個專屬值。亂舞沿用 `flurryPhase` 的三段映射，把遊戲的 `su + i * gap`（六擊、間隔 0.055 秒）依序映射到動畫進度 12%、22%、32%、42%、52%、62%。[遊戲參數](../../../../game/index.html) · [現有角色取樣](../../../../game/styles/blender/character.js)

## 原樣使用版（ual-raw）

待機、疾跑、輕擊一、收尾直接取自 `35f284d` 的成品 GLB。翻滾取自同版的 Roll 身體曲線，依下表重排時間。其餘各段使用同一套 c1 骨架，沿用原庫的關節旋轉，將骨盆位移依兩套骨架的腿長換算。表內「揮出段」的兩個來源格分別對應成品的 30% 與 48%。[成品與逐格審看](ual-raw/REVIEW.md)

| Action | 來源與範圍（24 fps） | 揮出段 | 成品處理 |
|---|---|---|---|
| `idle` | UAL1 `Idle_Loop` 0–60 | — | 直接沿用第一版循環。 |
| `run` | UAL1 `Sprint_Loop` 0–16 | — | 直接沿用第一版原地跑循環。 |
| `dodge` | UAL1 `Roll` 0–35.2 | — | 丙。0、33⅓、200、240、330 ms 依序對應第 0、6、16、21、35.2 格。起手由既有待機混入，收勢混回待機，最後 90 ms 為純視覺。 |
| `light` | UAL2 `Sword_Regular_A` 0–10.4 ＋ `Sword_Regular_A_Rec` 0–23.2 | 4.8／9.6 | 沿用第一版的對時、跨步及原作者收招。 |
| `finisher` | UAL2 `Sword_Regular_C` 0–48 | 13.6／18.4 | 沿用第一版的對時與前移。 |
| `light2` | UAL2 `Sword_Regular_B` 0–12.8 ＋ `Sword_Regular_B_Rec` 0–24.8 | 3.2／8 | 右手原招，兩段完整相接，去根骨水平位移。 |
| `flurry` | UAL2 `Sword_Regular_Combo` 0–72 | 3.2／39.2 | 整套三記主揮一起對時，去根骨水平位移。 |
| `dashstab` | UAL2 `Sword_Dash_RM` 0–37.6 | 4／9.6 | 去根骨水平位移，保留原來的跨步、提速和前探。 |
| `backstab` | UAL1 `Sword_Attack` 0–36.8 | 7.2／11.2 | 全段對時，用跨步劈擊代替背刺。 |
| `chainhit` | UAL1 `Punch_Cross` 0–24 | 3.2／6.4 | 全段對時，用後手直拳代替單次突擊。 |
| `cast` | UAL2 `OverhandThrow` 0–32 | — | 依來源原速播放完整投擲。 |
| `charge` | UAL1 `Sword_Idle` 0–40 | — | 依來源原速循環，以低位持刀代替蓄力。 |
| `hurt` | UAL1 `Hit_Chest` 0–8 | — | 依來源原速播放完整受擊。 |
