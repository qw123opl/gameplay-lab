# 給實作方的派工說明

派工時把 `<批次>` 換成批次代號（例如 `B01`），整段貼給 Codex。模型 Astra 6.2，reasoning high。

```text
你要在 repo qw123opl/gameplay-lab-v1 完成一張美術工單。這是一個瀏覽器俯視近戰動作遊戲的原型，主程式是單一檔案 game/index.html（three.js r128）。

先讀這三份，照順序：
1. docs/assassin-art/README.md（美術方向、訊號色、驗收方法）
2. docs/assassin-art/work-orders/<批次> 開頭的那份工單（這次唯一要做的事）
3. game/artcheck/README.md（驗收工具怎麼跑、量測的定義）

規則：
- 只做這一張工單。看到別的可以改善的地方，寫進 PR 說明的「發現」段落，不要動手。
- 只改工單「可以改」列出的範圍。不要改 game/artcheck/ 底下任何檔案，不要改手感數值，不要重新排版既有程式碼。
- 從最新的 main 開分支 codex/assassin-art-<批次小寫>。
- 開始前先跑一次驗收工具，確認現況是「不通過」，並看一遍輸出的截圖，知道現在長什麼樣。
- 每改一輪就重跑工單寫的指令，打開 game/artcheck/out/ 的截圖自己看，對照工單的「截圖對照清單」逐項檢查。數字過了但清單沒過，不算完成。
- 一般畫質與 --low 兩種都要全部通過，lock 與 smoke 也要通過。
- 完成後把工單指定的截圖複製到 docs/assassin-art/shots/<批次小寫>/，提交、推送、開草稿 PR 到 main。PR 說明用繁體中文，貼上工具的完整文字輸出、你採用的做法與理由、以及你認為不合理的門檻（如果有）。
- 做不到某個門檻時，停下來在 PR 說明寫清楚卡在哪、試過什麼，不要為了過關去改門檻或用取巧的方式（例如把整個角色塗亮、放一塊看不見的物件）。

環境：需要 node 與 playwright（npm i --no-save playwright && npx playwright install chromium）。驗收工具會自己開本機伺服器，需要網路載入 three.js。
```

## 審核方收到 PR 之後

```bash
git fetch origin codex/assassin-art-<批次小寫> && git checkout FETCH_HEAD
git checkout origin/main -- game/artcheck        # 用 main 的工具與門檻重跑，不採用分支上的版本
node game/artcheck/run.js lock smoke <批次小寫> && node game/artcheck/run.js --low <批次小寫>
git diff origin/main --stat                      # 確認只動了允許的檔案
```

然後看截圖，逐項回答工單的對照清單。
