# 墨笠刺客 v4：疾跑、翻滾、亂舞與輕擊二

基於最新 main `8527772e4c3eb56db01fa869b7636dae45f1c0a8`，延續 PR #41 的 NLA 修正層，以 PR #43 預設的 `assassin_inkhat.glb` 為來源，另存 **`assassin_inkhat_v4.glb`**。既有 GLB 全數保留，試玩頁與比較頁的預設仍是 inkhat／standard。

這輪改善的是：疾跑的上身反向擺動、翻滾更早進入收腿翻身、亂舞第三刀後的突升，以及輕擊二收刀多出來的折返。**不是十二項美術品質全部通過**：亂舞仍是完整三刀連播兩次，快速換向和重播接點仍看得到；斗笠遮手、部分刀身遮擋、完整碰撞／穿插尚未解決。最後是否採用，交 HAO 以錄影和試玩判斷。

## 試玩

在 repo 根目錄執行 `python3 -m http.server 8774 --bind 127.0.0.1`：

- 新模型：`http://127.0.0.1:8774/game/styles/blender/index.html?model=inkhat_v4`
- 原墨笠：`http://127.0.0.1:8774/game/styles/blender/index.html?model=inkhat`
- 兩欄比較：`http://127.0.0.1:8774/game/styles/blender/compare.html?columns=2&left=inkhat&right=inkhat_v4`
- 不帶參數仍為 inkhat。原本三欄模式與所有模型／打光選項保留，兩欄各自操作，沒有同步輸入。

WASD 疾跑；K／Shift 翻滾；連按 J 的第二段為輕擊二；按住 J 再放開看亂舞；Q 煙幕、E 影襲、R 奧義保持原操作。頁首「深墨動作 v4」可直接切換，其他 query 參數保留。

## 並排錄影與逐幀圖

| 動作 | inkhat／inkhat_v4 並排錄影 | 逐幀證據 |
|---|---|---|
| 疾跑 | [MP4，12 秒](run-comparison.mp4) | [關鍵格](run-keys.jpg) · [一整個步態循環](run-frames.jpg) · [起跑 F012–035](run-seq-012-035.jpg) · [F036–059](run-seq-036-059.jpg) · [F060–083](run-seq-060-083.jpg) · [F084–107](run-seq-084-107.jpg) · [煞停 F108–123](run-seq-108-123.jpg) |
| 翻滾 | [MP4，6 秒](dodge-comparison.mp4) | [關鍵格](dodge-keys.jpg) · [F012–035 全部連續格](dodge-frames.jpg) |
| 亂舞 | [MP4，12 秒](flurry-comparison.mp4) | [關鍵格](flurry-keys.jpg) · [F072–103 全部連續格](flurry-frames.jpg) · [收招 F096–119](flurry-recover.jpg) |
| 輕擊二 | [MP4，6 秒](light2-comparison.mp4) | [關鍵格](light2-keys.jpg) · [F012–035 全部連續格](light2-frames.jpg) |

影片先原速、再 1/4 慢放。上半部為完整 960×600 遊戲畫面縮至 1/2；下半部為暫藏 FX 的同格角色 2 倍像素放大。只有裁切、縮放、並排、加字，沒有重繪姿勢。以 Ego Lite／Apple M4 Metal 的實際遊戲渲染擷取，非 Blender 示意圖，也非效能測試。

每個版本／每段都重新載入 `verify=1&seed=12345`，由未修改的官方 `ART` 設置 fast 預設及停放敵人，走原遊戲 update／pose／render、60 Hz。疾跑 F012 按 D、F108 放開，從 x=-7 起跑避免場地邊界；翻滾 F012 觸發；輕擊二 F012 指定連段索引 1 後按攻擊、F020 放開；亂舞 F012 按攻擊、F072 放開（二階蓄力，原邏輯會先出普攻）。這是隔離動作比較；真實鍵盤打靶、命中停頓與一／二階亂舞另由正式 bot 覆蓋。

## 十二法則逐條對照

F 是上述遊戲影片的取樣編號，不是 Blender NLA 的格號。每列記錄採用的修正或觀察，不將未做的項目勾為通過。

