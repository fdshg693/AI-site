## このフォルダの責務

- `skills-site/` はスキル公開サイト（Astro＋Azure Static Web Apps）、`tools-site/` はツールのドキュメントサイト（VitePress＋GitHub Pages）。`openrouter-site/` は OpenRouter のモデル比較サイト（Vite＋AWS の S3・CloudFront。公開 URL は https://d36nsp4c98enq3.cloudfront.net/ ）で、6 時間ごとに定期更新 Lambda（`openrouter-site/refresher/`）がスナップショットを書き直す。それぞれの規約は `skills-site/AGENTS.md`・`tools-site/README.md`・`openrouter-site/AGENTS.md`。
- `openrouter-site/` は `tools/openrouter`（パッケージ `openrouter-models`）の `core` に `workspace:*` で依存する。`site/` 単体では解決できず、`tools/` 側の変更と組で、両方のポインタをアンブレラでそろえてコミットする（[repo-layout](../maintenance/docs/repo-layout.md#サブモジュールをまたぐパッケージ依存)）。
- 公開する中身は、アンブレラの SSOT（`_umbrella/registry/ai-tools.yaml`・`repo-tools.yaml`）と、そこから辿るスキル・ツールで決まる。公開対象を変えたいときは SSOT 側を直し、サイトのスクリプトに一覧を書き足さない。
- `_umbrella/skills/` は公開元のスキル（AI-skills サブモジュール）を確かめるための入口。ここからスキルを直したら、コミットは `skills/` のリポジトリで行う。

## AWS の共通規約

`openrouter-site/infra/` は aws-study と同じ AWS アカウントを使う。AWS のリソースを作る・変えるときは、aws-study の `external/README.md` の規約に従う（アンブレラの `temp/aws-conventions/` にシンボリックリンクを張って読む。gitignore 済みなので、無い端末では張り直す）。

- タグ: すべての `provider "aws"` の `default_tags` に `Repo = "AI-site"`、`RepoPath = "AI-site/<フォルダ>"`（今は `AI-site/openrouter-site`）を文字列リテラルで書く。`aws_ce_cost_allocation_tag` は作らない。
- state: アカウントの共有 state バケットに `key = <RepoPath>/<env>/terraform.tfstate` で置く。state バケット・ロックテーブルを新しく作らない。
- アカウント ID・ARN・実バケット名を、コード・文書・コミットメッセージに書かない。
- `apply`・`destroy`・state の移行の前に、ユーザーの確認を取る。

## このフォルダだけを開いたとき

アンブレラ（fdshg693/AI）の `site/` として clone されている前提。共通の手順（Junction・フックの作り方、`_umbrella/` の扱い、2 段階コミット）は [repo-layout](../maintenance/docs/repo-layout.md#サブモジュールを単体で開く)。ビルドや検査はアンブレラのルートの `just skills-site-check`・`just openrouter-site-*` などで行う（pnpm のワークスペースはアンブレラにある）。
