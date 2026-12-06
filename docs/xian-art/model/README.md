# X1 青嶺單披：長袍、跟隨布片與雙指御劍修整

第二輪已恢復前後分片長袍，重建膚色手指與深青袖口，加入雙指劍訣、青色發光飛劍，並加大披風擺幅與分節延遲。PR #48 保持 draft：疾跑與翻滾穿插已改善，**翻滾倒立時仍有袍片折角與局部交疊，不能視為布料美術定稿或全部動作無穿插**。

## 怎麼試玩

在 repo 根目錄執行 `python3 -m http.server 8767 --bind 127.0.0.1`，開啟 <http://127.0.0.1:8767/game/styles/blender/index.html?hero=xian>。

- WASD 移動、J 普攻／按住蓄力、K 瞬步、E 御劍／召回、Q 身劍合一、R 劍雨。
- 平時青色飛劍在身側懸浮；E 出劍同步雙指劍訣，劍在外時 J 遙控攻擊也用劍訣。蓄力施法及站立劍雨使用劍訣姿勢。
- 上方可切回刺客。入口未帶 `hero=xian` 時，維持既有模型與載入流程；從一般頁直接選劍仙仍是舊代理外觀，請使用上述入口。
- 劍仙的 K 仍是瞬步；`dodge.mp4` 是 UAL Roll 的獨立模型檢視，並非把現行玩法改成翻滾。`play.mp4` 是實際戰鬥輸入。

## 這輪改了什麼

- **長袍與權重**：在 Body 內加入前後、左右四片長袍，覆蓋大腿至小腿上段；以髖部為主、腿部少量牽引，跨步時左右分開。重建手掌和逐節手指，對應 UAL 手指骨；手部使用自然膚色，袖口使用深青材質。袖片縮回前臂範圍並加入向下懸垂，減少抬手橫穿胸前。
- **披風與避讓**：披風增加網格密度、體積和摺線；十根跟隨骨採彈簧及分節相位，披風、髮尾、袖片根部混合重力方向。疾跑取樣中 Cape1 的 x 擺幅由 0.033 增至 0.215 rad，Cape1／2／3 峰值依序在 1.37／1.63／1.87 秒，後段延遲可辨識。這是固定相位檢視的比較，非物理布料量測。
- **雙指御劍與發光**：以 CC0 施法來源為底，另烘焙抬腕、食中指伸直、其餘手指彎曲的 `jianjue`；`cast` 與 `spell_idle` 同樣修整手勢。飛劍採青色 emissive 劍身、深青劍柄及透明漸層光暈。
- **布片碰撞界線**：逐頂點投影至動態軀幹、頭、手臂與腿部膠囊外，再反算蒙皮座標；披風下緣另留外層間距。這能降低穿插，**沒有布對布、自碰撞或完整三角形碰撞**，所以數值通過不代表所有可見交疊已清除。

## 畫面證據

八方向對照圖的**左半為修前，右半為修後**；方向與相機設定相同。合圖僅裁切並排，沒有重繪或修圖。

| 證據 | 內容 |
|---|---|
| [normal 前後八方向](refine-v5/before-after-normal.jpg)／[low 前後八方向](refine-v5/before-after-low.jpg) | 長袍、膚色手部、袖口及青色飛劍對照。 |
| [修後 normal](refine-v5/normal-eight.jpg)／[修後 low](refine-v5/low-eight.jpg) | 各八個方向。 |
| [疾跑背面錄影](refine-v5/run.mp4)／[逐幀](refine-v5/run-frames.jpg) | 披風分節擺動；[完整跟隨角度](refine-v5/run/frames.json)。 |
| [疾跑正面錄影](refine-v5/run_front.mp4)／[逐幀](refine-v5/run_front-frames.jpg) | 長袍遮腿與跨步分片。 |
| [翻滾背面錄影](refine-v5/dodge.mp4)／[逐幀](refine-v5/dodge-frames.jpg) | 披風起落及倒立時的剩餘折角。 |
| [翻滾正面錄影](refine-v5/dodge_front.mp4)／[逐幀](refine-v5/dodge_front-frames.jpg) | 袍片分開；局部交疊仍可見。 |
| [雙指劍訣錄影](refine-v5/jianjue.mp4)／[逐幀](refine-v5/jianjue-frames.jpg)／[手勢特寫](refine-v5/gesture-close.png) | 抬手比劍訣、飛劍離身；特寫可辨認食中指伸直。 |
| [劍類攻擊](refine-v5/attack.mp4)／[逐幀](refine-v5/attack-frames.jpg) | UAL 劍類來源動作搭配離手飛劍。 |
| [實際操作](refine-v5/play.mp4)／[輸入與狀態](refine-v5/capture.json) | 移動、普攻、瞬步、E 御劍，150 幀；無 ART 頁面錯誤。 |
| [第一輪原始證據](capture-release/) | 修前影片、八方向與逐幀資料持續保留。 |

