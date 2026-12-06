# 刺客動作 v3：動畫 12 法則修正實驗

**合併更新（2026-11-30）**：#38、#39 已進 main，本分支已合入 main `8373fec`；最新的衝突解法、`npm test`／正式 verify 及 v2／v3 補充功能驗證見 [merge-main/README.md](merge-main/README.md)。下方動作製作、影片與舊 artcheck 是初次交付的紀錄。

基於 PR #38 `8e8f875afd7cb674196832be3e22c5b74bfce71e`（其 main 基底為 `69d2cc7`），只修 **輕擊一、輕擊二、收尾**。另存 `assassin_v3.glb`，保留原版、v2 與 CC0 來源；其餘十段動作的取樣資料逐值相同。

結果是**部分改善，供 HAO 看影片選擇**：輕擊二不再壓得那麼低，收尾起身較連續，輕擊一減少一段折返；輕擊二的刀尖弧線沒有一起改善，不能宣稱三段所有問題都修好了。這是單次提示導向的迭代案例，沒有「不使用 12 法則」的同條件平行組，不能把改善歸因為提示本身的因果效果。

## 試玩與影片

repo 根目錄執行 `python3 -m http.server 8000 --bind 127.0.0.1`：

- v3：`http://127.0.0.1:8000/game/styles/blender/index.html?model=v3`
- v2：`http://127.0.0.1:8000/game/styles/blender/index.html?model=v2`
- 原版：`http://127.0.0.1:8000/game/styles/blender/index.html?model=original`
- 三欄比較：`http://127.0.0.1:8000/game/styles/blender/compare.html`。各欄獨立操作，沒有同步輸入；窄螢幕改成直排。

WASD 移動，連按 J 看 `light → light2 → light → finisher`，K／Shift 翻滾，Q 煙幕，按住 J 再放開亂舞。頁首三個模型開關保留其他 query 參數。

| 動作 | 原版／v2／v3 並排影片 | 逐格證據 |
|---|---|---|
| 輕擊一 | [MP4，約 6 秒](light-comparison.mp4) | [8 個關鍵格](light-keys.jpg) · [F012–F035 連續格](light-frames.jpg) |
| 輕擊二 | [MP4，約 6 秒](light2-comparison.mp4) | [8 個關鍵格](light2-keys.jpg) · [F012–F035 連續格](light2-frames.jpg) |
| 收尾 | [MP4，約 6 秒](finisher-comparison.mp4) | [8 個關鍵格](finisher-keys.jpg) · [F012–F035 連續格](finisher-frames.jpg) |

![輕擊二前後比較](light2-keys.jpg)

影片每段先原速、再 1/4 慢放；上半部是完整遊戲畫面縮至 1/2，下半部是暫藏 FX 的同格角色 2× 像素放大。沒有重新繪製影像。由 Apple M4 Metal 的 Ego Lite 實際渲染，不是 Blender 示意圖。三版本使用相同 fast 預設、60 Hz、F012 按下攻擊、F020 放開；先指定連段索引 0／1／3 以隔離單段，之後走原遊戲 update／pose／render。完整有敵人連段另由下方機器人以真實鍵盤輸入覆蓋。

先錄原版與 v2，打開圖標問題幀，再做修正；原始判讀與採用提示見 [PLAN.md](PLAN.md)。已實際打開三段全部 F012–F035 連續圖、官方八方向／收尾圖與差異圖檢查。正常遊戲尺度下，重心差異可辨；刀、手肘在部分幀仍被斗笠與軀幹遮住，並非每格輪廓都清楚。

## 逐條法則對照

以下 F 編號屬於上表影片／逐格圖；p 是遊戲 `atkP`。不是 CC0 原片或 Blender NLA 的影格號。法則是修改／檢視方向，並不將十二列自動列為美術驗收通過。

