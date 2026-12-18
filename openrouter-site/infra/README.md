# openrouter-site の AWS 構成（Terraform）

公開 URL: https://d36nsp4c98enq3.cloudfront.net/

## 構成

```
EventBridge Scheduler（rate(6 hours)）
  └─▶ Lambda openrouter-site-refresher（nodejs24.x・arm64・256 MB）
        └─▶ s3://openrouter-site-<account>/data/models.json（Cache-Control: max-age=300）
GitHub Actions（main、OIDC）
  └─▶ s3://openrouter-site-<account>/site/…（dist/ の同期）・Lambda のコード更新・invalidation /*
CloudFront（*.cloudfront.net、OAC）
  ├─ /data/*  → バケットの data/（max-age=300 に従う）
  └─ /*       → バケットの site/（index.html は no-cache、assets/ は immutable）
```

| ファイル       | 中身                                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------- |
| `main.tf`      | S3 バケット（非公開）・OAC・CloudFront・キャッシュポリシー・バケットポリシー                                  |
| `refresher.tf` | Lambda・ロググループ（14 日）・Lambda と Scheduler の IAM ロール・Scheduler                                   |
| `deploy.tf`    | GitHub OIDC プロバイダ（既存なら参照）と、`main` だけが引き受けられるデプロイ用ロール                         |
| `budget.tf`    | AWS Budgets（`RepoPath = AI-site/openrouter-site` タグのリソースだけで月 $1、ACTUAL と FORECASTED の 2 通知） |
| `bootstrap/`   | Terraform state 用の S3 バケット（このフォルダだけ local state）                                              |

- リージョンは `ap-northeast-1`。state はアカウントの共有 state バケット（aws-study が管理）の `AI-site/openrouter-site/prod/terraform.tfstate` に置く（`use_lockfile = true` の S3 ネイティブロック。DynamoDB は使わない）。bucket 以外の設定は `backend/prod.hcl`、bucket は `just openrouter-site-init` がアカウント ID から組み立てて渡す。
- バケット名にはアカウント ID が入る。アカウント ID・ロール ARN はリポジトリに書かず、`terraform.tfvars`（gitignore）と GitHub の Variables に置く。
- **Lambda のコードの正本は workflow**（`../scripts/deploy.sh`）。Terraform は初回のダミーコードだけを持ち、`ignore_changes` でコードの差分を無視する。

## 認証

共通規約（[site/AGENTS.md](../../AGENTS.md#aws-の共通規約)）は公開 Web に IdP 認証を勧めるが、このサイトには付けない。公開情報（OpenRouter のモデル一覧）だけの静的サイトで、利用者のデータも書き込みの口も無いため。

## 費用の前提

月 $0.00〜0.01 の見積もり（CloudFront・Lambda・Scheduler・Budgets は常時無料枠、S3 はわずか）。従量課金には請求の上限が無いので、Budgets の通知を必ず有効にしておく。次の変更は費用が増えるので、するときはユーザーに確認する。

- 独自ドメイン（Route 53 のホストゾーン・ACM）
- WAF・CloudFront の定額プラン（大量アクセスで請求が心配になったときの逃げ道。WAF 必須、aws provider 6.69.0 以上）
- リクエストごとに OpenRouter を叩く構成（Function URL など）

## 初回の準備

アンブレラのルートで、AWS CLI がこのアカウントで認証済みの状態から行う。

1. **state バケット**（1 回だけ）

   ```sh
   terraform -chdir=site/openrouter-site/infra/bootstrap init
   terraform -chdir=site/openrouter-site/infra/bootstrap apply
   ```

   `bootstrap/terraform.tfstate` は gitignore。失っても `terraform import` で取り戻せる。バケットは `prevent_destroy` 付き。

2. **ローカル設定**

   ```sh
   cd site/openrouter-site/infra
   cp terraform.tfvars.example terraform.tfvars  # budget_email を書く
   ```

   GitHub の OIDC プロバイダ（`token.actions.githubusercontent.com`）がアカウントに既にあるかを `aws iam list-open-id-connect-providers` で確かめ、無ければ `create_github_oidc_provider = true` にする（重複作成はエラー）。

3. **本体**

   ```sh
   just openrouter-site-init
   mise exec -- terraform -chdir=site/openrouter-site/infra apply
   ```

   Budgets の通知先には AWS から確認メールは来ない（そのまま届く）。

4. **コードとデータ**

   ```sh
   just openrouter-site-deploy          # dist/ を site/ に同期し、refresher のコードを上げる
   just openrouter-site-refresh         # Lambda を 1 回動かして data/models.json を置く
   just openrouter-site-set-github-vars # workflow が読む OPENROUTER_SITE_* の Variables を設定
   just openrouter-site-url
   ```

## 日々の運用

- デプロイは `main` への push（`site`・`tools` のポインタ、`pnpm-lock.yaml` などの変更）で `.github/workflows/openrouter-site.yml` が行う。サブモジュールの中の `site/openrouter-site/`・`tools/openrouter/` に差分が無ければ飛ばす。`workflow_dispatch` なら必ずデプロイする。
- 手元の `just openrouter-site-deploy` は緊急用。
- スナップショットの更新状況は CloudWatch Logs の `/aws/lambda/openrouter-site-refresher` で見る。取得に失敗したとき・件数が `min_models`（既定 100）未満のときは上書きせずにエラーで終わり、サイトは前回のデータを出し続ける。
- インフラの変更は `just openrouter-site-plan` で差分を見てから `mise exec -- terraform -chdir=site/openrouter-site/infra apply`（`openrouter-site-plan` が先に `init` で共有 state につなぐ）。

## 壊し方

```sh
terraform -chdir=site/openrouter-site/infra destroy   # バケットは force_destroy なので中身ごと消える
```

state バケットも消すときは、`bootstrap/main.tf` の `prevent_destroy` を外してから中身（全バージョン）を空にし、`terraform -chdir=site/openrouter-site/infra/bootstrap destroy`。GitHub の Variables（`OPENROUTER_SITE_*`）も消す。
