# PR #49 視覺修正

三項審片問題均已處理；御風滑行、`?xianspeed`、動作時序與 GLB 位元內容不變。

| 問題 | 原因與修正 | 證據 |
|---|---|---|
| 飛劍後方白矩形 | 是共用玩法的 `wave` 盒狀代理，不是 GLB 面片；僅在劍仙顯示層關閉，保留 projectile 判定，飛劍增加淡青徑向透明光暈 | [前後對照](release-comparison.png)、[原始修後畫面](after/release.png) |
| 手變橘紅 | 劍仙漏掉刺客 `bindFerryman` 已有的 linear→sRGB 編碼，線性光照結果直接進紙墨調色；補上相同轉換，不改膚色貼圖或全場調色 | [三倍像素對照](front-comparison.png)、[修前數據](before/checks.json)、[修後數據](after/checks.json) |
| 白袍正面辨識 | 同一色彩編碼修正也套用於白袍，遊戲原鏡頭下正面仍為白色、陰影為灰白；背部淡青為披風 | [完整遊戲截圖](after/white-robe-front.png)、[三倍像素對照](white-robe-front-comparison.png) |

已直接打開原始截圖及放大對照。放大圖是原始像素裁切後 nearest-neighbor ×3，沒有重繪或更換打光；`before/` 取自 `7f46f69`，`after/` 為 `4b161fa` 的修正。角色仍以原遊戲尺寸呈現，手指細節受像素數限制，但手部不再呈橘紅火團。

固定相位重現指令為 `tools/blender/check_xian_visuals.mjs`，透過 ego-browser 設定 `globalThis.xianVisual={spaceId,out,baseUrl}` 後執行。修前 `noWhiteRectangle`／`naturalSkin` 均失敗；補色彩轉換後只有膚色通過，再關閉舊代理並加入光暈後三項全通過。手部蒙皮遮罩取樣的中位飽和度由 **0.557 降至 0.308**，P90 由 0.599 降至 0.344；此數值用來偵測橘色回歸，膚色與白袍外觀仍以圖為準。

光暈邊緣 alpha=0、中心 alpha=102/255，材質 opacity=0.3、加法混合、不寫深度，額外 1 draw call／2 三角形。Runtime 新增 `hiddenWaveDamage`，確認盒子隱藏後仍會命中；原有點出、連段、蓄力、E／R／K／Q 與低速距離相位共 21 項通過。

上層 [實際大小錄影](../gameplay-actual-960.mp4)、[放大版](../gameplay-review-1440.mp4)、[遊戲總覽](../gameplay-overview.jpg)及各招式截圖已重錄更新。此輪不改劍雨落下光條、Q 動作或尚待 HAO 決定的速度方案。
