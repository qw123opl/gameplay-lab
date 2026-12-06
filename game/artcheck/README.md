# 美術驗收工具（artcheck）

把 `game/index.html` 開在無頭瀏覽器裡，擺出固定場景、逐格前進、截圖並量測，再對照門檻。同樣的輸入每次跑出同樣的畫面，所以結果可以重現。規格與門檻的由來在 [`docs/assassin-art/`](../../docs/assassin-art/)。

## 怎麼跑

```bash
# 第一次（repo 根目錄）
npm i --no-save playwright && npx playwright install chromium

# 跑指定套件；不給參數時只跑 lock 與 smoke
node game/artcheck/run.js lock smoke b01

# 截圖與 report.json 預設寫到 game/artcheck/out/（不進版控）
node game/artcheck/run.js b01 --out game/artcheck/out/b01-第二次
```

結束碼 0 代表沒有「不通過」。「待審」不影響結束碼，但審核方會看。需要網路（three.js 由 CDN 載入）。

## 套件

| 套件 | 內容 |
|---|---|
| `lock` | 手感鎖。`MOVES`、`TUNE_DEF`、`PRESETS`、`PLANS`、鏡頭與場地數值的指紋必須和 `lock.json` 一樣；關鍵函式內容有變會標「待審」 |
| `smoke` | 固定亂數的亂按機器人跑 1200 格：不能有錯誤、暖機後幾何體與貼圖數量不能成長、單格繪製呼叫與三角形數有上限 |
| `base` | 現況量測，沒有門檻。用來訂門檻與產生前後對照圖 |
| `b01`、`b02`… | 各批次的驗收，對應 `docs/assassin-art/work-orders/` 的工單 |

## 量測的定義

畫面固定 960×600（桌機版遊戲畫面的實際大小），外觀固定「暮色庭院」，速度預設「快」，翻滾方案 f。

- **遮罩**：同一格畫面畫兩次，第二次把目標物件藏起來；兩張不一樣的像素就是目標物件佔的像素。陰影貼圖在第二次凍結，所以影子不算。
- **cover**：遮罩面積佔整個畫面的百分比。
- **contrast**：遮罩內的平均亮度，對上「同一批像素在目標物件被藏起來時」的平均亮度，用 WCAG 對比公式 `(亮+0.05)/(暗+0.05)`。1 代表完全融在背景裡。
- **edge**：遮罩邊界上，內外亮度比至少 1.25 的像素比例。
- **redShare／goldShare／whiteShare**：遮罩內飽和度至少 0.45、明度至少 0.3、色相落在該色帶的像素比例（赤 335°–12°、金 40°–58°）；白是飽和度低於 0.2、明度高於 0.8。
- **accentPx**：`redShare × 面積`，也就是刺客身上赤色像素的數量。
- **逐格序列**：出招後每格量一次面積。`peakFrame` 是面積最大的那格，`peakInActive` 是它有沒有落在判定時間內，`tailFrames` 是判定結束後特效還留了幾格（60 格＝1 秒）。

## 給實作方的規則

- 可以跑、可以讀，**不要改這個資料夾裡的任何檔案**，包含 `lock.json` 與門檻。覺得門檻不合理，寫在 PR 說明裡。
- 新的特效物件要掛在場景上，`name` 以 `fx:<批次代號>` 開頭（例如 `fx:b02`），工具靠名稱找到它們。
- 特效要用的亂數請自己建一個（檔案裡已有 `rng(seed)`），不要多呼叫 `Math.random()`。

## 給審核方的備忘

- 新增批次：在 `suites.js` 加一個套件，場景用 `ART.reset()` 擺、用 `ART.series()` 或 `ART.mask()` 量。先在目前的 `main` 上跑一次拿到現況數字，再訂門檻。
- 確定是刻意調整手感數值時才用 `--update-lock` 重寫 `lock.json`。
