# 刺客零像素回歸

`npm run verify -- --out /tmp/xian-visual-verify-20261201` 在視覺修正後重新完成四組；未建立或變更 baseline，未調整門檻。

| 模型／畫質 | 檢查 | 畫面 | 差異 | 原始報告 |
|---|---:|---:|---:|---|
| original / normal | 82/82 | 28 | 0 px | [JSON](original-normal/report.json) |
| original / low | 82/82 | 28 | 0 px | [JSON](original-low/report.json) |
| inkhat / normal | 82/82 | 28 | 0 px | [JSON](inkhat-normal/report.json) |
| inkhat / low | 82/82 | 28 | 0 px | [JSON](inkhat-low/report.json) |

[Suite JSON](report.json)／[執行紀錄](npm-verify.log)。完整 112 組 actual／expected／diff PNG 留在上述本機 `/tmp` 路徑；版控保留各影格 SHA-256、像素比較數值與以下抽查畫面，避免複製全部基準圖片。

- [original / normal 命中](original-normal-basic-1-hit.png)／[diff](original-normal-basic-1-hit-diff.png)
- [inkhat / low 蓄力命中](inkhat-low-flurry-2-hit-3.png)／[diff](inkhat-low-flurry-2-hit-3-diff.png)

已直接打開上述抽查圖。驗證採官方 Chromium／SwiftShader 環境，用於相同環境像素回歸；Apple M4 真實 Metal 的 FPS 另見上層 performance.json。來源版本核對見上層 provenance.json。
