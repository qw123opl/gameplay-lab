# 刺客：可切換的即時水墨打光與深墨斗笠

基於 main `5543827a807f33aac02a46404bfed9e063d4be7b`。新增鏡頭主光、二／三階漫反射、可調輪廓光與 `assassin_inkhat.glb`；原版預設仍關閉這些效果。既有四個 GLB、`character.js`、FX03／04／05 的 `fx.js`、共享遊戲邏輯及官方驗收工具完全未修改。

## 試玩

由專案根目錄啟動本機靜態 HTTP server，開啟：

- 新版：`game/styles/blender/index.html?model=inkhat&shading=toon`
- 只看打光差異：`game/styles/blender/index.html?model=v3&shading=toon`
- 只看墨色斗笠：`game/styles/blender/index.html?model=inkhat`
- 並排：`game/styles/blender/compare.html?left=original&middle=v3&right=inkhat&rightShading=toon`

頁面「刺客打光」面板可獨立選主光、兩階／三階／關閉與輪廓光強度。主光與分階按「套用打光」重新載入；已啟用打光時，輪廓光滑桿即時預覽，按套用可保存在網址。比較頁三欄各自選模型與打光，各欄輸入不會同步。

| 參數 | 選項 | 無參數預設 | `shading=toon` 預設 |
|---|---|---|---|
| `model` | original／v2／v3／baked／inkhat | original | original |
| `key` | scene／camera | scene | camera |
| `ramp` | off／2／3 | off | 3 |
| `rim` | 0～1 | 0 | 0.22 |

例如 `?model=inkhat&shading=toon&key=scene&ramp=2&rim=0` 可單獨看兩階材質。`?shading=standard&key=scene&ramp=off&rim=0` 完全關閉新打光。模型選擇保留打光參數。baked 選 toon 時會將烘焙貼圖重新受光，頁面會提示它仍帶有舊烘焙陰影；建議使用 v3／inkhat。

WASD 移動、J／Space 普攻與按住蓄力、K／Shift 翻滾、E 影襲、Q 煙幕、R 奧義。場地選「5 幽冥鬼火」觀察青綠受光。

## 畫面證據

- [八方向：原版／v3／深墨水墨](eight-directions.png)
- [15 秒同步實玩錄影](gameplay-comparison.mp4)：0～5 秒煙幕、5～10 秒幽冥鬼火、10～15 秒蓄力亂舞；原版／v3／新版三欄。
- [特效逐幀對照](effects-contact-sheet.png)、[錄影輸入與反射光影格](video-frames.json)
- [實際比較頁](compare-page.png)、[手機尺寸預覽](mobile-page.png)

錄影來自 Ego Browser／Chromium 158 的 Apple M4 Metal GPU，60 Hz 遊戲模擬、30 fps 實際畫布取樣，沒有重畫角色或替換特效。影片有完整戰場與角色放大區域，固定練習靶暫停敵人 AI，無聲。影片是逐格重播組成，不能用它推論即時 FPS。

直接看圖的結果：八方向皆保留斗笠、刀與紅巾；新斗笠是墨黑色，外緣保留細灰線，沒有將 UV 切邊畫成亮色粗縫。沙地輪廓清楚；鬼火場景仍然很暗，新斗笠更接近黑色剪影。亂舞照到刺客的反射很短且細微，主要閃光仍在敵人上，沒有放大已定稿特效來製造比較。

## 打光如何作用

只修改刺客材料的 shader。鏡頭主光的方向固定為 view-space `normalize(-0.28, 0.45, 0.85)`，不讀角色朝向；使用當前場景太陽的顏色與強度。保留 25% 世界太陽與原陰影，75% 改由鏡頭方向補足，其他場景燈完全保留。八方向因此使用相同畫面方向的主光；姿勢、法線、遮擋與環境色仍會造成亮度差異，沒有宣稱八張圖每個像素一樣亮。

分階只量化方向光與環境漫反射，保留顏色；兩階為 0.48／1.30，三階為 0.38／0.85／1.45。完全無光時仍會變暗，高強度燈光可超過頂階。局部點光／聚光與瞬間特效保留連續亮度和距離衰減，避免弱閃光被量化吞掉。分階模式將 roughness 設為 1、metalness 設為 0，移除直接與間接鏡面項。

輪廓項依視角法線計算，強度由半球光和場景邊光決定，因此不是永遠亮白的發光殼。煙幕的既有蒙皮覆層沿用同一材質編譯入口，仍保留 FX04 的霧中描邊。

[光源隔離量測](lighting-probe.json) 直接讀取角色的 RGBA，固定同一姿勢，分別關閉光源。新版八方向「全部燈開／全部燈關」平均 RGB 差為 46.45～53.91／255；在鬼火旁關掉該燈會改變 221 個角色像素；真正亂舞反射光影格最多改變 648 個角色像素、單像素最大 RGB 平均差 5／255。關閉輪廓項會改變 588～1,068 個像素。烘焙原材質的上述光源差皆為 0，作為負對照。這些數字證明受光功能，不等於美感評分。

## 新資產與來源

