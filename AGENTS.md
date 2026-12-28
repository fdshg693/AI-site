## このフォルダの責務

- `skills-site/` はスキル公開サイト（Astro＋Azure Static Web Apps）、`tools-site/` はツールのドキュメントサイト（VitePress＋GitHub Pages）。`openrouter-site/` は OpenRouter のモデル比較サイト（Vite＋AWS の S3・CloudFront。公開 URL は https://d36nsp4c98enq3.cloudfront.net/ ）で、6 時間ごとに定期更新 Lambda（`openrouter-site/refresher/`）がスナップショットを書き直す。それぞれの規約は `skills-site/AGENTS.md`・`tools-site/README.md`・`openrouter-site/AGENTS.md`。
- `openrouter-site/` は `tools/openrouter`（パッケージ `openrouter-models`）の `core` に `workspace:*` で依存する。`site/` 単体では解決できず、`tools/` 側の変更と組で、両方のポインタをアンブレラでそろえてコミットする（[repo-layout](../maintenance/docs/repo-layout.md#サブモジュールをまたぐパッケージ依存)）。
- 公開する中身は、アンブレラの SSOT（`_umbrella/registry/ai-tools.yaml`・`repo-tools.yaml`）と、そこから辿るスキル・ツールで決まる。公開対象を変えたいときは SSOT 側を直し、サイトのスクリプトに一覧を書き足さない。
- `_umbrella/skills/` は公開元のスキル（AI-skills サブモジュール）を確かめるための入口。ここからスキルを直したら、コミットは `skills/` のリポジトリで行う。

## AWS の共通規約

`openrouter-site/infra/` は aws-study と同じ AWS アカウントを使う。AWS のリソースを作る・変えるときは、private リポジトリ [aws-conventions](https://github.com/fdshg693/aws-conventions) の、`.aws-conventions.toml` の `version` に書いた版に従う（手元の clone で `git show v<版>:README.md` のように読む。アンブレラの `temp/aws-conventions/` のリンクで見えるのは、記録した版ではなく最新の中身）。このリポジトリは公開なので、規約の文書をコピーして置かない。

Terraform を変えたら、このリポジトリのルートで検査する（`@v` の後は `.aws-conventions.toml` の `version` と揃える。規約リポジトリの読み取り権限が要るので、CI には入れない）。

```sh
uvx --from git+https://github.com/fdshg693/aws-conventions@v1.1.0 aws-conventions .
```

- タグ: すべての `provider "aws"` の `default_tags` に `Repo = "AI-site"`、`RepoPath = "AI-site/<フォルダ>"`（今は `AI-site/openrouter-site`）を文字列リテラルで書く。`aws_ce_cost_allocation_tag` は作らない。
- state: アカウントの共有 state バケットに `key = <RepoPath>/<env>/terraform.tfstate` で置く。state バケット・ロックテーブルを新しく作らない。
- アカウント ID・ARN・実バケット名を、コード・文書・コミットメッセージに書かない。
- `apply`・`destroy`・state の移行の前に、ユーザーの確認を取る。

## このフォルダだけを開いたとき

アンブレラ（fdshg693/AI）の `site/` として clone されている前提。共通の手順（Junction・フックの作り方、`_umbrella/` の扱い、2 段階コミット）は [repo-layout](../maintenance/docs/repo-layout.md#サブモジュールを単体で開く)。ビルドや検査はアンブレラのルートの `just skills-site-check`・`just openrouter-site-*` などで行う（pnpm のワークスペースはアンブレラにある）。

- このリポジトリが変更の中心になるプランは `plans/` に書き、[plans/AGENTS.md](plans/AGENTS.md) の運用に従う。
