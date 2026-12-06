# 刺客 Blender 光影烘焙

**依 HAO 決定，PR #40 只保留 Blender 烘焙與原版比較。** Tripo 重貼圖版已從遊戲、離線單檔、資產與產製腳本移除，這裡只保留實驗結論與截圖。Blender 材質不吃燈光，八個方向的開燈／關燈角色像素完全相同；這不代表八方向的平均亮度相同，也不代表跨場景最後輸出的顏色完全相同。衣服正背面、可見面積，以及沿用的場景後製調色仍然會造成差別。

本次基於 main `69d2cc7c28b857acd9843461e069bc7d752d261e`。原版 `assassin.glb` 沒有覆蓋，預設仍是原版。原版來源與 Quaternius CC0 動作授權沿用 [ANIM_SOURCES.md](../ANIM_SOURCES.md)。

**最新整合：已合入 main `36ce446`（#39／#38／#41）。** 保留 v2／v3、彈簧、修正層與三欄比較，加入 baked；`npm test` 2/2、原版 `npm run verify` 81/81，28 張零差異。v2／v3／baked 缺正式基準，另有 50/50、50/50、49/49 功能證據，詳見 [合併驗證報告](merge-main/README.md)。下方早期烘焙與舊 artcheck 記錄保留歷史基準，不代表重新跑過最新 main。

## 怎麼試玩

在專案根目錄啟動靜態伺服器，例如 `uv run --no-project python -m http.server 8000`，開啟：

- 原版：`http://localhost:8000/game/styles/blender/index.html`
- Blender 烘焙：`http://localhost:8000/game/styles/blender/index.html?model=baked`
- 三欄預設原版／v2／v3：`http://localhost:8000/game/styles/blender/compare.html`
- 三欄右側放 baked：`http://localhost:8000/game/styles/blender/compare.html?right=baked`

也可以下載 [離線單檔試玩頁](../play-standalone.html)，直接用瀏覽器開啟，從頁首模型連結切換原版、v2、v3 與 Blender；單檔約 21.93 MB，包含模型、程式與特效圖片，不需 CDN。切換模型會重開遊戲並保留其他網址參數（例如 `low=1`、`nocd=smoke`）；未知模型依 main 規則顯示載入失敗，不再回退原版。並排頁保留三欄，各欄可選四種模型，要先點進該側操作，沒有同步操控功能。baked 使用原版骨架與動作，不包含 v2／v3 的配件跟隨骨或修正層。

WASD 移動，J／空白鍵攻擊（按住蓄力），K／Shift 翻滾，E 影襲，Q 煙幕，R 奧義；也保留觸控按鍵。以相同場地、朝向、動作比較；「逆光剪影」與「幽冥鬼火」適合觀察後製調色的影響。

![三欄比較頁可切換 Blender 烘焙](merge-main/compare-page.png)

## 畫面證據

以下每張圖同時放原版與 Blender，包含八方向，取自相同遊戲相機、姿勢與時間；只有裁切與排版，沒有逐格調色、縮放或補畫。方向索引 `0..7` 對應 `P.aim = index × π/4`。本輪沿用未改動的兩版畫面素材重新排版，試玩 UI 截圖則在移除 Tripo 後重新擷取。

| 場景 | 八方向對照 |
|---|---|
| 蘆汀長卷 | [完整圖片](eight-directions-look0.png) |
| 逆光剪影 | [完整圖片](eight-directions-look2.png) |
| 幽冥鬼火 | [完整圖片](eight-directions-look4.png) |

![蘆汀長卷八方向](eight-directions-look0.png)

[完整場景對照](scene-comparison.jpg) 包含這三個場景。下列錄影由遊戲固定輸入逐格擷取，使用既有 `play-session.js`，不是 Blender 預渲染；每段 779 格、60 fps、12.983 秒、1920×636，左右兩側輸入相同，涵蓋移動、連擊、翻滾、突刺、影襲、煙幕、蓄力亂舞與奧義。這種離線逐格輸出不能當成即時效能證據。