以 `assassin_v3.glb` 為底，新檔 `game/styles/blender/assets/assassin_inkhat.glb`，3.91 MiB、60 根骨頭、13 段動作、4 個網格、18,237 三角形。Blender 5.3 已成功匯入 1024² 貼圖、60 骨與 13 動作。

採用內建 imagegen 編輯原 albedo 的斗笠扇形；[原始生成圖](inkhat-generated-raw.png) 實際回傳 1254²，整合腳本依正規化 UV 取樣回既有 1024² 貼圖。以 HatFollow 的 804 個三角形建立 [UV 遮罩](inkhat-uv-mask.png)，排除其他部位；淺色編織線只允許在實際 3D 外緣半徑 0.415～0.437，避免 UV 接縫變亮。最終 [albedo](inkhat-albedo.png) 以無損 WebP 嵌入新 GLB，使用現有 loader 支援的 `EXT_texture_webp`。

[資產驗證](asset-report.json)：非斗笠 UV 改動 0 像素；原 GLB 的整段 BIN payload、幾何、UV、權重、骨架、所有動作、材質參數完全保留。只追加新圖片並更換貼圖引用。四個現有 GLB 均無變更。[生成提示與雜湊](generation.json) 可追溯來源。

重建需要 Node、`tools/blender/verify` 的 npm 依賴、macOS `sips` 與 `cwebp`：

```sh
npm ci --prefix tools/blender/verify
node tools/blender/build-inkhat.cjs /tmp/assassin_inkhat-rebuild.glb
```

腳本拒絕覆寫任何已存在的目標 GLB。單檔打包器也支援新模型與打光：

```sh
node tools/blender/bundle-standalone.cjs /tmp/assassin-toon-standalone.html
```

離線 `file://` 加 `?model=inkhat&shading=toon` 已測。既有 `play-standalone.html` 沒有覆寫；本 PR 不額外提交 28 MiB 的重複單檔。

## 驗證與限制

[完整檢查結果](TESTS.md)、[機器報告](verification.json)、[開關／模型組合與離線檢查](ui-checks.json)。

- `npm test`：2／2。
- `npm run verify`：一般與低畫質各 81／81，28 張關鍵幀全部 0 px；使用既有已審核基準，未更新基準或容差。
- 新模式缺已審核像素基準，另跑原本 bot 的功能驗證：v3 原光 49／49，v3 toon、inkhat toon、inkhat toon 低畫質各 50／50。四者逐格狀態與輸入雜湊一致，只排除刻意不同的 model 標籤。
- 新版官方 `controls smoke show anim`：49／49；低畫質 `show`：10／10。17 種操作、1200 格資源穩定性、八方向對比與五招刀尖時序均通過。
- 5 模型 × 2 打光組合全部載入，沒有 shader compile 失敗；主光、兩階／三階、輪廓光的獨立切換產生不同實際畫布。
- **既有官方 trace 未通過兩項**：第一個不符 frame 264（冷卻 -0.0167 與 0），完美閃避 2 次而基準為 3。未修改 main `5543827` 的獨立封存副本也重現完全相同結果，本次不改遊戲邏輯或門檻掩蓋它；因此不能把整套官方 artcheck 標成全過。
- 真實手機／Safari、手機 FPS 與不同 GPU 像素一致性未驗。手機圖是桌面瀏覽器尺寸模擬，不能當實機驗收。需支援 WebP 的瀏覽器／匯入器；Chromium 與 Blender 已驗。
- 黑衣貼圖原有色塊與繪製陰影仍在；分階作用於即時照明，沒有宣稱整個最終畫面只剩三種顏色。鬼火場景較暗，是否提高輪廓光交由 HAO 試玩選擇。

測試命令（不修改官方工具）：

```sh
cd tools/blender/verify
npm test
npm run verify
npm run verify -- --quality low
# 回到專案根目錄
NODE_PATH=tools/blender/verify/node_modules node game/artcheck/run.js \
  --page 'game/styles/blender/index.html?model=inkhat&shading=toon&hero=nin&' controls smoke show anim
NODE_PATH=tools/blender/verify/node_modules node game/artcheck/run.js \
  --page 'game/styles/blender/index.html?model=inkhat&shading=toon&hero=nin&' --low show
```

網址末尾的 `&` 是配合現有 artcheck 自行追加 `?hero=...` 的行為；沒有為此改動檢查器。原版完整命令為 `node game/artcheck/run.js --page game/styles/blender/index.html trace controls smoke show anim`。

`capture-toon.mjs` 透過 Ego Browser 執行，設定 `globalThis.toonCapture={spaceId,baseUrl,root,out,mode:'functional'}`；同一腳本使用 `mode:'visual'` 產生真正輸入的影格。`probe-toon.mjs` 使用 `globalThis.toonProbe={spaceId,baseUrl,out}`，只隔離光源量測，不修改遊戲檔。`uv run --with pillow python tools/blender/toon-media.py <visual-output>` 組合圖與錄影。錄影、功能狀態與像素基準分開保存，未用新圖自建基準再宣布零差異。
