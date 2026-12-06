# 劍仙 X1 定版動畫接入

本頁保留 v2 接入時的驗收。後續 `?hero=xian` 已改用新增 merge 動作的 v3；Q、R、J 特效與最新證據見 [技能實裝 v3](../skills-integration/README.md)。

本輪接入獨立的 `xian_x1_v2.glb` 與已通過的 R5／R6／R7 八段動作。原本 `xian_x1.glb`、刺客資產與共用玩法程式均保留。工作分支 `qw123opl/xian-x1-anim` 以 `qw123opl/xian-x1-model` 為 base；建分支時已合入最新 main（`8e49f5a` 已在 base 歷史內，merge 回報 already up to date）。

審片修正已移除蓄力放開時的白色矩形，補齊與刺客一致的材質色彩編碼，並確認正面白袍。上方兩支影片與操作截圖均已更新；[修正說明](visual-fix/README.md)、[手部與白袍前後對照](visual-fix/front-comparison.png)、[白矩形前後對照](visual-fix/release-comparison.png)、[遊戲內正面白袍](visual-fix/after/white-robe-front.png)。

## 試玩與證據

repo 根目錄執行 `python3 -m http.server 8771 --bind 127.0.0.1`。

- [預設御風滑行，速度 6.6](http://127.0.0.1:8771/game/styles/blender/index.html?hero=xian)
- [低速比較，速度 0.55、距離鎖相位](http://127.0.0.1:8771/game/styles/blender/index.html?hero=xian&xianspeed=0.55)
- [實際遊戲大小 960×600 錄影](gameplay-actual-960.mp4)／[放大審看版 1440×900](gameplay-review-1440.mp4)／[畫面總覽](gameplay-overview.jpg)
- [逐幀狀態與按鍵章節](recording-trace.json)：約 30 秒，依序待機、WASD 繞行、J→J、按住 J 放開、E→E、R、K。兩支影片來自同一次 canvas 錄製，放大版僅像素縮放，沒有重渲染。

錄影使用真實鍵盤事件及正常 requestAnimationFrame 遊戲迴圈；ART 僅設置 960×600 的空場、滿氣與無敵方便看動作，敵人暫設死亡且延後重生。沒有用動畫 preview 冒充遊戲操作。原遊戲鏡頭、場地、位移與技能程式照常執行。錄影角色約 80～90 px 高；不是額外放大角色的專用鏡頭。

| 操作 | 動畫與判定 |
|---|---|
| 待機 | `idle`，4 秒循環 |
| WASD | 預設 `walk_glide`，1.4 秒兩步；低速比較使用 `walk` |
| J 點按 | 放開按鍵送入原有連段 buffer；第一下 `point`，第二下 `sweep`，第三下 `point` |
| 按住 J | 0.25 秒後進入 `charge_enter`，接 `charge_loop`；持續至少 0.4 秒再放開，播 `charge_exit` 後接 `point`，保留原劍氣／御劍陣傷害 |
| E 出劍 | `point` 的 0.4 秒出手點啟動原御劍狀態 |
| E 召回 | `recall`，由當下飛劍位置減速接回身側，再回背後 |
| R 劍雨 | `rain`，0.53 秒高舉過頂時才啟動劍雨；30 Hz 檢查實測 0.533 秒，真實錄影 0.533 秒 |
| K 瞬步 | `brush`，保留原本 3.8 單位瞬步與無敵／冷卻規則 |
| Q 身劍合一 | 沿用原實作與判定，沒有新增專屬動畫；未出劍時 4.4 單位位移有驗證 |

## 御風滑行比較開關

依協調者指示，**預設移速保留 6.6**，沒有擅自降到 0.55。原慢走兩步約 0.734 世界單位／1.4 秒，無明顯滑步對應約 0.524 單位／秒，無法同時以從容步頻追上 6.6。

`?xianspeed=<數值>` 僅作用於劍仙；預設 6.6，有效範圍 0.1～12，無效值回預設。速度 ≤0.7 時按實際位移／0.734 推進相位，停止就不推進，瞬移重設相位。速度 >0.7 時固定從容節奏，最多加速至 1.3 倍，角色額外懸浮 0.04 單位；`walk_glide` 在原慢走布骨上烘焙披風 9°、髮尾 5°、袍片 3° 的後拖偏置。這是供 HAO 比較的御風方案，並未宣稱 6.6 下足底接地無滑動。

## 資產與布料

[匯出來源與 SHA-256](build.json)／[GLB 結構驗證](asset-validation.json)。來源均位於本機 `docs/xian-art/pose-review/work/`，沒有覆寫來源存檔；新工作檔留在 `work/game-export-v2/xian_x1_v2.blend`，不入版控。

| Clip | 已通過的來源 | GLB 秒數 |
|---|---|---:|
| idle / walk | R5 `idle.blend` / `walk.blend` | 4.0 / 1.4 |
| point | R5 `thrust-ground.blend`，移除審圖用 −65° 全局轉向 | 2.0 |
| sweep | R6 `sweep-v3.blend` | 2.2 |
| rain | R7 `rain.blend` | 1.5 |
| recall | R6 `recall-v3.blend`，取 0.3～2.3 秒，移除展示用的先出劍段 | 2.0 |
| brush | R6 `dodge.blend` | 1.8 |
| charge_enter / loop / exit | R6 `charge-cover.blend`、`charge-loop-cover.blend` | 0.3 / 2.0 / 0.3 |
| walk_glide | walk 加上烘焙後拖偏置 | 1.4 |

單次 clip 保留完整布料餘韻，行動時間較短：point 0.8 秒、sweep 1.0 秒、rain 1.3 秒、recall 0.8 秒、brush 0.6 秒；之後可以移動中斷餘韻。布料沿用已定版的 **240 Hz 彈簧模擬烘焙結果**，以來源 30 fps keyframes 匯出，執行期僅播放與 0.09 秒交叉淡化，沒有再疊彈簧。

模型 **18,999 三角形、91 joints、13 材質 primitives／單次模型 draw calls、7,419,000 bytes**；另有柔和飛劍光暈 1 draw call／2 三角形。原手部 4,195 頂點／8,308 三角形與權重保留，其他身體和衣片降面；布片每片保留跟隨骨。未增加 Tripo 生成。

飛劍保留在動畫模型內。舊 `SW.mesh`、飛劍與劍氣 projectile 的盒狀代理顯示關閉，判定狀態仍運作；E 出劍在 0.4～0.55 秒過渡到原御劍位置，召回前 0.48 秒從遠處接回動畫。R／蓄力使用動畫自身的高處／胸前位置。主飛劍配邊緣 alpha 為 0、opacity 0.3、不寫深度的徑向光暈；劍雨落下光條仍沿用原實作。

本輪劍仙專屬點出與橫劃的接觸時間調整為 0.4／0.43 秒，連段窗口為 0.68／0.85 秒；取消這兩招舊近戰前衝（`maxL:0`），以符合定版的站穩御劍。傷害、射程、御劍位置判定、Q 與 K 位移未改；其他角色不載入此轉接層。

## 驗證、自評與界線

- [npm test](npm-test.log)：8／8。
- 資產驗證：72／72，所有原有 GLB 與 base 位元一致；四個循環首尾最大差值 <0.000001。
- [Runtime 檢查](runtime-checks.json)：21／21，包含實際輸入流程、單劍、連段、蓄力、E、R 峰值前不下雨、K 位移、Q、傷害時點、隱藏劍氣仍能命中、角色切換、全 clip 有限矩陣及低速距離相位；零頁面錯誤。低速實測相位與距離公式差值 0。
- [刺客四組正式回歸](verify/README.md)：original／inkhat × normal／low，各 82／82，合計 112 張全為 0 px。這些基準只證明原角色畫面未退步，不等同於劍仙美術審核。
- [效能取樣](performance.json)：新增光暈後重新量測，Apple M4 Metal，960×600，空場持續移動，暖機後分別 12 秒，沒有同時錄影或跑驗證。normal 59.999 FPS，p95 18.3 ms，整場 composer 40 calls／24,979 tris；low 60.000 FPS，p95 18.4 ms，26 calls／24,918 tris。整場數值受當下可見場景影響，非手機、滿場戰鬥或長時間壓力測試。

已逐張打開實際遊戲截圖與總覽，並確認點出峰值的劍身與伸臂方向一致；八段姿勢與布料餘韻接入，御風時可見袍片與披風拖後。遊戲小尺寸下手指細節仍有限，快速特效會遮住部分手勢；Q 仍沒有定版專屬動畫。未驗 Safari／真實手機、完整布對布碰撞、所有技能被受擊打斷的組合；劍雨光條美術保留。空場錄影與數值驗證不代表滿場戰鬥的視覺驗收。

初次整合為 `d477ad3`，材質與白矩形修正為 `4b161fa`。正式驗證在修正提交前的相同工作樹執行，raw report 的 `commit` 因而可能記錄舊 HEAD；四組每份報告的 60 個來源 SHA-256 均與交付檔案逐項核對，詳見 [provenance](provenance.json)。

## 重現

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python tools/blender/export_xian_v2.py -- docs/xian-art/pose-review/work /tmp/xian-v2-fresh-export
python3 tools/blender/verify_xian_v2.py /tmp/xian-v2-asset.json
cd tools/blender/verify
npm ci --ignore-scripts
npm test
npm run verify -- --out /tmp/xian-v2-fresh-verify
```

瀏覽器工具腳本：`check_xian_v2.mjs`、`record_xian_v2.mjs`、`sample_xian_v2.mjs`；以 ego-browser 同一 TaskSpace 執行，設定 `globalThis.xianV2={spaceId,out,baseUrl}`，所有檔案路徑需絕對路徑。錄影 `.webm` 留本機，版控保存 MP4、截圖、報告與程式；沒有加入 `.blend`。
