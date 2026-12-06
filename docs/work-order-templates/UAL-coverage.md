# 動作庫覆蓋表：浪人、劍仙、鏢師（2026-11-21）

這張表是把 `game/index.html` 裡三個角色的招式，對照 Quaternius Universal Animation Library 1、2（`tools/blender/anim_sources/`）的 89 段動作，看每個角色缺幾個動作。目的是在開模型工單前，先決定要不要找新的動作來源。

**限制**：對照只看了動作名稱和遊戲招式描述，還沒有逐段看過動畫。標「可用」的只代表名稱和用途對得上，品質要在角色工單的第 6 節看影片才算數。動作可以在 <https://quaternius.com/animviewer.html> 預覽。

圖例：✓ 有合適又不和刺客撞的動作　◐ 勉強可用，或和刺客共用同一段　✗ 庫裡沒有

## 動作庫裡跟戰鬥有關的部分

89 段扣掉 T 字、坐、游泳、開車、講電話、農務這類動作，戰鬥能用的大約 35 段：

- **移動**：Idle_Loop、Sword_Idle、Walk_Loop、Walk_Formal_Loop、Jog_Fwd_Loop、Sprint_Loop、Crouch_Fwd/Idle_Loop、Roll、Roll_RM、Slide_Start/Loop/Exit、Jump_Start/Loop/Land、NinjaJump_Start/Idle_Loop/Land
- **攻擊**：Sword_Attack(_RM)、Sword_Regular_A/B/C（含 _Rec 收招）、Sword_Regular_Combo、Sword_Dash_RM、Melee_Hook(_Rec)、Punch_Jab/Cross/Enter、Shield_Dash_RM、Shield_OneShot、OverhandThrow、Spell_Simple_Enter/Idle_Loop/Shoot/Exit、Pistol_*、TreeChopping_Loop
- **防禦與受擊**：Sword_Block、Idle_Shield_Loop、Idle_Shield_Break、Hit_Chest、Hit_Head、Hit_Knockback(_RM)、Death01
- **敵人**：Zombie_Idle_Loop、Zombie_Walk_Fwd_Loop、Zombie_Scratch

單手劍的招式只有 Sword_Attack、Regular A/B/C、Combo、Dash 六段，**刺客已經全部用掉了**。

## 浪人（居合、看破、一閃）

| 遊戲動作 | 候選 | 判定 |
|---|---|---|
| 待機、跑 | Sword_Idle、Jog_Fwd_Loop | ◐ 可用，但刺客蓄力用的是 Sword_Idle |
| 閃避（滑步） | Slide_Start/Loop/Exit | ✓ 和刺客的前滾翻分得開 |
| 輕擊一、二、收尾 | Sword_Regular_A/B/C | ◐ 和刺客同一段，揮起來會一模一樣 |
| 蓄力・居合（穿過一直線） | Sword_Dash_RM | ◐ 刺客的滾後突刺用的就是這段 |
| **拔刀**（收刀狀態的第一刀） | — | ✗ 庫裡沒有拔刀斬 |
| **納刀**（停手自動收刀） | — | ✗ |
| 看破（架勢） | Sword_Block | ✓ |
| 看破反擊、燕返（轉身兩刀） | Sword_Attack、Sword_Regular_Combo | ◐ 和刺客共用 |
| **一閃**（穿過、收刀瞬間全中） | — | ✗ 穿過可以用 Dash，但收刀那一下才是重點，庫裡沒有 |
| 受擊 | Hit_Head | ✓ 和刺客的 Hit_Chest 分得開 |

**缺 3 個，全部是招牌動作**（拔刀、納刀、一閃收刀）；另外 5 個攻擊會和刺客撞。

## 劍仙（御劍、劍訣、劍雨）

