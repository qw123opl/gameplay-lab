# 刺客特效貼圖來源

影襲的粒子貼圖取自 Kenney Vleugels 的 Particle Pack，授權為 CC0 1.0。[作者頁](https://kenney.nl/assets/particle-pack) · [發佈頁](https://opengameart.org/content/particle-pack-80-sprites) · [原始 ZIP](https://opengameart.org/sites/default/files/kenney_particlePack.zip)

本機原始 ZIP 的 SHA-256 為 `163b839ba7f62f8a420da93a62beaa80013588d5d6b1eb30841e1a553635ad70`。原圖為 512 × 512 的黑底灰階圖。遊戲將亮度作為透明度，乙丙丁共用 1024 × 1024 圖集，甲保留原本 1024 × 512 的取樣座標與像素。共 14 張 PNG，合計 273,711 bytes。丙的人影另於執行時擷取本專案角色的蒙皮與色圖。

| 交付檔名 | 來源檔（同包、同名） | 授權 | 尺寸 | 節拍與處理 |
|---|---|---|---:|---|
| trace_02.png | PNG/trace_02.png | CC0 | 256 × 80 | 穿越筆觸，平常墨芯紅邊，殺機暖白芯墨邊。逆時針旋轉 90°，第二輪將 alpha 改為 clamp((a − 31) × 2.1, 0, 255)，收掉淡霧邊並保留原圖筆觸 |
| trace_06.png | PNG/trace_06.png | CC0 | 93 × 256 | 右刀曲線拖尾與當格刀鋒，白芯集中在刀尖側 |
| dirt_01.png | PNG/dirt_01.png | CC0 | 227 × 256 | 命中噴墨與擊殺的單側扇形墨點，依擊殺序號與 dirt_03 交換主、副墨簇 |
| scratch_01.png | PNG/scratch_01.png | CC0 | 256 × 256 | 命中後的地面抓痕，另沿斬切方向拉成三道乾刷筆觸 |
| slash_03.png | PNG/slash_03.png | CC0 | 256 × 74 | 擊殺的交叉彎刃與殺機暖白芯，逆時針旋轉 90° |
| dirt_03.png | PNG/dirt_03.png | CC0 | 256 × 254 | 密集破墨的大墨簇，取亮度作 alpha、裁切後縮圖；與 dirt_01 交替、鏡像及拉伸 |
| slash_02.png | PNG/slash_02.png | CC0 | 256 × 248 | 乙的月牙地面陰影與局部反光。以原圖亮度大於 6 的界線裁切 |
| trace_01.png | PNG/trace_01.png | CC0 | 256 × 84 | 丁在暗場上的加法光暈。以亮度大於 6 的界線裁切，旋轉 90°，縮圖後提高 alpha |
| frost_arc.png | PNG/slash_02.png、PNG/spark_07.png | CC0 | 256 × 248 | 乙的刀尖月牙。從 slash_02 各欄的亮度中心壓縮原曲線厚度至 27%，依 spark_07 的明暗調節外緣。核心置於原刀刃中心，寬度最多為截面的 19.6% |
| spark_07.png | PNG/spark_07.png | CC0 | 256 × 87 | 乙的冷線與丙的乾紅斬線。保留電絲的細節，沿長軸向兩端淡出 |
| spark_02.png | PNG/spark_02.png | CC0 | 256 × 254 | 乙的冰紋與丁裂隙內側的熱霧 |
| star_04.png | PNG/star_04.png | CC0 | 256 × 256 | 乙直光痕沿線的小光點 |
| scorch_02.png | PNG/scorch_02.png | CC0 | 253 × 256 | 丁擊殺展開時沿紅線擴張的放射裂紋 |
| shard.png | PNG/scratch_01.png | CC0 | 256 × 256 | 從抓痕中央的對角刮痕保留單一碎刃，沿兩側淡出，用於丁的三至四片火屑 |

新增的 spark、star、scorch 取亮度大於 3 的外框，長邊縮至 256，以 0.79 次方調整透明度。spark_02 與 spark_07 的 red 通道記錄局部亮紋，alpha 經銳化保留裂紋邊緣。甲沿用原本六張貼圖與取樣。

## 千里不留行 · 群影連殺

- `bloom_ink.png`（256 × 256）含四種血漬。來源是同一份 CC0 Particle Pack 的 `smoke_03`、`smoke_05`、`smoke_07`、`smoke_08`，以及打散沉積線與邊緣的 `fire_01`、`dirt_01`、`dirt_03`。R 記錄濃淡，G 記錄深色捲邊，alpha 記錄水跡透明度。群影每次噴血疊五層，由淡染到濃墨。
- `dry_brush.png`（256 × 256）以同包的 `scratch_01` 與 `trace_02` 衍生，上半格是分岔筆毛，下半格是收尖的水滴。群影的飛滴與殘影消散碎屑取下半格，省電模式略過這兩種細節。
- 角色殘影圖集由遊戲載入時取樣刺客的揮刀姿勢產生。定案後隨遊戲交付上表十四張影襲貼圖與上述兩張奧義貼圖，合計 **16 張 PNG、379,133 bytes**。舊方案使用的 `ult_brush.png` 已自遊戲素材移除，製作紀錄可查閱[生成原圖](../../ult-concept/brush/brush-1-source.jpg)與[灰階遮罩](../../ult-concept/brush/brush-1-mask.png)。

## FX04 煙幕

- `smoke_flow.webp`（256 × 256，灰階，21,200 bytes）為本專案自產。製作腳本以固定種子 408 疊合週期雜訊，扭曲濃淡等高線，烘焙成可平鋪的捲墨紋理。起煙與打斷取樣這張圖，煙團再用兩次流場取樣扭曲輪廓並侵蝕邊緣。[產生腳本](../../../../tools/blender/make-smoke-flow.py)
- `smoke_puffs.webp`（320 × 320，灰階與透明度，45,112 bytes）取自 Kenney Vleugels 的 **Particle Pack**，授權 CC0。左上、右上、左下、右下依次是 `smoke_02`、`smoke_04`、`smoke_06`、`smoke_08`，原圖各 512 × 512。每格裁去黑底、等比縮小並留透明邊。原圖亮度決定煙的濃淡，與左上偏移的柔化樣本相減取得煙瓣明暗。爆開煙團、籠罩期直立煙牆與向上湧的打斷煙共用這四格。將來源 PNG 目錄傳給製作腳本即可重建。[Kenney Particle Pack（CC0）](https://opengameart.org/content/particle-pack-80-sprites) · [圖集製作腳本](../../../../tools/blender/make-smoke-puffs.py)
- 兩張煙貼圖均以無損 WebP 儲存，尺寸及解碼 RGBA 與原 PNG 逐像素一致。目錄合計 16 張 PNG 與 2 張 WebP，共 445,445 bytes。煙團檔名與四格 UV 集中於 `smokePuffSheet`。

## FX04 致盲圖示

眼睛加朱紅叉號為本專案自產。初始化時以 Canvas 2D 在 96 × 96 透明畫布上繪製圓角深底、杏仁形眼框、瞳孔與兩道交叉直線，沿用血條的面向與縮放。[繪製程式](../../../../game/styles/blender/fx.js)

## FX05 蓄力亂舞

六道傷痕與末刀地面墨痕沿用影襲圖集的 `trace_02.png`。墨點取同圖集的 `dirt_03.png`。兩趟半月共用普攻的刀光，蓄力亮拍、外暈與刀尖閃點依角色原有刀身與深度遮擋計算。第二輪的白葉片、墨絲與收束閃光均無專用貼圖檔。定稿沿用上述 18 張貼圖，合計 445,445 bytes。

## 隨包 License.txt 原文

```text


	Particle Pack

	by Kenney Vleugels (Kenney.nl)

	Additional credit for creating filter templates:
	Indigo Ray, Craig Nisbet, Zoltan Erdokovy, Heliagon, ThreeDee, Killst4r and Tim2501

			------------------------------

	License (Creative Commons Zero, CC0)
	http://creativecommons.org/publicdomain/zero/1.0/

	You may use these assets in personal and commercial projects.
	Credit (Kenney or www.kenney.nl) would be nice but is not mandatory.

			------------------------------

	Donate:   http://support.kenney.nl
	Request:  http://request.kenney.nl

	Follow on Twitter for updates: @KenneyNL (www.twitter.com/kenneynl)
```