| 法則 | 實際修改／檢視 | 對應幀與結果 |
|---|---|---|
| 1. 擠壓與伸展 | 用膝、髖屈伸表現壓縮／釋放，未以骨頭縮放誇張人體 | [輕擊二 F015–F027](light2-frames.jpg)：最低骨盆由 .506 提到 .711，仍保留下壓後起身 |
| 2. 預備動作 | 輕擊一保留拉刀；收尾手臂用較少關鍵姿勢過渡到上舉 | [輕擊一 F013–F016](light-frames.jpg)、[收尾 F014–F020](finisher-frames.jpg)：前段手腕仍有繞行，只算部分改善 |
| 3. 舞台呈現 | 保留原固定遊戲鏡頭與尺度，提供有 FX／暫藏 FX 兩種讀法 | [收尾 F020–F024](finisher-frames.jpg)：下劈可辨；手肘與刀仍有遮擋，未宣稱完全清楚 |
| 4. 連續動作／關鍵姿勢 | 原始動作作基底，輕擊一／收尾手臂採姿勢到姿勢，修正層每段烘焙 61 個取樣點 | [輕擊一 F015–F026](light-frames.jpg)、[收尾 F014–F029](finisher-frames.jpg)；可在 .blend 關閉 correction 軌看差異 |
| 5. 跟隨與重疊 | 軀幹與手臂使用不同曲線，手臂保留較晚的回收；v2 配件彈簧沿用 | [輕擊一 F023–F029](light-frames.jpg)、[收尾 F026–F032](finisher-frames.jpg)：回收順序可看；未聲稱固定延遲幾格 |
| 6. 緩入緩出 | 骨盆高度用平滑分段曲線，取消 v3 輕擊二原本 .48→.49 的跳段 | [輕擊二 F024–F029](light2-frames.jpg)：最大單格回升 .0844→.0449；[收尾 F026→F027](finisher-frames.jpg)：.1910→.0556 |
| 7. 弧線 | 減少輕擊一／收尾手臂中間姿勢，保留最主要出刀；量測右刀尖完整動作的局部軌跡 | [輕擊一 F016–F024](light-frames.jpg) 的 >90° 轉折 4→3，[收尾](finisher-frames.jpg) 3→2；**輕擊二 1→2，未改善**，不能說刀路已全面順滑 |
| 8. 次要動作 | 保留斗笠、刀鞘的 v2 延遲及頸巾，沒有新造一套布料動作 | [輕擊二 F015–F028](light2-frames.jpg)：配件隨新的身體動作回彈；碰撞與穿插未完整解算 |
| 9. 時間與節奏 | v3 三段以遊戲 phase 烘焙；其他十段沿用原播放器取樣；不改招式時間與判定 | [輕擊一 F016–F024](light-frames.jpg)、[輕擊二 F016–F024](light2-frames.jpg)、[收尾 F019–F023](finisher-frames.jpg)；官方最快刀速均落在允許的判定窗 |
| 10. 誇張 | 收尾軀幹修正上限 7°，輕擊 4°；保留原收尾較大轉身與跨步，降低坐姿而非增加位移 | [收尾 F017–F024](finisher-frames.jpg) 對照 [輕擊一 F017–F024](light-frames.jpg)；衝刺距離未改 |
| 11. 扎實形體 | 原幾何、法線、UV、材質、權重、綁定矩陣保留；抬髖時雙腿解算保留原取樣的腳踝錨點 | [輕擊二 F016–F024](light2-frames.jpg)、[收尾 F022–F027](finisher-frames.jpg)；Blender 錨點誤差 ≤1.50e-6，但不等同整段遊戲腳部完全不滑 |
| 12. 吸引力 | 以可辨識的重心、不同揮砍與完整回收評估，不使用分數代替美感 | 三段 F012–F035 全部；此項交 HAO 比較影片，**未代替 HAO 勾選通過** |

## 量測與修正層

