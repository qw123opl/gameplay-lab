# AAA VFX 技能：一頁方法摘要

閱讀版本：[`threejs-game-skills` @ `8cbda8b`](https://github.com/majidmanzarpour/threejs-game-skills/tree/8cbda8bbfeb9b47b4c683bc32edb9bf04e3e16e2)，2026-11-30；本專案基準為 main `8527772`。只讀指定技能、參考與模板；未安裝技能包、未執行它的安裝器或外部服務。

## 它的方法與總監的分工

[`threejs-game-director`](https://github.com/majidmanzarpour/threejs-game-skills/blob/8cbda8bbfeb9b47b4c683bc32edb9bf04e3e16e2/skills/threejs-game-director/SKILL.md) 在第 3 階段把招式、武器、尾跡與打擊交給 `threejs-aaa-vfx-builder`；手感／命中停頓仍由 gameplay 技能負責，後續 profiler／QA 蒐集證據。窄範圍修改只載入相關專家，使用者的風格與既有約束優先。這次依派工自行閱讀與實作，沒有另開代理。

[`AAA VFX`](https://github.com/majidmanzarpour/threejs-game-skills/blob/8cbda8bbfeb9b47b4c683bc32edb9bf04e3e16e2/skills/threejs-aaa-vfx-builder/SKILL.md) 先寫每招 brief：獨特輪廓、暗／中／亮三階、五段節奏、骨骼錨點與不得遮擋的判讀區。組合 3–5 層，先確保關掉 bloom 仍清楚，再處理深度、HDR 與光學後製。預先配置緩衝區，依招式 age 與固定種子計算，提供 reset／降低動態／dispose，最後看動態影片與尖峰資源，不用靜態好看的一幀宣稱完成。

| 項目 | 技能主張 | 現版實際做法 | 本次採用／取捨 |
|---|---|---|---|
| 節奏 | 起勢 → 路徑預示 → 短停與 1–3 幀峰值 → 主體 → 冷卻餘韻 | FX01 的姿勢殘影、補刀、刀尖與擊殺十字，各有自己的時鐘；只有擊殺才出十字 | 骨骼收束、雙軌墨路、事件觸發的三幀白刃、朱墨主體、侵蝕墨屑。既有瞬移立即生效，不能加 50–110 ms 停頓；起勢與預示壓縮在現有命中前窗口 |
| 形狀 | 每招不同 3D 拓樸，避免換色圓環 | 以 atlas 印章、角色姿勢截圖、真實刀尖 strip 為主 | FX01 用沿行進方向的非對稱彎折 ribbon；低角度有立體轉折，但維持畫面的平面書寫感 |
| 材質 | 程序噪聲／curl flowmap、雙相 UV 平流、色階與侵蝕 | 已有共用 atlas、自訂 shader、骨骼／胸口遮罩；煙幕已有專用流場 | 新增一張 128² RGBA：密度、筆觸、流場 XY；四個 batch 共用一個材質，以筆觸侵蝕退場 |
| 合成 | r184 的 HDR／深度前置 pass／接觸光／光學後製 | r128、既有 GRADE 與局部 overlay，另有煙幕／奧義遮罩 | 不改全場管線。窄 ribbon 位於地表上，深度測試與胸口留白；不用額外燈、DepthTexture、HDR、接觸光或全螢幕扭曲 |
| 維護 | 固定池、可重播、資源釋放、手機分級 | 現版也已有固定 batch、隔離 RNG、testkit 與 normal／low 驗收 | 新資源只由參數建立，四組 cast／既有 24 hit 記錄，低畫質減半墨屑；獨立 reset、降低動態與 dispose |

## 對水墨風格的價值

最有用的是「先指定輪廓與節奏再堆細節」的 brief、先看無 bloom 的黑白讀形，以及 UV 與運動方向一致的 ribbon 模板。程序筆觸和雙相流場適合墨跡侵蝕，不必採用它預設的高亮魔法外觀。現版已有分層、池化、骨骼跟隨及專用 shader，所以這不是從無到有的技術升級；差別主要在編排方式與新的輪廓。

完整 HDR／深度／後製模板需要移植與整體畫面重驗，不適合直接塞進已定稿招式；尤其它的深度線性化範例是透視相機公式，我們是正交相機，不能直接貼上。單招實驗不足以證明整套 AAA 技能優於現版，也沒有測外部資產／音訊生成。

實際另讀：[架構與時序](https://github.com/majidmanzarpour/threejs-game-skills/blob/8cbda8bbfeb9b47b4c683bc32edb9bf04e3e16e2/skills/threejs-aaa-vfx-builder/references/vfx-architecture.md)、[shader／貼圖](https://github.com/majidmanzarpour/threejs-game-skills/blob/8cbda8bbfeb9b47b4c683bc32edb9bf04e3e16e2/skills/threejs-aaa-vfx-builder/references/vfx-shaders-and-textures.md)、[幾何／運動](https://github.com/majidmanzarpour/threejs-game-skills/blob/8cbda8bbfeb9b47b4c683bc32edb9bf04e3e16e2/skills/threejs-aaa-vfx-builder/references/vfx-geometry-and-motion.md)、[Timeline](https://github.com/majidmanzarpour/threejs-game-skills/blob/8cbda8bbfeb9b47b4c683bc32edb9bf04e3e16e2/skills/threejs-aaa-vfx-builder/assets/vfx-kit/VfxTimeline.ts)、[Geometry](https://github.com/majidmanzarpour/threejs-game-skills/blob/8cbda8bbfeb9b47b4c683bc32edb9bf04e3e16e2/skills/threejs-aaa-vfx-builder/assets/vfx-kit/VfxGeometry.ts)、[ProceduralVfxTextures](https://github.com/majidmanzarpour/threejs-game-skills/blob/8cbda8bbfeb9b47b4c683bc32edb9bf04e3e16e2/skills/threejs-aaa-vfx-builder/assets/vfx-kit/ProceduralVfxTextures.ts)。改寫的噪聲／ribbon 方法保留 [MIT 授權](../../../../../game/styles/blender/shadow-tjs-LICENSE.txt)。
