# 定期更新: EventBridge Scheduler（6 時間ごと）→ Lambda（core で取得・正規化）→ s3://bucket/data/models.json
# Lambda のコードの正本は workflow（scripts/deploy.sh）。Terraform は初回のダミーだけを持ち、コードの差分を無視する。

data "archive_file" "refresher_placeholder" {
  type        = "zip"
  output_path = "${path.module}/.terraform/refresher-placeholder.zip"
  source {
    filename = "index.mjs"
    content  = "export const handler = async () => { throw new Error('placeholder: run scripts/deploy.sh to upload the refresher'); };\n"
  }
}

resource "aws_cloudwatch_log_group" "refresher" {
  name              = "/aws/lambda/${local.function_name}"
  retention_in_days = var.log_retention_days
}

data "aws_iam_policy_document" "lambda_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "refresher" {
  name               = local.function_name
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
}

data "aws_iam_policy_document" "refresher" {
  statement {
    sid       = "WriteSnapshot"
    actions   = ["s3:PutObject"]
    resources = ["${aws_s3_bucket.site.arn}/${local.data_prefix}/*"]
  }
  statement {
    sid       = "WriteLogs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.refresher.arn}:*"]
  }
}

resource "aws_iam_role_policy" "refresher" {
  name   = "refresher"
  role   = aws_iam_role.refresher.id
  policy = data.aws_iam_policy_document.refresher.json
}

resource "aws_lambda_function" "refresher" {
  function_name = local.function_name
  description   = "Writes the openrouter-site snapshot (data/models.json) to S3"
  role          = aws_iam_role.refresher.arn
  runtime       = "nodejs24.x"
  architectures = ["arm64"]
  handler       = "index.handler"
  memory_size   = 256
  timeout       = 60

  filename         = data.archive_file.refresher_placeholder.output_path
  source_code_hash = data.archive_file.refresher_placeholder.output_base64sha256

  environment {
    variables = {
      SNAPSHOT_BUCKET        = aws_s3_bucket.site.bucket
      SNAPSHOT_KEY           = local.snapshot_key
      SNAPSHOT_CACHE_CONTROL = "public, max-age=300"
      MIN_MODELS             = tostring(var.min_models)
    }
  }

  logging_config {
    log_format = "Text"
    log_group  = aws_cloudwatch_log_group.refresher.name
  }

  lifecycle {
    ignore_changes = [filename, source_code_hash]
  }

  depends_on = [aws_iam_role_policy.refresher]
}

# Scheduler からの非同期呼び出しの再試行は 1 回まで（取得失敗が続くなら次の回に任せる）
resource "aws_lambda_function_event_invoke_config" "refresher" {
  function_name                = aws_lambda_function.refresher.function_name
  maximum_retry_attempts       = 1
  maximum_event_age_in_seconds = 3600
}

data "aws_iam_policy_document" "scheduler_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["scheduler.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }
  }
}

resource "aws_iam_role" "scheduler" {
  name               = "${local.function_name}-scheduler"
  assume_role_policy = data.aws_iam_policy_document.scheduler_assume.json
}

data "aws_iam_policy_document" "scheduler" {
  statement {
    actions   = ["lambda:InvokeFunction"]
    resources = [aws_lambda_function.refresher.arn]
  }
}

resource "aws_iam_role_policy" "scheduler" {
  name   = "invoke-refresher"
  role   = aws_iam_role.scheduler.id
  policy = data.aws_iam_policy_document.scheduler.json
}

resource "aws_scheduler_schedule" "refresher" {
  name                = local.function_name
  description         = "Refresh openrouter-site data/models.json"
  schedule_expression = var.refresh_schedule

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = aws_lambda_function.refresher.arn
    role_arn = aws_iam_role.scheduler.arn

    retry_policy {
      maximum_retry_attempts       = 2
      maximum_event_age_in_seconds = 3600
    }
  }
}
