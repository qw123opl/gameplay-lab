# 劍仙技能實裝 v3

依 [定案設計 adb271e](https://github.com/qw123opl/gameplay-lab-v1/tree/adb271e300227a0d5b169290cd6d3cacc76d633a/docs/xian-art/skills-design/v2) 接入 Q、R 與 J 青墨特效。劍雨分化在各目標上方，錯開高度、斜度與落下時間；三種筆畫都有重起筆、尖收筆、飛白與墨點，青色只留中脊。這是實裝自評與機器驗收，尚未宣稱 HAO 已審過本輪動畫。

**PR #50 審片修正：** 命中改成全白一格、次格僅切向半身以 53% 混合提亮，同靶至少有六格原色；Q／前點／橫劃加強收尖與斷續飛白。下方遊戲影片與定格已更新為本輪，另看 [修正證據與前後對照](review-fix/README.md)。

試玩 `game/styles/blender/index.html?hero=xian`；同一路徑加 `&xianfx=0` 切回原特效與原 Q 表現。兩版都讀新資產，既有 11 段動作與 v2 模型資料保持一致。WASD 御風滑行、短按 J 前點、接按 J 橫劃、Q 合一、E 放劍後 Q 遠端合一、R 劍雨。

## 實際操作與關鍵格

[遊戲原尺寸 960×600／60 fps](gameplay-actual-960.mp4) · [放大檢視 1440×900／60 fps](gameplay-review-1440.mp4) · [章節時間](chapters.json)。依序 Q、R、前點、橫劃，各三次真實鍵盤操作；五隻高血量石魈保留傷害、擊退與受擊停頓，僅在每次開始前重置站位並停用主動攻擊。沒有用預覽模式代替遊戲錄影。[輸入與影格軌跡：Q](q-recording.json)／[R](rain-recording.json)／[前點](point-recording.json)／[橫劃](sweep-recording.json)。

| 技能 | 判定時鐘的定格圖 | 操作影片連續逐格 |
|---|---|---|
| Q 身劍合一 | [六格＋面積](q-frames.jpg) | [24 格](q-motion.jpg) |
| R 劍雨 | [八格＋面積](rain-frames.jpg) | [24 格](rain-motion.jpg) |
| J 前點 | [三格＋面積](point-frames.jpg) | [20 格](point-motion.jpg) |
| J 橫劃 | [三格＋面積](sweep-frames.jpg) | [24 格](sweep-motion.jpg) |

每張定格的 [原尺寸 PNG](frames/) 均為實際紙墨場地與 45° 遊戲鏡頭。另附 [完整 merge 動作：原速＋半速](merge-clip-review.mp4) 與 [放大關鍵格](merge-clip-frames.jpg)，此片明確使用 GLB 動作預覽，供看眉心劍指與布料，不充當實際操作證據。

## 動作與判定對應

| 招式 | 保留的遊戲邏輯 | 新視覺時間軸 |
|---|---|---|
| Q | 執行技能當格位移與命中；無劍在外時前進 4.4，劍在外時到劍的位置；無新增前搖或鎖定 | 起點 Q01 眉心劍指殘像 0.35 秒，青墨路徑 0.48 秒；終點 0.12 秒現身，接袖、披風餘韻 |
| R | 升劍 0.53 秒後啟動原 2.6 秒劍雨；每 0.1 秒請求一落劍，0.14 秒命中半徑 1.3；末段半徑 5.5 | 起手預兆圈；8 把分散蓄勢劍影，另跟隨實際下降中的劍（通常 1–2 把）；每個真實落點有墨花與墨圈，最後收束墨環 |
| J 前點 | 0.40 秒接觸，0.80 秒行動結束；原傷害與扇形範圍 | 從劍指前疾出的單一直筆，飛劍沿中脊；接觸才生筆畫與命中墨花，0.28 秒退去 |
| J 橫劃 | 0.43 秒接觸，1.00 秒行動結束 | 寬扁單筆大弧，橫向半徑 2.4，起筆重、尾端分成墨點；弧線中心仍落在原 3.1／1 rad 判定扇內 |

Q 的完整 clip 為 1.60 秒，關鍵時刻為待機 0、Q01 0.10、Q02 0.16、Q03 0.22、Q04 0.30、Q05 0.42、Q06 0.92、回待機 1.30–1.60。因玩法要求當格位移，遊戲真人從 **clip 0.22 秒**進入；前面的眉心起手保留於完整動畫與起點殘像。移動可在收勢後中斷餘韻，不用動畫延遲操作。

布料用 **240 Hz 角彈簧積分、60 fps 烘焙**；袖、披風、髮尾阻尼沿用 R5，袍片近端保持約束，末端有延遲，最後平滑接回待機。執行期沒有第二套布料彈簧。新 `xian_x1_v3.glb` 為 7,552,336 bytes，仍是 18,999 三角形／91 joints／13 primitives；只附加 merge 軌道，原 v2 不覆寫。[來源與參數](build.json) · [288 項資產檢查](asset-validation.json)。

劍雨的 8 把上空劍影是分化蓄勢，不生成額外傷害；下降與墨花由原 `RAIN.drops`／`hitCircle` 事件驅動。固定 60 Hz 測試實際產生 23 次落地，保留原浮點排程；真實 rAF 次數可略異。大圈表示最後 5.5 半徑收束，每把劍另有 1.3 半徑落點圈，沒有把原本 10 單位選靶範圍縮小。蓄力 wave 的碰撞代理保留，新墨弧沿原投射物移動。

## 分層、色票與預算

墨形 `#0E2023`、薄墨 `#174040`、青脊 `#7DD6C4`，實際顯色再經共同紙墨調色。筆形用不均勻寬度的帶狀面片；貼圖 alpha 留出飛白，青脊另用約 0.052 單位細帶。Q 殘像採模型實際 Q01 的八向剪影；劍影、墨花、墨點共用圖集。沒有暗紅、十字斬或密集短刀痕，與刺客的短促紅黑斬擊分開。

全部新特效共 **1 張 1024² RGBA 圖集、35,001 bytes、約 4 MiB GPU 紋理**，無 mipmap；**1 個幾何批次／1 次 draw call**，預配 1,536 面片／3,072 三角形。命中池 24、Q 路徑池 4、落劍池 8；池滿覆用最早退場的記錄，測試未發生面片溢位。Q 單路徑約 75 面片，單靶前點約 75、橫劃約 95；劍雨抽樣最多 392，重疊連放實測峰值見下表。省電保留 8 把分化、全部真實落點與青脊，減少筆畫分段和墨點；原主劍柔光另計。半身閃白每靶預建一份材質、替換原身體 draw，不新增幾何、貼圖或呼叫。

## 份量與效能

面積採同格開關新特效的 RGB 差值和 >24，重繪差值 >6 算雜訊；主角分母為同鏡頭、同姿勢、不透明且暫時移除石魈遮擋的輪廓，避免 Q 消失或敵人遮住主角時把倍數放大。只在分母遮罩移除敵人，特效面積與展示圖維持原場景。另保留可見／受遮擋分母；五靶 R 曾因主角剩 664 px 得到 21.57×，不是正確的整個主角份量。五靶定格全部重繪雜訊為 0。[各格量測](readability.json)；另以 60 Hz 逐格掃描完整作用期間，保留每一格與峰值原圖：[全影格掃描](footprints/summary.json)。

| 場景 | 逐格最大面積／主角 | 當格對比 | 峰值影格 |
|---|---:|---:|---|
| Q／五靶 | 2.451× | 2.918:1 | [F005](footprints/q-full.png) |
| J 前點／五靶 | 2.140× | 2.526:1 | [F039](footprints/point-full.png) |
| J 橫劃／五靶 | 3.426× | 2.718:1 | [F040](footprints/sweep-full.png) |
| R／五靶 | 5.398× | 2.791:1 | [F201](footprints/rain-five-full.png) |
| R／單靶 | 5.361× | 2.884:1 | [F194](footprints/rain-single-full.png) |


劍雨同時在多個敵人周圍留痕，五靶總面積應與單靶分開讀；不能把整個範圍的墨環、劍影與多個落點，當成一把劍的粗細。原生影片與 PNG 是美術判斷依據，面積數字不代替看片。

Apple M4／ANGLE Metal、960×600、DPR 1；各模式先暖機兩輪，再測十輪，每輪 R、J 前點、J 橫劃、Q。測量時沒有錄影或官方驗收瀏覽器。表中幾何／貼圖是整場 `renderer.info.memory`；draw calls 含五靶、陰影與後製，並非新特效本身的呼叫數。[原始資料](performance/)。

| 模式 | FPS | P50／P95／最慢 ms | >25 ms | 整場峰值 calls／tris | 幾何／貼圖 | 新 FX 峰值 tris |
|---|---:|---:|---:|---:|---:|---:|
| ink-normal | 60.003 | 16.7／18.2／18.7 | 0 | 139／36939 | 71／45 | 1088 |
| ink-low | 59.998 | 16.7／18.3／18.7 | 0 | 132／36830 | 71／34 | 608 |
| legacy-normal | 60.002 | 16.7／18.3／18.7 | 0 | 229／37505 | 78／44 | 0 |
| legacy-low | 60.000 | 16.7／18.3／18.8 | 0 | 216／37310 | 78／33 | 0 |


四組十輪的幾何／貼圖數各自固定，新版池溢位 0；新特效只新增一張圖集，隱藏的八個舊光條不再上傳繪製。FPS 是此 Mac 的量測，不外推手機。

## 驗收與自評

- [npm test](npm-test.log)：12／12。新增檢查涵蓋弧線判定範圍、粗細收筆、劍雨錯位和不消耗玩法亂數。
- [閃白專項](review-fix/flash-check.json)：10／10；單次、慢動作、連續 24 次重疊落劍、完整單靶劍雨皆不超過一格全白；第二格有半身材質，第三格回原色。
- [新舊回歸](runtime-report.json)：15／15；六種場景共 715 格的座標、血量、氣、冷卻、飛劍、投射物與劍雨落點逐格一致，頁面錯誤 0。單靶另跑同組，結果亦一致。
- [既有劍仙動作相容](v2-compatibility.json)：前輪 21／21，含蓄力、御劍、召回、R 頂點、滑行與全 clip 有限矩陣；本輪 GLB 和動作控制器未變，已核對資產雜湊，另重跑本輪 715 格玩法對照。
- [刺客官方四組回歸](verify/report.json)：original／inkhat × normal／low，合計 **328／328、112 張圖 0 px**。官方圖像回歸使用 SwiftShader；上面的效能與操作錄影另用 Apple M4 Metal，沒有混為原生 GPU 效能證據。沒有改刺客、共享玩法、其他角色或驗收門檻。[來源雜湊逐項比對](verify/source-match.json)。
- 已看遊戲大小及逐格圖：劍指仍是動作起點，人物穩、沒有跑步或手持揮劍；布料有延遲；筆形有飛白與收尖；劍雨沒有整齊頂排；場地維持實際紙墨底色。主劍與命中墨花會短暫遮到部分手部，90 px 人物的兩指細節仍須看放大格。
- 未驗 Safari／真實手機，未做完整布對布碰撞。正式美術接受仍留給 HAO；PR 保持 draft，不自行合併。

## 重現與來源

[交付來源](provenance.json)。本輪工作檔、原始遮罩、影片與官方完整 112 格原圖／差分留在 `evidence/xian-skills-fix/`，不入版控；本目錄附四份完整驗收 JSON 與每組一張原圖／差分樣本。動畫 `.blend` 沿用 `evidence/xian-skills-runtime/build-v3/xian_x1_v3.blend`，六張設計來源在 `evidence/xian-skills-v2/q01.blend`～`q06.blend`。

```sh
python3 -m http.server 8766 --bind 127.0.0.1
python3 tools/blender/verify_xian_v3.py game/styles/blender/assets/xian_x1_v3.glb /tmp/xian-v3-check.json
cd tools/blender/verify
npm ci
npm test
npm run verify -- --out /tmp/xian-skills-fresh-verify
```

Blender 建置用 `tools/blender/build_xian_v3.py`，只附加新動畫資料到 v2；圖集由 `render_xian_merge_ghosts.py` 與 `build_xian_fx_atlas.py` 產生。瀏覽器取證工具為 `check_xian_skills.mjs`、`check_xian_flash.mjs`、`record_xian_skills.mjs`、`scan_xian_skills.mjs`、`sample_xian_skills.mjs`，檔頭列有 ego-browser 的參數入口；Python 影像依賴以 `uv run --with pillow` 執行。
