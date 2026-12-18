# 費用の監視（無料）。このデプロイのリソース（provider の default_tags で RepoPath = AI-site/openrouter-site が付く）の
# 月額だけに対する通知で、止める機能は無い。アカウントの他のデプロイの費用は数えない。
# タグを付ける前の費用は数えず、付けてから反映まで最大 24 時間かかる。

# コスト配分タグ Project は他の予算も使うので、有効のまま Terraform の管理からだけ外す
removed {
  from = aws_ce_cost_allocation_tag.project

  lifecycle {
    destroy = false
  }
}

# RepoPath のコスト配分タグは aws-study が管理する。ここで aws_ce_cost_allocation_tag を作らない
resource "aws_budgets_budget" "monthly" {
  name         = "${local.name}-monthly"
  budget_type  = "COST"
  limit_amount = format("%.2f", var.budget_limit_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  cost_filter {
    name   = "TagKeyValue"
    values = ["user:RepoPath$AI-site/openrouter-site"]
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
}