已實際開啟檢視八方向、正背逐幀圖與手勢特寫。影片由相同原始 PNG 轉碼；原始逐幀 PNG 留在本機 `refine-v5/{clip}/`，Git 保存影片、合圖與完整逐幀 JSON。

## 來源、花費與資產

- [構造定稿 v2](../character-design/final/x1-construction-v2.png)、[Tripo 身體輸入](../character-design/tripo-inputs/x1-body-front.png)、[原始 Tripo GLB](../character-design/tripo-inputs/x1-body-raw.glb)。
- 前輪以 Tripo H3.1 生成一次身體；本輪未重生成。具體報價、扣點與帳戶餘額不在此記錄。沒有聲稱取得 API 計費明細。
- Tripo 身體在 Blender 降面，另建手指及長袍；Cape、HairTail、SleevePanels、FlyingSword 為本機建模，不是宣稱從 Tripo 一體網格乾淨切出。
- 輸出 `game/styles/blender/assets/xian_x1.glb`：五物件、九個材質 primitive、19,639 三角面、63 joints（UAL 53＋披風 3＋髮尾 3＋雙袖各 2），八段動畫。原有刺客及其他 GLB 均維持原始位元內容。
- `idle ← Idle_Loop`、`sword_idle ← Sword_Idle`、`run ← Sprint_Loop`、`dodge ← Roll`、`attack ← Sword_Attack`、`cast/jianjue ← Spell_Simple_Shoot`、`spell_idle ← Spell_Simple_Idle_Loop`；來源為 [UAL1 CC0](../../../tools/blender/anim_sources/UAL1_License.txt)，劍訣另加本機姿勢修整。
- [建模入口](../../../tools/blender/build_xian.py)、[本輪幾何與手勢](../../../tools/blender/refine_xian.py)、[Blender 工作檔](refine-build-5/xian_x1.blend)、[inventory](refine-build-5/build.json)、[資產檢查](asset-validation-refine-v5.json)。第一輪工作檔及各迭代仍保留。

## 驗收與限制

本輪程式／資產提交 `62f97bb`；[npm test](npm-test-refine.log) 4/4 通過，資產檢查 36/36 通過。[正式回歸](verify-refine/README.md) original／inkhat × normal／low 四組各 82/82、每組 28 張 0 px，合計 112 張；逐檔來源 SHA-256 已核對，[版本與證據索引](refine-provenance.json)記錄交付檔案。後續提交只補證據與報告。

[Runtime 驗證](runtime-checks-refine-v5.json)七段動作各 120 個相位皆為有限值，最大膠囊侵入殘差小於 0.0001 場景單位；雙指伸直／其餘彎曲、E 出劍、R 劍雨、瞬移重設與角色切換均通過，沒有 ART 頁面錯誤。這個數字只檢查選定頂點與近似膠囊，未涵蓋布對布交疊；報告中的 pose 耗時是在共用 mini 上取樣，與正式回歸並行，不作 FPS 或效能基準。

機器驗收與美術驗收分開：本輪改善了主要問題，但翻滾倒立時袍片仍有局部交疊、折角，膠囊近似也無法保證手指、袍片與披風完全不相交。未驗真實手機 GPU／Safari、全招式布對布碰撞與足底滑動，未重新打包離線單檔。PR 保持 draft，未自行合併。

## 重現

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b -t 2 --python-exit-code 1 -P tools/blender/build_xian.py -- /tmp/xian-new-build
python3 tools/blender/verify_xian.py /tmp/xian-asset-report.json
cd tools/blender/verify
npm ci --ignore-scripts
npm test
npm run verify -- --out /tmp/xian-new-verify
```

建模及正式驗收使用不存在的輸出目錄，不自動覆寫現有資產。使用 ego-browser 的同一 TaskSpace 執行 `capture-xian.mjs`（`globalThis.xianCapture={spaceId,out,baseUrl}`）及 `check-xian.mjs`（`globalThis.xianCheck={spaceId,out}`）；後者將結果寫到 `out` 指定的 JSON 路徑。影片以 `python3 tools/blender/xian_media.py <capture-dir>` 合成。
