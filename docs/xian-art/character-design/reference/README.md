# 刺客對照來源

現行來源：`game/styles/blender/assets/assassin_inkhat.glb`，SHA-256 `d060e62090a5d084ab99d0bc5a44d4a99da5b839c8551a2c00142a1219314a4a`，基底 main `8527772e4c3eb56db01fa869b7636dae45f1c0a8`。

`studio-v2/` 是以 Blender 5.3.0 **獨立背景程序、CPU 2 執行緒**匯入現有資產，選擇 `idle` 第 0 格，使用中性棚光渲染正、背、45 度俯視。未建立劍仙模型、未儲存 blend／GLB、未呼叫 Blender MCP、未操作另一位工人的視窗。來源檔前後 SHA-256 相同。

這些是現行資產的棚拍，不等同遊戲 standard 燈光。實際遊戲深墨配色另見既有 [無參數八方向](../../../assassin-art/styles/blender/inkhat-default/browser/default-eight-directions.png)與[驗證紀錄](../../../assassin-art/styles/blender/inkhat-default/README.md)。本輪有打開該圖檢視，但沒有重跑遊戲驗收。

第一輪 REST 渲染構圖裁到斗笠和手，已排除，存於本機 `/tmp/xian-design-rejected-reference/`；總覽只用完整的 `studio-v2`。圖像 alpha bbox 由 Pillow 讀取，HTML 只裁去透明留白、等比排版，沒有修改或重畫刺客。背景程序的 `ARCH_CACHE_LINE_SIZE` 與 `World.use_nodes` 警告沒有阻止輸出。

重現腳本：[render_assassin.py](render_assassin.py)。它拒絕覆寫既有 PNG；重跑請把 `OUT` 指向新的輸出目錄。`render.json` 保存來源與相機資訊；棚拍沒有宣稱是 normal／low 接受測試。
