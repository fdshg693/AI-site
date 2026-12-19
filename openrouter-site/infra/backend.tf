# アカウントの共有 state バケットを使う S3 backend の部分設定。
# bucket はアンブレラの `just openrouter-site-init` が組み立てて渡し、それ以外は backend/prod.hcl に書く。
terraform {
  required_version = ">= 1.10.0"

  backend "s3" {}
}
