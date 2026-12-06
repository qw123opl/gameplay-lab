# 刺客雙模型畫面回歸

狀態：**passed**；standard 打光；差異門檻 0 px。

| 模型 | 畫質 | 狀態 | 幀數 | 差異像素 | 證據 |
|---|---|---|---:|---:|---|
| original | normal | passed | 28 | 0 | [報告](original-normal/report.md) / [JSON](original-normal/report.json) |
| original | low | passed | 28 | 0 | [報告](original-low/report.md) / [JSON](original-low/report.json) |
| inkhat | normal | passed | 28 | 0 | [報告](inkhat-normal/report.md) / [JSON](inkhat-normal/report.json) |
| inkhat | low | passed | 28 | 0 | [報告](inkhat-low/report.md) / [JSON](inkhat-low/report.json) |

每個組合開全新 Chromium；全部 28 幀、所有功能檢查及精確像素比對通過才計為通過，skipped 不算通過。
