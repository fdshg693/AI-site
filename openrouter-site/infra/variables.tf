variable "aws_region" {
  description = "S3・Lambda・Scheduler を置くリージョン（CloudFront と Budgets はグローバル）"
  type        = string
  default     = "ap-northeast-1"
}

variable "github_repository" {
  description = "デプロイを許す GitHub リポジトリ（OIDC トークンの sub に入る形。OWNER@OWNER_ID/REPO@REPO_ID）"
  type        = string
  default     = "fdshg693@117430789/AI@1452598642"
}

variable "github_deploy_ref" {
  description = "デプロイを許す ref（OIDC トークンの sub の後半）"
  type        = string
  default     = "refs/heads/main"
}

variable "create_github_oidc_provider" {
  description = "GitHub の OIDC プロバイダを作るか。アカウントに既にあるなら false（data source で参照する。重複作成はエラー）"
  type        = bool
  default     = false
}

variable "budget_email" {
  description = "AWS Budgets の通知先メールアドレス"
  type        = string
}

variable "budget_limit_usd" {
  description = "月額予算（USD）。RepoPath = AI-site/openrouter-site タグの付いたリソースの費用に対する通知"
  type        = number
  default     = 1
}

variable "refresh_schedule" {
  description = "スナップショット更新の EventBridge Scheduler の式"
  type        = string
  default     = "rate(6 hours)"
}

variable "min_models" {
  description = "これより少ない件数しか取れなかったときは data/models.json を上書きしない"
  type        = number
  default     = 100
}

variable "log_retention_days" {
  description = "Lambda のロググループの保持日数"
  type        = number
  default     = 14
}
