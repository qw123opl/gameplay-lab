# 刺客配件跟隨骨 v2

以 `main` 的 `69d2cc7c28b857acd9843461e069bc7d752d261e` 為基準。已透過 Blender MCP 新增斗笠、刀鞘跟隨骨，輸出獨立的 `assassin_v2.glb`，並接上遊戲端彈簧。原版 GLB、13 段動畫、身體權重、雙刀、頸巾及 FX03／FX04／FX05 原始檔案均保留。

**初次交付：模型與試玩功能完成，原有 artcheck 仍有 2 項既有 trace 失敗，不能宣稱全驗收通過。** 未修改的上述 main、原版路徑、v2 路徑皆得到同樣失敗。

2026-11-30 已合入 #39 自動驗收工具並解決衝突：原版新驗收 **81／81 通過、28 張畫面零差異**；v2 功能機器人 **19／19 通過**，但正式畫面驗收仍因缺少 v2 基準而失敗。完整結果、來源雜湊與限制見 [合入 #39 驗證紀錄](merge39/README.md)。HAO 已同意合併 #38，本分支僅同步及推送，PR 合併由協調者處理。

## 試玩與證據

在 repo 根目錄執行 `python3 -m http.server 8000`：

- 原版：`http://localhost:8000/game/styles/blender/index.html`
- v2：`http://localhost:8000/game/styles/blender/index.html?model=v2`
- 並排：`http://localhost:8000/game/styles/blender/compare.html`，兩邊各自遊玩，未同步輸入。
- WASD 疾跑、K／Shift 翻滾、按住 J 約一秒再放開亂舞。頁首可切回原版，保留 `nocd` 等網址參數。

下列影片來自同一組正常遊戲輸入、同一個 60 fps 取樣流程；前段原速、後段 1/4 慢放。上方是完整遊戲鏡頭，下方是角色區域的 2× 最近鄰放大，沒有重畫影像。

| 動作 | 前後比較錄影 | 連續逐格圖 |
| --- | --- | --- |
| 疾跑、轉向、急停 | [12.48 秒 MP4](run-comparison.mp4) | [F035–F058](run-frames.jpg) |
| 翻滾 | [7.48 秒 MP4](dodge-comparison.mp4) | [F016–F039](dodge-frames.jpg) |
| 蓄力亂舞 | [12.48 秒 MP4](flurry-comparison.mp4) | [F075–F098](flurry-frames.jpg) |

![斗笠逐格比較](run-frames.jpg)

實際打開以上三張連續逐格圖檢查：斗笠邊緣可見小幅落後與回正；跑步、翻滾、亂舞的身體姿勢保持一致。正常遊戲尺寸的差異偏細微，2× 圖較容易辨認。刀鞘在背向與轉身時比較清楚，正面常被身體及頸巾遮住，不能把每個方向都看得清楚算通過。

## 網格、骨頭與權重

GLB 有 4 個網格：`Body`、`ScarfTail`、`BladeL`、`BladeR`；總計 18,237 個三角形，`Body` 17,201 個。原版 57 根骨頭，v2 為 60 根，檔案 4,030,268 bytes（3.84 MiB）。完整盤點見 [inventory.json](inventory.json)。

| 部件 | 原版 | v2 |
| --- | --- | --- |
| 斗笠 | `Body` 內 3 個位置焊接後的連通區，共 1,012 個輸出頂點；100% `DEF-head` | `DEF-head → HatFollow`；頭骨作錨點、1 根新增剛性跟隨骨，100% `HatFollow` |
| 刀鞘 | `Body` 內 1 個連通區，1,376 個輸出頂點；100% `DEF-spine.003` | `DEF-spine.003 → SheathFollow → SheathTip`；2 根新增跟隨骨，100% `SheathTip`，保留整支刀鞘的剛性 |
| 長袍 | 與軀幹、兜帽、上臂同一個連通區；肩／胸／脊椎／頭頸混合權重，下擺含髖與大腿權重 | 依本次允許範圍跳過。沒有乾淨的獨立衣片邊界；直接切割會改動原身體表面與接縫，需要另外重拓樸／重綁權重 |
| 頸巾尾 | 獨立 `ScarfTail`，4 根 `Scarf` 骨 | 完全保留 |

