# 刺客畫面回歸與機器人

只在這個資料夾安裝測試相依，遊戲仍可直接由 HTTP 開啟，不需要 npm 或建置。

```sh
cd tools/blender/verify
npm ci
npx playwright install chromium
npm test
npm run verify
```

`verify` 預設依序比對 **original／inkhat × normal／low** 四個組合，每組開全新 Chromium，跑實際鍵盤輸入並逐格截圖。original 明確指定 `model=original&shading=standard`，保留 #39 的原版基準；inkhat 不帶 `model` 或 `shading`，直接驗證試玩頁預設確實載入 `assassin_inkhat.glb` 與 standard 打光。實際頁面參數及載入狀態記在各組 `report.json` 的 `page`／`appearance`。

輸出位於 `out/<時間>-suite/`，根目錄 `report.md`／`report.json` 彙整四組結果；每個 `<model>-<quality>/` 子目錄的 `report.html` 可並排看基準／目前／紅色差異，`report.md` 和 `report.json` 記錄評分表、環境、程式／資產 SHA-256，`trace.json` 與 `inputs.json` 記錄狀態及輸入。四組各 28 幀全部 0 px、功能與重播檢查皆通過才會成功。任何像素差異、空白畫布、動作未完成、錯誤、缺少基準或 skipped 都回傳非零結束碼。沒有鬆綁門檻、容差百分比或自動更新基準。

```sh
# 使用新的輸出資料夾；現有資料夾會被拒絕，不會混入舊結果
npm run verify -- --out out/my-run
# 只驗兩種模型的低畫質
npm run verify -- --quality low
# 只驗 inkhat 的兩種畫質，或再限縮單一組合
npm run verify -- --model inkhat
npm run verify -- --model original --quality normal
# v2／v3／baked 缺模型時明確寫 skipped；存在時必須有獨立基準才可通過
npm run verify -- --model v2
npm run verify -- --model v3
npm run verify -- --model baked
```

基準只會在明確要求時建立，且不允許覆寫。**之後改預設畫面或更換基準，必須先取得 HAO 同意**；不可用更新基準消除尚未核准的回歸。先在新的候選資料夾產生一般／低畫質基準，保留舊版、產出 28 幀總覽與差異，打開所有關鍵幀供 HAO 審查，再依核准範圍採用。一般驗收不接受「截圖不存在就當通過」。

```sh
# normal 範例；low 也必須使用另一個新候選目錄，完整重做
npm run baseline -- --model inkhat --quality normal --baseline out/proposed-inkhat-normal
npm run verify -- --model inkhat --quality normal --baseline out/proposed-inkhat-normal --out out/proposed-replay-1
npm run verify -- --model inkhat --quality normal --baseline out/proposed-inkhat-normal --out out/proposed-replay-2
```

首建預設位置是 `docs/assassin-art/styles/blender/verify/baselines/<model>-<quality>/`。`baseline` 是單組工具，務必明確指定模型與畫質；`verify --baseline` 也要求單一 `--model` 與 `--quality`，避免四組共用錯誤基準。兩次重播皆比對同一組獨立建立的基準，還會比對完整逐格狀態與鍵盤輸入雜湊。HAO 核准採用後，再連跑兩次無篩選的 `npm run verify`，確認四組仍全部 0 px，並把證據連同核准記錄放進 PR。原版基準不可隨 inkhat 更新。請使用 manifest 記錄的 OS、架構、Chromium、Playwright 與 SwiftShader；不同環境應建立另一組基準，不可將跨 GPU 漂移當作美術問題。

`?verify=1&seed=12345` 使 `testkit.js` 在遊戲初始化前安裝固定亂數與時鐘，並保留 `__manual`；載入完成後，`TESTKIT.prepare()` 建立一次練習場，`TESTKIT.step(n)` 只以 1/60 秒更新並繪製，`TESTKIT.snapshot()` 只讀取狀態。同一頁不可再次 prepare，必須 reload，確保閉包內特效亂數及動畫混合也重置。未使用 `verify=1` 時保留原有 RAF、時間、亂數與 `nocd` 操作。

機器人先走到敵人旁，按 J 完成 `light → light2 → light → finisher`，按 Q 並等煙幕消散，按住 J 30 格及 60 格各釋放一次，追蹤六次亂舞判定，最後 A + K 翻滾。按住 J 本來就會先出一記普攻，本工具保留這個行為。敵人有 3200 HP、暫停 AI，只在 prepare 設定靶場，其後位移、傷害、冷卻和命中停頓仍走原遊戲邏輯。六次判定不等於每刀必定命中；報告另記實際扣血。

截圖涵蓋完整 960×600 WebGL 畫布，隱藏浮在畫布上的 DOM（HUD、FPS、觸控按鈕），避免非模擬時鐘的文字／CSS 動畫干擾。這不是 DOM 版面測試、手機驗收、美感評分或真實 GPU 效能測試。既有官方 `game/artcheck/` 沒有修改，仍須按原流程另外跑。

試玩頁與離線單檔無參數時載入 `assassin_inkhat.glb`，頁首選中深墨斗笠，維持 standard 原版打光。原版請用 `?model=original`；`?model=v2`、`?model=v3`、`?model=baked`、`?model=inkhat` 仍可直接指定模型，`?shading=toon` 仍可開啟水墨打光。`compare.html` 保留三欄，未指定的欄位各自預設深墨斗笠／standard，透過下拉選單或 `?left=original&middle=v3&right=inkhat&rightShading=toon` 選參照組合。單檔打包器沿用試玩頁的預設並內嵌全部五種模型；執行 `node tools/blender/bundle-standalone.cjs` 重產 `docs/assassin-art/styles/blender/play-standalone.html`，或加輸出路徑另存。

目前 original 與 inkhat 都有一般／低畫質的 28 幀像素基準，參見 [inkhat 基準與兩輪證據](../../../docs/assassin-art/styles/blender/verify/inkhat/README.md)。正式 `verify` 也可指定 v2／v3／baked，缺基準會失敗；這三者缺模型時單組報告標示 skipped，整套仍為失敗。original／inkhat 缺模型直接失敗；未知模型也會拒絕，不會偷偷改載原版。

缺基準時的補充功能驗證仍可執行 `node tools/blender/check-bake-functional.cjs tools/blender/verify/out/new-functional-run`（在專案根目錄，先重產單檔，輸出目錄必須不存在），使用原封不動的 bot 檢查預設 inkhat 及 v2／v3／baked 的輸入、動作、彈簧、standard 打光與非空白畫面。它不建立像素基準，不能代替正式像素回歸通過。

方法參考 [threejs-game-skills 的機器人範例](https://github.com/majidmanzarpour/threejs-game-skills/blob/main/skills/threejs-gameplay-systems/assets/threejs-vite-game/tests/bot-playtest.template.ts)與[畫面回歸範例](https://github.com/majidmanzarpour/threejs-game-skills/blob/main/skills/threejs-gameplay-systems/assets/threejs-vite-game/tests/visual-regression.template.ts)：固定種子、明確狀態回執、真實輸入、進展斷言、畫面證據與評分表。本工具按現有遊戲介面實作，未安裝或複製整包 skills。
