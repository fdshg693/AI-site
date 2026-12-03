output "site_url" {
  description = "公開 URL"
  value       = "https://${aws_cloudfront_distribution.site.domain_name}/"
}

output "bucket_name" {
  description = "GitHub Variables の OPENROUTER_SITE_BUCKET"
  value       = aws_s3_bucket.site.bucket
}

output "distribution_id" {
  description = "GitHub Variables の OPENROUTER_SITE_DISTRIBUTION_ID"
  value       = aws_cloudfront_distribution.site.id
}

output "function_name" {
  description = "GitHub Variables の OPENROUTER_SITE_FUNCTION_NAME"
  value       = aws_lambda_function.refresher.function_name
}

output "deploy_role_arn" {
  description = "GitHub Variables の OPENROUTER_SITE_AWS_ROLE_ARN"
  value       = aws_iam_role.deploy.arn
}

output "aws_region" {
  description = "GitHub Variables の OPENROUTER_SITE_AWS_REGION"
  value       = var.aws_region
}
