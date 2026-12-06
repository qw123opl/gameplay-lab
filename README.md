# gameplay-lab

Browser prototypes for a top-down 2.5D wuxia action game, built almost entirely by AI coding agents under one developer's direction and review. The goal is melee "game feel" at the level of top action games, with original characters.

![Assassin playtest page](docs/screenshot-assassin.jpg)

> **Public snapshot.** This repository is a cleaned snapshot of the `main` branch of a private development repo. Development evidence (gameplay recordings, frame captures, intermediate models, logs) was removed to keep the repo small, so some links inside `docs/` point to files that are not included.

## What's here

| Folder | What it is |
|---|---|
| [`game/styles/blender/`](game/styles/blender/) | **Main playable build.** Blender-built assassin (six model variants to compare) with skills, ultimate, smoke, dodge, and an optional sword-immortal hero. three.js r128, no build step. |
| [`game/`](game/) | The core melee prototype: hit-stop, dodge, enemies with tells, mobile touch controls, four heroes (assassin, ronin, sword immortal, escort). |
| [`game/artcheck/`](game/artcheck/) | Deterministic headless test harness: fixed scenes, frame stepping, screenshots, measurements against thresholds, and a "feel lock" fingerprint. |
| [`tools/blender/`](tools/blender/) | Headless Blender / Node scripts that build, rig, animate, bake and verify the character GLBs. |
| [`docs/`](docs/) | Specs, work orders, review notes and verification reports (mostly Traditional Chinese). |
| `melee/`, `melee-lab/`, `issen/`, `art3d/`, `art-lab/`, `ranged/`, `puzzle/` | Earlier single-page experiments (feel study, parry-chain "issen", lighting and art-style samples). |

## How to play

No install needed. From the repo root:

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000/game/styles/blender/index.html> (or <http://localhost:8000/> for the index of all prototypes).

| Key | Action |
|---|---|
| `WASD` | Move |
| `J` / `Space` | Attack (hold to charge) |
| `K` / `Shift` | Roll / dodge |
| `E` / `Q` | Skills (assassin: Shadow Strike / Smoke) |
| `R` | Ultimate |
| `F` / `H` | Cycle style / hero |

URL options: `?model=original|v2|v3|baked|inkhat|inkhat_v4` picks the assassin model, `?hero=xian` loads the sword immortal. `compare.html` shows variants side by side.

## How the AI-agent workflow runs

This is what the repo's history and `docs/` actually show (≈280 commits, 50 PRs, Oct–Dec 2026):

1. **Design and work order.** A planning agent (Claude Code early on) writes a spec and a work order from a template in [`docs/work-order-templates/`](docs/work-order-templates/): one move or one character per order, with "allowed to change" scope, measurable thresholds (each with upper and lower bounds), and a screenshot checklist.
2. **Implementation by a coding agent on its own branch.** Work orders are dispatched with a fixed prompt ([`docs/assassin-art/CODEX_PROMPT.md`](docs/assassin-art/CODEX_PROMPT.md)) to Codex running on a Mac mini (later also other agents in parallel worktrees). Each run works on a `codex/*`, `claude/*` or `qw123opl/*` branch and opens a draft PR with the tool output and its reasoning. Rule: if a threshold can't be met, stop and explain; never game the metric.
3. **Deterministic verification.** Review re-runs `main`'s `game/artcheck/` (not the branch's copy): `lock` (feel-tuning fingerprint), `smoke` (seeded random bot for 1,200 frames, no errors, no geometry/texture growth, draw-call caps) and the work order's suite, at normal and `--low` quality. Later Blender work adds `tools/blender/verify` (fixed seed, 60 Hz keyboard bot, exact RGBA diffs).
4. **Review on motion, not stills.** Reviewers read recordings frame by frame and answer the checklist; findings go to `REVIEW.md` / `PR_BODY.md` under `docs/`.
5. **Human playtest and decision.** The developer plays the build and decides; only then is the PR merged. Steps that spend paid credits (e.g. Tripo generation) require the developer's typed approval.
6. **Art pipeline.** Concept candidates by Gemini image generation → feasibility review by the implementing agent → body mesh from Tripo AI → rig, retarget Quaternius animations, shade and export with headless Blender scripts → integrate and verify in the playable page.

## Assets and licenses

- **Code:** MIT ([`LICENSE`](LICENSE)) — *draft, pending the owner's confirmation.* The MIT license covers code only.
- **Quaternius Universal Animation Library** (UAL1/UAL2): CC0 1.0. Retargeted animations are baked into the GLBs; license text in `tools/blender/anim_sources/`. Source GLBs are not included (get them from quaternius.com).
- **Tripo AI models:** the assassin and sword-immortal body meshes were generated with Tripo during the owner's paid subscription, then processed in Blender. Not covered by the MIT license; reuse is subject to Tripo's terms.
- **three.js r128** and **shadow-tjs** (adapted from `majidmanzarpour/threejs-game-skills`): MIT, license files kept in place. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
- **FX textures:** Kenney Particle Pack, CC0 1.0 (provenance per file in [`FX_SOURCES.md`](docs/assassin-art/styles/blender/FX_SOURCES.md)); `smoke_flow.webp` and `xian_fx.png` are generated by this project's scripts.

## AI-generated content

Most code, tests and documentation were written by AI agents (Claude Code, OpenAI Codex, Gemini via Antigravity, Cursor agents, Grok Bot) and reviewed/merged by the developer. Concept art was generated with Gemini image models; 3D body meshes with Tripo AI. Commit authorship in this snapshot is unified to the owner's GitHub identity.

---

## 繁體中文簡介

俯視 2.5D 武俠動作遊戲的瀏覽器原型，幾乎全部由 AI coding agent 開發，由一位開發者設計方向、審核與試玩定案。主要可玩頁是 `game/styles/blender/index.html`：在 repo 根目錄執行 `python3 -m http.server 8000`，打開 `http://localhost:8000/game/styles/blender/index.html` 即可遊玩（WASD 移動、J 攻擊、K 翻滾、E/Q 技能、R 奧義）。

開發流程：規劃 agent 依範本寫工單 → 實作 agent 在獨立分支完成並開草稿 PR → 用 `main` 的 `game/artcheck/` 做固定種子的自動驗收 → 逐格看錄影審核 → 開發者試玩定案後才合併；會扣點的步驟必須由開發者親自同意。

素材：Quaternius 動畫 CC0、Kenney 粒子貼圖 CC0、three.js 與 shadow-tjs 為 MIT；角色身體由開發者付費期間以 Tripo AI 生成，不在 MIT 授權範圍。本 repo 為私人開發庫 `main` 的整理快照，已移除開發過程的錄影、截圖與 log。程式碼 MIT 授權為草案，待確認。