| 指標（60 Hz 單段） | v2 | v3 | 解讀 |
|---|---:|---:|---|
| 輕擊二最低骨盆 y | .5062 | .7109 | 低坐姿改善；不是消除全部屈膝 |
| 輕擊二最大單格起身 Δy | .0844 | .0449 | 回升速度較均勻 |
| 收尾 F026→F027 起身 Δy | .1910 | .0556 | 原本的一格突升降低約 71% |
| 輕擊一右刀尖局部路徑長 | 9.5959 | 7.8912 | 路徑縮短；單獨不能證明更好看 |
| 輕擊二右刀尖 >90° 轉折 | 1 | 2 | 弧線仍有缺口，不列改善 |

[完整量測](measurements.json) 可由三個 `*-frames.json` 重算。刀尖先扣除角色 XZ 位移；轉折只計前後相鄰位移都大於 .02 的兩段，統計整個動作含前搖與收招。這是診斷指標，不是替代視覺的驗收門檻。第一輪曾因直接向上抬髖受直腿限制、讓輕擊二起身退步；未採用，數字保留於 [iterations/](iterations/)。第二輪改成在兩腿可到達的範圍內略移重心，再解算大腿／小腿並保留腳踝位置與足部方向。

- [correction-layers.blend](correction-layers.blend)：13 個匯入原始 actions 保留；每段另有 `__retimed_base` 和 `__12_principles_correction` NLA 軌，後者是 COMBINE。只開一組兩軌，關閉 correction 軌即可比較修正貢獻。預設打開 light2；NLA F0–F60 是 normalized preview，實際遊戲速度由招式決定。
- [build.json](build.json)：原始 13 個 Blender action 的曲線雜湊在建置前後相同；程式化修正與匯出，沒有額外手動拖骨但未保存的步驟。
- [verification.json](verification.json)：v3 重匯入 Blender，三段各 61 格的變形矩陣對照 NLA 評估，最大誤差 6.74e-6；其餘十段的 times／values 完全相同，幾何與圖片 payload 完全相同。
- glTF 不支援此 NLA 編輯層，因此交付 GLB 只帶烘焙結果；編輯層保留在 `.blend`。匯出壓實未引用的舊動畫 buffer，不重壓貼圖、不改網格，v3 **3,443,904 bytes，60 骨、18,237 三角形、4 網格**。
- [protected-files.json](protected-files.json)：原版／v2 GLB、FX 程式及素材、testkit、共享遊戲程式、官方 artcheck 對 PR #38 基底逐檔相同。v3 不重複套用舊 `attackPhase`，原版與 v2 路徑保留原行為。

## 驗收與實玩

| 驗證 | 本次結果 |
|---|---|
| 官方一般 | **50／52**：controls 17／17、smoke 5／5、show 10／10、anim 17／17；trace 1／3 |
| 官方低畫質 | **10／10** |
| 官方 trace 已知問題 | F264 冷卻 `-0.0167`／`0`、完美閃避 2／3；依任務排除，仍如實保留紅燈 |
| 刀速時序 | 輕擊一最快 F5、判定 F4–12，1.425；輕擊二 F9、F4–12，1.163；收尾 F9、F7–11，1.759。這裡 F 是官方測試的局部格號 |
| PR #39 隔離機器人 | 48／48 功能檢查，0 錯誤；28 張截圖；828 格記錄＋30 格暖機。排除 model 標籤後，所有逐格遊戲／FX 狀態及鍵盤輸入與 PR #39 原版相同 |
| PR #39 原版-v3 差異 | 28／28 有像素差異，0／28 零差異；是有意修改模型後的差異診斷，**不是 v3 黃金圖回歸通過** |
| 離線單檔 | 新打包檔在 Network offline 下 v3 載入、WASD 位移、J 輕擊、K 翻滾、v3→v2→原版→v3 切換均實測；[UI 截圖](standalone-ui.png)、[回執](runtime-checks.json) |