- [原版／Blender 實玩錄影](play-baked.mp4) · [動作逐幀摘要](play-baked-frames.jpg)
- [最新手機尺寸觸控測試畫面](merge-main/mobile-baked.png) · [四模型離線鍵盤與觸控結果](merge-main/offline-input.json)

## Blender 做法與已結束的 Tripo 實驗

### Blender：現有貼圖加上固定光影

用 Blender 5.3 / Cycles CPU，在原模型 REST 姿勢與原 UV 上烘焙 diffuse color、direct、indirect：白色環境光 0.65、正上方 160 W／直徑 5 的軟光源、64 samples、seed 7。用寬廣的中性光照降低單側光源造成的色偏，讓皺褶與遮蔽隨貼圖固定在角色上。

輸出 [body-baked.jpg](body-baked.jpg) 為 1024×1024、JPEG 95，僅替換 GLB 內的身體貼圖，兩個材質加上 `KHR_materials_unlit`。獨立刀與布料配件沿用原頂點色並改為 unlit；它們沒有另外烘焙新貼圖。完整設定與雜湊見 [blender-bake.json](blender-bake.json)。

### Tripo：歷史實驗結論（已移除方案）

曾使用 HAO 在 mini 工作空間 14 登入的帳號，上傳原版模型，文字重貼圖、保留 UV、4K、關閉去光照（de-light）、沒有額外風格；要求保留黑衣、暗紅腰巾／頸巾、舊灰笠與鋼刀，把均勻中性頂光與褶皺遮蔽畫入貼圖。[設定畫面](tripo-settings.png) 與 [生成結果](tripo-result.png) 保留作實驗記錄。

僅送出一次；通知權限交由 HAO 處理後，先確認結果已產生且沒有重送。本輪沒有再生成。具體扣點與帳戶餘額不在此記錄。

[歷史動作截圖](play-tripo-frames.jpg) 僅供回看此次實驗，不代表現有試玩選項。結果把遮面畫成露臉，斗笠變淺褐色，胸頸有銀亮金屬感、靴子偏棕；正背面亮度差也較大，不符合保留角色外觀的要求，HAO 因此選擇只留 Blender。

## 合入 main 前的歷史驗證與限制

| 項目 | 結果 |
|---|---|
| 原模型完整性 | 原始 SHA-256 不變；Blender 版 2210 個非圖片 bufferView 位元組相同，nodes／meshes／skins／animations／accessors 完全相同 |
| 資產 | 57 骨、13 動作、4 網格、18,237 三角形不變；Blender 3,600,076 bytes；遊戲貼圖 1024² |
| 八方向燈光響應 | 隔離角色、直接 render target、保持相同姿勢，切換所有場景燈強度為 0；Blender 每方向改變像素 0、最大 RGB 差 0 |
| 對照組 | 原版同條件平均 RGB 變化約 65.95–76.13 / 255，證明測試確實改到了光照 |
| 官方正常畫質 | 原版與 Blender 各 **50 通過、2 失敗**，沒有 page error；不能記為全過 |
| 官方省電畫質 `--low show` | 原版與 Blender 各 **10/10 通過**，沒有 page error |
| 主線回歸 | 乾淨 main 也有相同兩項 trace 失敗；兩版 2400 格 trace metrics 均與該 main 完全相同 |
| FX03／04／05 | 原版 light-hit 231 格、smoke 329 格、flurry-full 184 格的 trace 與原始 RGBA 雜湊逐格等於乾淨 main |
| 移除後實際輸入 | 兩版離線載入／選單／鍵盤移動與煙幕、舊模型網址回退通過；390×844 Chromium 觸控攻擊通過；比較頁只有兩個模型 |