連通區只在分析用鄰接表以 `1e-5` 距離合併 UV／硬邊重複頂點，**沒有焊接或改動交付網格**。Blender 匯入器產生的骨頭顯示 `Icosphere` 不屬於交付模型。

## 次級動作的做法

選用 `character.js` 的四元數阻尼彈簧，未烘進 13 段動作。因為遊戲會依判定時間重新取樣、混合兩段亂舞、翻滾接攻擊，執行期彈簧能連續承接實際速度與轉向；GLB 單獨放進一般檢視器時會有新骨頭，但不會自行產生這個彈簧動作。

每格先取樣原動畫，再求配件的世界旋轉延遲；120 Hz 以內的分段積分，最後轉回配件局部旋轉。角度上限分別是斗笠 6.59°、刀鞘第一節 4.87°、第二節 2.86°。`dt=0` 保持當格偏移，瞬移超過 2 世界單位、時間倒退、切角色與重設時清除慣性。這是旋轉慣性模型，沒有風場、完整布料模擬或碰撞解算。

實測疾跑 F035–F069，將斗笠與前 0–8 格的頭骨旋轉逐一對齊，**3 格的平均角度誤差最低（1.30°），約延遲 50 ms**；不是每個動作固定晚 3 格。翻滾和快速亂舞多格觸及角度上限，因此延遲會被限幅。參數偏保守，避免斗笠像鬆脫物件。

建模腳本透過 Blender 的骨架編輯 API 建立骨頭與新權重，再把新增骨節、逆綁定矩陣與兩件配件權重寫入原 GLB 容器。這個受控匯出保留原動畫／貼圖／幾何二進位資料，避免 Blender 全包重匯出的動畫重取樣與法線變動；最後再由 Blender 重新匯入交付 GLB 驗證。

## 驗證結果與限制

- [結構與同輸入比較](verification.json)：原 GLB 全部二進位資料保留、13 段動畫定義相同；除 2,388 個配件頂點外權重完全不變。3 組共 390 格，57 根身體骨頭及右刀尖座標的最大差異皆為 **0**。
- [執行期檢查](runtime-checks.json)：30 次零 dt render 不漂移、瞬移／reset 清零、30／60／120 fps 取樣均有限且不超過角度上限。
- 原版及 v2 的一般畫質均為 **50／52 通過**：controls 17／17、smoke 5／5、show 10／10、anim 17／17；trace 1／3。原版及 v2 的省電 show 均 **10／10 通過**。
- [v2 完整一般輸出](artcheck/v2.txt)、[v2 省電輸出](artcheck/v2-low.txt)、[原版一般](artcheck/original.txt)、[原版省電](artcheck/original-low.txt)，JSON 同目錄。
- **既有 trace 缺口**：第一個差異在 F264（影襲 cooldown 的 `-0.0167` 與 `0`），完美閃避實測 2／預期 3；擊倒數 12 符合。以 `git archive 69d2cc7... game` 的未修改 main 重跑亦相同：[main 完整輸出](artcheck/main-trace.txt)。本次沒有修改 `game/artcheck/`、`game/index.html` 或共用遊戲邏輯來消除紅燈。
- 錄影／桌機實際試玩使用 Ego Lite，WebGL 回報 `ANGLE Metal Renderer: Apple M4`；官方 artcheck 使用自己的 SwiftShader Chromium。沒有做實體 iPhone／Safari、熱降頻或長時間效能驗證。
- 動畫與刀尖不變不等於所有 FX 像素不變：配件會改變輪廓、陰影及姿勢殘影；FX03／04／05 程式及素材未改，正式 show／smoke 已跑，但未逐像素比對所有特效情境。
- 此次沒有整個角色的碰撞解算；快速翻身、極端自訂招式速度下的穿插不能保證全數消除。長袍未做，仍沿用身體權重。
- 同步修復單檔打包器以容納兩個模型，`node tools/blender/bundle-standalone.cjs /tmp/assassin-follow-standalone.html` 已成功；file:// 的 v2 載入及切回原版已實測。既有 `play-standalone.html` 未重產，請使用本次 HTTP 頁面或自行重打包。