[官方一般完整輸出](artcheck/v3.txt) · [低畫質完整輸出](artcheck/v3-low.txt) · [一般 JSON](artcheck/report.json) · [低畫質 JSON](artcheck/report-low.json) · [八方向圖](artcheck/show-hero.png)。既有 main 失敗的對照在 PR #38 [原基線記錄](../follow-bones/artcheck/main-trace.txt)，本次沒有再稱為新修正，也沒有改門檻。

初次交付時 PR #39 尚未合併進本分支：從固定 SHA `6f4a767` 取出測試工具與 testkit，在 `/tmp` 的交付程式副本加入測試 hook 和 v3 參數。先產生未審核候選，使用原比較器逐像素對 PR #39 原版圖產生差異。[28 幀全部原版／v3／差異](pr39/index.html) · [完整機器人說明](pr39/README.md)。已打開普攻、煙幕、亂舞差異圖確認：煙幕／亂舞的明顯差異集中在角色配件附近，普攻也包括改過的姿勢與貼刀 FX；沒有宣稱全部 FX 像素不變。

## 未做與限制

- **疾跑、翻滾、亂舞未重做**；十段原資料保留且機器人有走路、翻滾、兩階亂舞覆蓋，但這不表示其動作品質已改善。「衝刺太短」未解決，沒有改移動距離、招式數值或 root motion 規則。
- 輕擊二的弧線指標略退步，收尾預備仍有腕部繞行；這份 PR 維持 draft，需 HAO 看影片決定採用或繼續改。
- 骨盆、腳踝錨點驗證只證明修正相對該時刻原姿勢沒有拉開腳部，不是全域腳掌鎖地或碰撞檢查。完整穿插、刀身對斗笠／身體碰撞未驗。
- 只有固定朝向的三版本逐格比較；八方向的官方圖是 idle，未逐向檢查每一個攻擊。其他速度預設、極端參數及所有技能接招組合未窮舉。
- 正式 artcheck／機器人是 SwiftShader；比較影片與離線操作是 M4 Metal。實體手機、Safari、長時間效能未驗，沒有以畫面上的瞬間 FPS 當效能證明。
- PR #39 尚無已審核的 v3 黃金圖，未宣稱 81／81 零差異回歸。新單檔已實測但沒有覆寫 repo 原有 `play-standalone.html`；需依下方指令另行產出。

## 重產

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/blender/build_principles.py
blender -b --factory-startup --python-exit-code 1 -P tools/blender/verify_principles.py
node game/artcheck/run.js --page 'game/styles/blender/index.html?model=v3&' trace controls smoke show anim --out /tmp/principles-check
node game/artcheck/run.js --page 'game/styles/blender/index.html?model=v3&' --low show --out /tmp/principles-check
node tools/blender/bundle-standalone.cjs /tmp/assassin-v3-standalone.html
```

官方 runner 自行再補 query，故 `--page` 的 v3 網址尾端保留 `&`。這台機器沿用 `NODE_PATH=node_modules` 的既有 Playwright，相依不寫進遊戲。

錄影先用 ego-browser 建立自己的 TaskSpace、在本 repo 開 HTTP server，再設定 `globalThis.principlesCapture={spaceId:實際ID,baseUrl:'http://127.0.0.1:8000',out:'/tmp/assassin-principles-capture'}`，透過 async wrapper 執行 `tools/blender/capture-principles.mjs`。最後用 `uv run --with pillow python tools/blender/principles-media.py /tmp/assassin-principles-capture` 組圖／影片。Blender CLI 與 MCP 都可使用；本次實際走 CLI，未冒稱經 MCP 修改現有使用者場景。

重產初次 PR #39 額外診斷時，須使用初次交付提交 `4d24aff`：`python3 tools/blender/check-pr39-principles.py /tmp/新的隔離目錄`，再以 PR #39 已安裝相依的 `NODE_PATH` 跑 `node tools/blender/compare-pr39-principles.cjs /tmp/新的隔離目錄`。該歷史 adapter 適用合併前的載入順序，現版直接依 [merge-main 驗證流程](merge-main/README.md) 執行；不再改寫 testkit hook，也不建立未審核基準。