本輪移除後重跑 Blender 正常／省電驗收、兩版離線輸入與比較頁；原版完整驗收與 FX 回歸沿用先前記錄，角色與 FX 程式本輪未改。機器記錄：[驗證總表](checks/summary.json)、[資產不變性](checks/asset-invariants.log)、[燈光探針](light-response.json)、[main trace](checks/main-trace.log)、[原版](checks/original.log)、[Blender](checks/baked.log)。正常與省電畫質完整 log／JSON 都在 [checks/](checks/)。

兩項既有失敗是：trace 第 264 格的冷卻值 `-0.0167`／`0` 不同；perfect dodge 預期 3 次、實際 2 次（擊殺 12 次符合）。本次沒有改遊戲邏輯、數值、驗收程式或門檻；官方 trace 門檻仍未通過，需另行處理或由審核方明確接受這個主線既有問題，不能當作全綠可合併。

看過八方向圖片、全場景圖與動作逐幀摘要後，Blender 版仍保留黑衣、暗紅點綴與灰笠，固定的褶皺光影可讀；Tripo 版未保留既有面罩與色盤。以下限制保留在交付中：

- **「不吃燈光」已驗證，「所有方向／場景最後同色」未成立。** 換場景仍經過既有 GRADE／霧／bloom，受擊閃光與煙幕清晰化也刻意保留。八方向觀看到不同的部位，不能拿平均 RGB 相等當作合理目標。
- Blender 烘焙來自 REST 姿勢，自遮蔽不會隨動作更新；無法呈現場景燈照在衣服上的即時高光。刀與獨立布料只有原頂點色，未增加烘焙細節。
- Tripo 只有一次嘗試，不能據此斷言所有提示詞或設定都無法保留外觀；本次結果確實不合格。
- 本次沒有改動或重新美術驗收原有所有動作；以資產位元組不變、實玩錄影與三個 FX 定稿場面的逐格回歸確認未引入新變化。
- 渲染測試使用 Chromium / SwiftShader；並排 iframe 的 FPS 不代表 mini 原生 GPU 效能。未測真實 iPhone／Safari、原生 GPU 效能或所有場景。

## 重現方式

依既有環境提供 `playwright`；本次使用 `NODE_PATH=node_modules`。下列輸出目錄可改到其他暫存位置。

```sh
blender -b --python-exit-code 1 -P tools/blender/bake_assassin.py
node tools/blender/check-baked.cjs
node tools/blender/bundle-standalone.cjs
node tools/blender/check-bake-page.cjs /tmp/assassin-bake-page
node tools/blender/bake-evidence.cjs /tmp/assassin-bake-captures original baked
uv run --no-project --with pillow python tools/blender/bake-media.py /tmp/assassin-bake-captures
node tools/blender/bake-evidence.cjs /tmp/assassin-bake-page --compare-only
node game/artcheck/run.js --page game/styles/blender/index.html --out /tmp/bake-original trace controls smoke show anim
node game/artcheck/run.js --page 'game/styles/blender/index.html?model=baked&artcheck=' --out /tmp/bake-unlit trace controls smoke show anim
node game/artcheck/run.js --page 'game/styles/blender/index.html?model=baked&artcheck=' --out /tmp/bake-unlit-low --low show
```

原版的省電驗收只需更換 `--page`。`&artcheck=` 是為了容納既有 runner 追加的 `?hero=nin`，不修改 runner。原版 FX 基準比較使用既有 `tools/blender/basic-baseline.cjs` 的 `pixels light-hit smoke flurry-full` 模式，將乾淨 main 與本分支輸出的 JSON 深度比較；記錄在 `checks/*-rgba.json`。

烘焙、貼圖轉存與接線由腳本產生；沒有手動修補姿勢、幾何或單張證據圖。初次實驗主要時間花在 Tripo 權限交接、UV 核對、unlit 受擊／煙幕相容處理與畫面驗收；本輪只移除未採用的方案、重建單檔及更新證據。