## 重產與驗收

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/blender/build_follow_bones.py
blender --background --factory-startup --python-exit-code 1 --python tools/blender/verify_follow_bones.py
node game/artcheck/run.js --page 'game/styles/blender/index.html?model=v2&' trace controls smoke show anim --out /tmp/follow-v2-check
node game/artcheck/run.js --page 'game/styles/blender/index.html?model=v2&' --low show --out /tmp/follow-v2-check
```

官方 runner 會自行補 `?hero=...&low=...`，所以傳入 v2 路徑尾端保留 `&`。本機以 `NODE_PATH=node_modules` 使用既有 Playwright 相依，沒有改 repo 套件。

錄影腳本為 `tools/blender/capture-follow-bones.mjs`，透過 ego-browser 執行；先建立自己的 TaskSpace，再設定 `globalThis.followCapture={spaceId:實際編號,baseUrl:"http://127.0.0.1:8000",out:"/tmp/assassin-follow-capture"}`，以 async wrapper 讀入執行。不要沿用別人的 space ID。之後：

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/blender/verify_follow_bones.py -- /tmp/assassin-follow-capture
uv run --with pillow python tools/blender/follow-bones-media.py /tmp/assassin-follow-capture
```

## Blender MCP 全域安裝

已在 Mac-mini 安裝，Blender 為 5.3.0。上游 [ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp) 已改套件名稱為 `mcp-for-blender`，`blender-mcp` 仍是相容入口；本次固定相容包 `2.0.0` 和實作包 `2.4.0`，沒有執行會選擇其他 AI 客戶端的整機 setup。

```sh
uvx --with mcp-for-blender==2.4.0 blender-mcp==2.0.0 install-addon --addons-dir "$HOME/Library/Application Support/Blender/5.3/scripts/addons"
codex mcp add blender --env BLENDER_HOST=127.0.0.1 --env BLENDER_PORT=9876 --env BLENDER_MCP_DISABLE_TELEMETRY=1 -- /opt/homebrew/bin/uvx --with mcp-for-blender==2.4.0 blender-mcp==2.0.0
codex mcp get blender --json
```

外掛路徑為 `~/Library/Application Support/Blender/5.3/scripts/addons/blender_mcp.py`，SHA-256 `670fcbb3cf0eb16cb80199f8dc2ab64dec5303acef60ba094f7834d02aa69f07`。以 Blender `addon_utils.enable('blender_mcp', default_set=True)` 啟用、關閉 telemetry 並保存偏好；Codex 設定寫入 `~/.codex/config.toml` 的 `[mcp_servers.blender]`。僅設定 localhost 9876，未提供付費素材服務憑證。

新 Codex 工作階段會載入全域 MCP 設定。本次既有 agent 工具清單不能熱載入，因此用 Python MCP SDK 的 `ClientSession`／stdio 客戶端啟動相同 `uvx` 命令，呼叫 `execute_blender_code`，**確實走 MCP → Blender 外掛 → Blender Python**；不是把 CLI 成功冒稱 MCP 成功。成功回執見 [mcp-build.txt](mcp-build.txt)。

第一次 MCP 呼叫在 `read_factory_settings` 後遇到 `Context.object` 缺失，且重設停用了外掛 scene 屬性。改成建立獨立 scene、重新啟動本任務自己的隔離 Blender 實例後，MCP 建模與匯入均成功；途中另以 CLI 跑相同腳本驗證，最終交付檔由成功的 MCP 呼叫重產。Blender 原有視窗／場景未拿來覆寫。

MCP 可用以下程式呼叫同一腳本（路徑換成實際 checkout）：

```python
import runpy
runpy.run_path('/absolute/repo/tools/blender/build_follow_bones.py', run_name='__main__')
```

若後續 MCP 連不上，重啟 Blender 及 Codex、確認外掛已啟用與 9876 在 localhost 監聽；必要時可用上方 Blender CLI 指令重產相同模型。
