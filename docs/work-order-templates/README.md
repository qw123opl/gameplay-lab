# 工單範本

新的特效或角色工作，從這裡複製一份範本開始。範本整理自刺客實際走通的流程，之後其他角色、敵人直接套用。

| 範本 | 用在 | 來源 |
|---|---|---|
| [FX-move-template.md](FX-move-template.md) | 一招的技能特效 | 影襲 FX01（PR #23）、奧義千里不留行（PR #24） |
| [CHARACTER-model-motion-template.md](CHARACTER-model-motion-template.md) | 角色或敵人的模型與動作 | 刺客 c1：Tripo 身體＋Quaternius 動作庫（PR #20） |
| [UAL-coverage.md](UAL-coverage.md) | 浪人、劍仙、鏢師對照動作庫的覆蓋表與缺口 | 2026-11-21 盤點 |
| [PENDING_GAMEPLAY.md](PENDING_GAMEPLAY.md) | 定案後還沒整進主遊戲的玩法改動 | 每次定案時更新 |

## 共同流程

1. **Claude 設計並寫工單**：複製範本、填完所有 `〈 〉`，放進該角色的 `docs/<角色>-art/work-orders/`。
2. **派給 mini 上的 Astra 實作**：派工說明照 [`docs/assassin-art/CODEX_PROMPT.md`](../assassin-art/CODEX_PROMPT.md)，把工單路徑換成新的。派工直接連 mini，不走筆電。
3. **Claude 驗收**：用 `main` 的 `game/artcheck/` 重跑，逐格看錄影回答工單的題目。
4. **HAO 試玩定案**：給單檔試玩頁與錄影，HAO 說定案才合併。

共同的硬規則：一次只做一件事（一招特效或一個角色）；驗收看動態錄影不看靜態關鍵格；每個量測都要有上下限；會扣點的步驟要 HAO 親手打字同意。
