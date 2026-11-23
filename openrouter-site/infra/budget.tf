# 費用の監視（無料）。このデプロイのリソース（provider の default_tags で Project = openrouter-site が付く）の
# 月額だけに対する通知で、止める機能は無い。アカウントの他のデプロイの費用は数えない。
#
# タグで絞るには、そのタグキーがコスト配分タグとして有効になっている必要がある（有効化前の費用は数えない。
# 有効化から反映まで最大 24 時間）。

locals {
  cost_tag_key   = "Project"
  cost_tag_value = local.name
}

# コスト配分タグの有効化はアカウント単位の設定。別の Terraform で同じキーを管理しているなら false にする
# （destroy でこのリソースを消すと無効化されるため）。
resource "aws_ce_cost_allocation_tag" "project" {
  count   = var.manage_cost_allocation_tag ? 1 : 0
  tag_key = local.cost_tag_key
  status  = "Active"
}

resource "aws_budgets_budget" "monthly" {
  name         = "${local.name}-monthly"
  budget_type  = "COST"
  limit_amount = format("%.2f", var.budget_limit_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  cost_filter {
    name   = "TagKeyValue"
    values = [format("user:%s$%s", local.cost_tag_key, local.cost_tag_value)]
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = [var.budget_email]
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = [var.budget_email]
  }

  depends_on = [aws_ce_cost_allocation_tag.project]
}
