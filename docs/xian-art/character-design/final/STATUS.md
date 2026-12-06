# X1 第二段執行紀錄

這是生成階段的歷史 checkpoint；後續已收到同步 main 的授權，最新交付與缺口以 [模型報告](../../model/README.md) 為準。

2026-11-30。分支 `qw123opl/xian-x1-model` 起點為設計分支 `7dc42c5beeb2dd0a4c0dd4994c8673106acaf7f1`；尚未完成第二段交付。

## 圖面

- `x1-construction-v1.png`：內建 imagegen 依 `prompt-final.txt` 與候選 `../candidates/x1.png` 生成。已檢視；袖仍封閉，保留為失敗迭代證據。
- `x1-construction-v2.png`：依 `prompt-sleeve-v2.txt` 編輯 v1。已檢視；袖片開放內緣與分件視圖可見，保留肩部 yoke、單片披風及髮尾根部。側視手臂未維持與正背相同 A pose，圖面不是 3D 穿插驗收。
- `../tripo-inputs/x1-body-front.png`：依 `prompt-body-front.txt` 與 X1 候選生成的單一正面 T pose；去除長披風、外袖與髮尾。身體圖袖口深青，v2 構造稿袖口色略有差異，模型以身體輸入深青袖口為準。

使用內建 imagegen，沒有使用 API fallback。原始輸出保留於 `<codex-generated-image>`：v1 `exec-a35023f0-fa59-4361-bdc1-ce015e1be1c7.png`、v2 `exec-60179053-9c6d-4844-9ab1-f63be56e9f67.png`、身體 `exec-56f386e6-38a4-4aef-857c-757c7fee4eb3.png`。

## Tripo

已用 ego-browser 登入網頁版提交一次 H3.1 生成，沒有重試或付費綁骨。具體報價、扣點、帳戶餘額與任務網址不在此記錄。未取得 API 每任務計費明細。

## 驗收依賴缺口

已即時查 GitHub：PR #44 仍 OPEN、尚未合併；設計 PR #45 head 正是目前基底。此基底 `tools/blender/verify/verify.cjs` 只接受 original/v2/v3/baked，README 明寫沒有 inkhat 像素基準。因此不能在此基底完成工單要求的 inkhat 0 px，需協調者決定是否合入 #44，或等待其合併。

沒有修改既有 GLB 或遊戲程式；沒有把圖面生成當成模型、綁骨或畫面回歸通過。尚待身體網格下載、Blender 五物件、UAL、跟隨骨、飛劍、遊戲整合、八方向與動作證據、正式 verify，以及 draft PR。