| 遊戲動作 | 候選 | 判定 |
|---|---|---|
| 待機（懸浮）、移動（飄） | Spell_Simple_Idle_Loop、Walk_Formal_Loop | ◐ 庫裡沒有懸浮或滑行，只能站著走 |
| 閃避（瞬移） | 不需要動作，交給特效 | ✓ |
| 劍在手的輕擊、收尾 | Sword_Regular_A/B/C | ◐ 和刺客撞 |
| 御劍（射出飛劍）、召回 | Spell_Simple_Shoot、OverhandThrow | ◐ Shoot 可以用；OverhandThrow 是刺客的煙幕 |
| 劍訣三段（遠處比手勢） | Spell_Simple_Enter/Shoot/Exit | ◐ 只有一種手勢，三段會長得一樣 |
| 蓄力・劍陣 | Spell_Simple_Shoot | ◐ |
| 身劍合一（瞬移斬） | Sword_Attack | ◐ 和刺客的影襲撞 |
| **劍雨**（奧義，舉手引劍） | — | ✗ 沒有雙手上舉、持續施法的動作 |
| **華麗連續技**（角色定位） | Sword_Regular_Combo | ✗ 庫裡只有一套三刀連擊，而且刺客在用 |
| 受擊 | Hit_Knockback | ✓ |

**缺 2–3 個**（劍雨、懸浮移動、連續技）。劍仙的定位是「華麗連續技」，偏偏這正是庫裡最缺的東西，是三個角色裡最不適合這條管線的。

## 鏢師（長桿、架擋、插旗）

| 遊戲動作 | 候選 | 判定 |
|---|---|---|
| 待機、走（沉重步伐） | Idle_Loop、Walk_Loop、Jog_Fwd_Loop | ✓ 慢步和刺客的疾跑分得開 |
| **輕擊、收尾（長桿大弧橫掃）** | — | ✗ 庫裡的揮砍都是單手劍，沒有雙手長兵器 |
| 架擋 | Idle_Shield_Loop、Sword_Block | ✓ |
| 鐵壁（完美架擋彈開） | Shield_OneShot | ✓ |
| 震地 | TreeChopping_Loop（雙手過頭下劈） | ◐ 名稱對得上，要看實際動作 |
| 擲鏢 | Spell_Simple_Shoot、Punch_Jab | ◐ OverhandThrow 會和刺客撞 |
| 插旗 | Farm_PlantSeed、Fixing_Kneeling | ◐ 刺客煙幕的替代候選也是 PlantSeed |
| **橫掃千軍**（旋轉 1.5 秒） | — | ✗ 沒有旋轉攻擊 |
| 受擊 | Hit_Knockback | ✓ |

**缺 2 個**（長桿普攻、旋轉奧義）。但長桿普攻是最常出現的動作，缺了等於角色的基本手感做不出來。

## 敵人

- 人形敵人：Zombie_Idle_Loop、Zombie_Walk_Fwd_Loop、Zombie_Scratch 可以撐一隻殭屍型。衝撞可以用 Shield_Dash_RM 或 Sword_Dash_RM。
- **四足（例如刺豬）：0 段**。UAL 只有人形骨架，非人形敵人一定要另找來源。

## 結論與待決

| 角色 | 缺 | 和刺客撞 | 問題在哪 |
|---|---:|---:|---|
| 浪人 | 3 | 約 5 | 招牌動作（拔刀、納刀、一閃）全部缺 |
| 劍仙 | 2–3 | 約 4 | 定位「華麗連續技」正是庫裡最缺的 |
| 鏢師 | 2 | 約 1 | 長桿普攻缺，基本手感做不出來 |
| 四足敵人 | 全部 | — | 庫裡沒有非人形骨架 |

UAL 足夠做刺客，是因為刺客的單手劍招式剛好是這個庫最多的東西。其他三個角色的**核心動作**都在缺口裡。所以下一個角色開工前，要先由 HAO 決定動作來源（Mixamo、其他免費動作庫、付費動作包或請人做），選定後再把來源補進角色範本第 5 節。
