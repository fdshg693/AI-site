---
type: Plan
status: implementing-in-progress
steps: # 上から実行順
  exclude-notes: done # 一覧・ZIP・SKILL.md の探索から repo-notes/ を外す
  wrap-up: paused
---

# skills-site に、スキルのリポジトリごとのメモを載せない 実装プラン

作成元: アンブレラで、メモの公開範囲を決めたプラン（完了して削除済み）。このプランだけで進められるように、要ることは書き写してある。

スキルのフォルダの `repo-notes/<repo_id>/*.md` は、そのスキルを使うリポジトリごとのメモ。skill-tools は、導入先に自分のリポジトリの分だけを配る。skills-site はこの決まりを知らず、2026-12-28 に確認用のスキルで `discoverSkills` を動かすと、次のとおりだった。

- 全リポジトリのメモが、スキルのファイル一覧に入る。ZIP はこの一覧から作るので、ZIP にも入る。
- `repo-notes/` の下に `SKILL.md` があると、独立したスキルとして公開される。

2026-12-28 の時点で、メモのあるスキルは 1 つも無い。`skills/plans/repo-notes-trial.md` でメモを使い始める前に終えるのが望ましい（待ち合わせはしない）。

## やること

- **exclude-notes**: `discoverSkills` で、スキルのフォルダの直下の `repo-notes/` を、ファイル一覧と、`SKILL.md` の探索の両方から外す。

## 読むべきファイル・実行推奨Grep

**外す場所を確かめるため（優先度: 高）**

- 読む: `skills-site/scripts/publication-core.mjs` の `findSkillFiles`・`walkFiles`・`discoverSkills`
- 読む: `skills-site/scripts/build-catalog.mjs` の `writeSkillZip`、`skills-site/scripts/validate-publication.mjs` — どちらも `discoverSkills` の一覧を使う

**見分け方をそろえるため（優先度: 中）**

- 読む: アンブレラの `tools/skill-tools/skill_tools/catalog/__init__.py` の `_skill_entries` — `SKILL.md` のあるフォルダの直下の `repo-notes/` だけを、メモとみなす

## 触るファイル

### 変更

- `skills-site/scripts/publication-core.mjs`
- `skills-site/tests/publication.test.mjs`
- `skills-site/AGENTS.md` — 「スキル公開成果物の規約」の ZIP の項目

## 決定事項・注意点／落とし穴

| 決定                                                                   | 理由                                                                                                            |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| メモは、一覧にも ZIP にも載せない                                      | ZIP を取った人に、ほかのリポジトリの事情は要らない。skill-tools の「自分の分だけ配る」ともそろう                |
| `CHANGELOG.md` は、今のまま一覧と ZIP に残す                           | ZIP で入れた人は `skills update` の表示を見られないので、変更を知る手段がこれしか無い                           |
| メモとみなすのは、`SKILL.md` のあるフォルダの直下の `repo-notes/` だけ | skill-tools と同じ見分け方。`references/repo-notes/` のような、ふつうの同梱フォルダまで消さない                 |
| `validate-publication.mjs` に、メモの混入を調べる検査は足さない        | 検証も `discoverSkills` の一覧と ZIP を突き合わせるので、一覧から外れれば、ZIP に混ざったときに今の検査で落ちる |

- 目的は見せる範囲をそろえることで、秘密を守ることではない。メモは公開リポジトリの中にあり、GitHub では読める。
- 入れ子のスキル（スキルのフォルダの中に、別の `SKILL.md` があるもの）は、今までどおり公開する。親の一覧には子のメモも入りうるので、親の直下だけでなく、子の `repo-notes/` も親の一覧から外す。

## ルール更新ポイント

- `skills-site/AGENTS.md` の「スキル公開成果物の規約」: ZIP に `repo-notes/` を含めないことと、`CHANGELOG.md` は含めることを足す。
- アンブレラの `maintenance/docs/skill-tools-contract.md` の 9 節: 「変更するまでは」の説明とこのプランへのリンクを消し、メモは載せないことだけを残す（アンブレラのコミット）。

## 進め方

- **実行主体**: メイン。
- 検証: 既存のフィクスチャに、メモ、メモの下の `SKILL.md`、入れ子のスキルのメモ、`references/repo-notes/`、`CHANGELOG.md` を足し、一覧と ZIP の両方を確かめる。`pnpm --prefix site/skills-site test`（アンブレラのルートから）で動かす。`just skills-site-check` は埋め込みの計算に `OPENROUTER_API_KEY` を使う。

## 報告事項

- [x] `just skills-site-check`（埋め込みの計算と Astro のビルドを含む）は、有料 API を使うため動かしていない。CI の PR ビルドで確かめる（exclude-notes） → 報告のみ

## 完了記録

- **完了範囲**: `SKILL.md` と同じフォルダの `repo-notes/` を、一覧・ZIP・スキルの探索から外した（`6b92aaf`）。`skills-site/AGENTS.md` と、アンブレラの `skill-tools-contract.md` の 9 節も更新した。
- **検証結果**: `pnpm --prefix site/skills-site test` が全件通過。追加したテストは、修正前のコードでは失敗する。実際のスキル 132 個の一覧は、修正の前後で件数が変わらない（メモのあるスキルはまだ無い）。`just skills-site-check` は、`OPENROUTER_API_KEY` を使うため動かしていない。
- **計画との差分**: 差分なし。