| 法則 | 本次做法 | 對應幀與判讀 |
|---|---|---|
| 1. 擠壓與伸展 | 亂舞改用較淺的髖膝屈伸；翻滾朝原片已有的收腿姿勢混合；不縮放骨頭 | [亂舞 F078–082、F088–092](flurry-frames.jpg)：最低骨盆 .553→.770；[翻滾 F016–020](dodge-frames.jpg) 收腿較早，仍非完全團身 |
| 2. 預備動作 | 保留疾跑起步混合、翻滾起跳及亂舞原三刀預備；輕擊二前段採既有姿勢關鍵點 | [疾跑 F012–017](run-seq-012-035.jpg)、[翻滾 F012–015](dodge-frames.jpg)、[輕擊二 F013–016](light2-frames.jpg)；沒有延長遊戲前搖 |
| 3. 舞台呈現 | 同鏡頭、尺度、朝向及輸入；同時提供有 FX 與暫藏 FX 的畫面 | [四段影片](#並排錄影與逐幀圖)；翻滾輪廓可辨，斗笠和軀幹遮住手／刀的情況仍有，未宣稱每格清楚 |
| 4. 連續動作／關鍵姿勢 | 匯入原 13 actions；四段各加 source_base 與 COMBINE 修正層，121 個取樣點 | [correction-layers.blend](correction-layers.blend) 可關閉修正層；[輕擊二 F020–029](light2-frames.jpg) 的收刀以姿勢曲線與雙骨 IK 連續過渡 |
| 5. 跟隨與重疊 | 疾跑上臂與前臂使用不同相位的輕量擺動；保留配件跟隨骨彈簧 | [疾跑 F024–047](run-frames.jpg)：前臂相位比上臂落後 .35 rad；[翻滾 F025–032](dodge-frames.jpg) 配件回收仍跟隨身體，未另造布料解算 |
| 6. 緩入緩出 | 亂舞骨盆用平滑分段曲線；輕擊二回收改為彎曲目標路徑 | [亂舞 F080→081、F090→091](flurry-frames.jpg)：最大單格抬升 .332→.051；[輕擊二 F024–029](light2-frames.jpg) 不再突然折回 |
| 7. 弧線 | 輕擊二右刀尖以二次曲線配合肩肘 IK；疾跑調整擺臂，不改足跡 | [輕擊二 F020–029](light2-frames.jpg)：>90° 急轉 2→1，恢復至 v2 的 1 次；亂舞此指標 14→16，**未宣稱亂舞刀路全面改善** |
| 8. 次要動作 | 斗笠、刀鞘、巾尾來源及即時跟隨程式保持原樣，讓它們跟新身體動作反應 | [翻滾 F014–027](dodge-frames.jpg)、[疾跑 F108–123](run-seq-108-123.jpg)；配件角度上限由功能測試檢查，穿插未完整驗證 |
| 9. 時間與節奏 | 翻滾將伸直段較早推進到翻身；亂舞保留原手臂出刀與六次判定對時；其餘遊戲時鐘不動 | [翻滾 F014–019](dodge-frames.jpg)、[亂舞 F075–092](flurry-frames.jpg)；仍在 0.24 秒翻滾及後續 .09 秒回收內播放，不增加無敵時間 |
| 10. 誇張 | 疾跑上身俯仰修正 4°、反向扭轉 4°、上臂 9°、前臂 5°；翻滾上背圓收最多 8° | [疾跑 F032–047](run-frames.jpg)、[翻滾 F016–021](dodge-frames.jpg)；原本前傾稍微收起，擺臂較明確，沒有拉長移動或攻擊距離 |
| 11. 扎實形體 | 網格、權重、法線、UV、綁定、材質和圖片 payload 保留；亂舞抬髖後雙腿 IK 留住原腳踝錨點 | [verification.json](verification.json)；亂舞錨點誤差 ≤8.73e-7。疾跑 root／髖／腿／腳／趾 tracks 逐值相同，**不等同另行解決原有全部腳滑** |
| 12. 吸引力 | 用完整起承轉收、不同招式輪廓和遊戲尺度評估，沒有用分數替代美感 | 四段全部逐幀圖；重量變化更連續是本次觀察，是否比較好看與是否採用由 HAO 決定 |

## 量測、可編輯來源與保護範圍

| 同輸入指標 | inkhat | inkhat_v4 | 範圍與限制 |
|---|---:|---:|---|
| 亂舞最低骨盆 y | .55314 | .77005 | 保留原腳踝位置，減少深蹲後突然站起 |
| 亂舞最大單格抬升 | .33236 | .05089 | 約降低 85%；不代表所有換向都平滑 |
| 輕擊二右刀尖 >90° 急轉 | 2 | 1 | F024 的額外收刀折返消除；F016 預備轉揮出仍保留 |
| 輕擊二局部刀路長 | 9.27908 | 7.20578 | 縮短繞行；長度本身不是美感門檻 |
| 輕擊二最大單格抬升 | .04488 | .04488 | v3 腿部與重心改善保留 |
| 翻滾最大單格抬升（翻滾狀態內） | .19693 | .18448 | 改善幅度小，仍有快速起落 |
| 亂舞右刀尖 >90° 急轉 | 14 | 16 | 仍是高頻三刀連播；此項未改善 |

[measurements.json](measurements.json) 與四個 `*-frames.json` 保留全部可重算的骨頭／刀尖座標、phase 和 GPU。刀尖量測扣除角色 XZ 位移；只計前後位移均大於 .02 的相鄰兩段，統計完整動作包含前搖與收招，沿用 #41 的定義。不同動作的急轉次數不可直接當作美感排名。

另以同次工具重新擷取 [v2 輕擊二參照](light2-v2-reference.json)，實測也是 1 次（F016）；沒有直接採用舊報告數字。[迭代紀錄](iterations.json) 保留未採用候選的 SHA 與量測：只做姿勢插值／四元數曲線仍有 2 次急轉，加入可達範圍內的刀尖 IK 後才降為 1 次。

- [build.json](build.json)：來源及輸出 SHA-256、修改骨頭、原 13 actions 的曲線雜湊。`correction-layers.blend` 中保留匯入的原 actions；每段開一組 `__source_base` 與 `__12_principles_v4`，關掉後者即看同時刻原姿勢。NLA F000–120 為 normalized preview，實際時長由遊戲取樣。
- [verification.json](verification.json)：GLB 重匯入，四段各 121 格與 Blender 修正層對比，最大變形矩陣誤差 6.62e-6；九段非目標動作逐值相同。GLB 不支援 NLA 編輯層，檔內只有烘焙後動作；編輯層在 `.blend`。
- GLB **3,658,228 bytes、60 骨、18,237 三角形、4 網格**；額外三骨來自既有跟隨骨版本。沒有增加網格、骨頭或貼圖。
- [protected-files.json](protected-files.json)：121 個既有檔案對 main 完全相同，包含所有舊 GLB、FX03／04／05 程式和素材、共享遊戲邏輯、character.js、testkit、正式 verifier 與像素基準、官方 artcheck。
- 輕擊二 IK 不伸長手臂；到達限制使刀尖相對理想曲線最大偏差 .06646 單位，報告的是實際遊戲測到的弧線，不宣稱每點精確貼合理想曲線。刀仍由原手骨蒙皮驅動。

## 驗證

最終測試明細與輸出見 [TESTS.md](TESTS.md)。原版像素基準與新模型功能驗證分開；沒有建立或接受 v4 黃金圖，也沒有修改任何門檻。

| 驗證 | 結果 |
|---|---|
| `npm test` | 2／2 |
| 原版 `npm run verify`，一般／低畫質 | 各 81／81，28 張均 0 px |
| inkhat 一般、v4 一般／低畫質功能 bot | 各 53／53；逐格遊戲／FX 狀態與鍵盤輸入一致 |
| v4 官方 controls／smoke／show／anim | 49／49；低畫質 show 10／10 |
| 官方完整 artcheck | **50／52**；trace 兩項仍失敗，未改 inkhat 同樣重現 |
| 原生瀏覽器 UI 與離線操作補查 | **16／17**；390 px 手機寬度撐到 432 px，原墨笠與 v4 相同 |

[兩欄頁截圖](compare-page.png) · [手機截圖](mobile-page.png) · [離線操作截圖](standalone-v4.png) · [UI 明細](ui-checks.json)。實際打開四段連續圖、疾跑起跑／循環／煞停全段、亂舞收招與官方八方向圖檢視；未以量測或關鍵格代替連續動作檢查。

## 衝刺長度：只提建議，沒有改數值

這是遊戲邏輯控制，與 GLB 動作長度不同。`game/styles/shared/game.js` 的 `dashstab.maxL=3.0`，沒有吸附目標時 `lungeD=maxL*.55`，即 1.65；有目標時依距離及身前停點 clamp 到 maxL。實際位移在 `su*.55` 到 `su+ac` 的時間窗積分，還會受場地邊界影響。翻滾距離則由 `dodge.spd`、`.dur` 與衰減式控制，不能靠拉長骨頭動畫解決。

建議另開玩法工單，分開錄「空地滾後突刺」和「距離 2／3／4 單位的目標吸附」；先決定想延長的是空揮前進、鎖敵停點，或翻滾本身，再只調對應參數並回歸可達距離、判定和無敵窗。本次保持所有數值及 root-motion 播放規則。

## 限制與未做

- 新版是動作品質迭代，並非十二條全部改善。亂舞仍有快速多次反向，前段橫向伸直的翻滾姿勢還存在；沒有把它們省略為全通過。
- 輕擊二官方最快刀速在 F2，判定 F4–12；符合官方容許的「前 2 格」邊界，卻不是判定窗內的峰值。弧線修回不等同時序已最佳化，這點保留供審核。
- 官方 trace 在 F264 冷卻 -0.0167／0 與完美閃避 3／2 兩項失敗；本次 v4 與未改 inkhat 的 2400 格 trace 完全相同。手機 390 px 頁面寬度 432 px 的既有溢出也未在這張動畫工單處理。
- 固定朝向的四段完整並排證據，加上官方方向／控制驗收；未逐一窮舉八方向每一段、三種速度與所有技能銜接。真實手機、Safari、長時間效能未驗。
- 沒有完整碰撞、刀身／斗笠／身體穿插解算，也沒有新增世界腳掌鎖地。原有疾跑腳步時序保留，不把「來源足跡不變」說成「所有腳滑已解決」。
- 功能測試記錄 FX 顯示狀態與遊戲軌跡相同，角色姿勢及貼刀效果的像素預期改變；不能說新模型的全部 FX 畫面逐像素不變。
- 現有 `play-standalone.html` 保留；打包器已支援 v4，測試另存 `/tmp/assassin-inkhat-v4-standalone.html`，本 PR 不重複提交大型單檔。

## 重產

```sh
# 預設輸出已存在時明確拒絕，重產請用新的輸出／證據目錄。
blender -b --factory-startup --python-exit-code 1 -P tools/blender/build_principles_v4.py -- --output /tmp/v4-rebuild/assassin_inkhat_v4.glb --evidence /tmp/v4-rebuild/layers
blender -b --factory-startup --python-exit-code 1 -P tools/blender/verify_principles_v4.py -- --output /tmp/v4-rebuild/assassin_inkhat_v4.glb --evidence /tmp/v4-rebuild/layers
npm ci --prefix tools/blender/verify
npm test --prefix tools/blender/verify
npm run verify --prefix tools/blender/verify
npm run verify --prefix tools/blender/verify -- --quality low
python3 -m http.server 8774 --bind 127.0.0.1
# 另一個 shell，輸出目錄須不存在
node tools/blender/check-principles-v4.cjs http://127.0.0.1:8774 tools/blender/verify/out/new-v4-functional
NODE_PATH=tools/blender/verify/node_modules node game/artcheck/run.js --page 'game/styles/blender/index.html?model=inkhat_v4&' trace controls smoke show anim --out /tmp/new-v4-artcheck
NODE_PATH=tools/blender/verify/node_modules node game/artcheck/run.js --page 'game/styles/blender/index.html?model=inkhat_v4&' --low show --out /tmp/new-v4-artcheck
node tools/blender/bundle-standalone.cjs /tmp/new-v4-standalone.html
```

錄影使用 ego-browser 的同一個 TaskSpace，設定 `globalThis.principlesV4={spaceId,baseUrl:'http://127.0.0.1:8774',out:'/tmp/new-v4-capture'}` 後，以 async wrapper 執行 `tools/blender/capture-principles-v4.mjs`。以 `uv run --with pillow python tools/blender/principles-v4-media.py /tmp/new-v4-capture /tmp/new-v4-media` 組合影片／逐幀圖。候選檔只存在忽略的 `tools/blender/verify/out/`，正式證據從無重導的正式網址重新擷取；建置實際走 Blender CLI，沒有聲稱修改使用者的 live MCP 場景。
