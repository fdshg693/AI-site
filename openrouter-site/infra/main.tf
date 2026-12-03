# 配信: 非公開の S3 バケット 1 つ（site/ = 静的ファイル、data/ = スナップショット）を CloudFront（OAC）で出す。
# 独自ドメイン・WAF・定額プランは使わない（従量課金の常時無料枠に収まる。費用の前提は README）。

data "aws_caller_identity" "current" {}

locals {
  name          = "openrouter-site"
  bucket_name   = "openrouter-site-${data.aws_caller_identity.current.account_id}"
  site_prefix   = "site"
  data_prefix   = "data"
  snapshot_key  = "data/models.json"
  function_name = "openrouter-site-refresher"
}

resource "aws_s3_bucket" "site" {
  bucket = local.bucket_name
  # 中身は workflow と Lambda から作り直せるので、destroy で空にしてよい
  force_destroy = true
}

resource "aws_s3_bucket_public_access_block" "site" {
  bucket                  = aws_s3_bucket.site.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "site" {
  bucket = aws_s3_bucket.site.id
  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "site" {
  bucket = aws_s3_bucket.site.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_cloudfront_origin_access_control" "site" {
  name                              = local.name
  description                       = "openrouter-site S3 origin"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# 静的ファイル（index.html は no-cache、assets/ はハッシュ付きで immutable）はオリジンの Cache-Control に従う
data "aws_cloudfront_cache_policy" "optimized" {
  name = "Managed-CachingOptimized"
}

data "aws_cloudfront_response_headers_policy" "security" {
  name = "Managed-SecurityHeadersPolicy"
}

# data/models.json: Lambda が付ける max-age=300 に従う。invalidation はしない
resource "aws_cloudfront_cache_policy" "data" {
  name        = "${local.name}-data"
  comment     = "openrouter-site snapshot: follow origin Cache-Control (max-age=300)"
  min_ttl     = 0
  default_ttl = 300
  max_ttl     = 3600

  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_brotli = true
    enable_accept_encoding_gzip   = true
    cookies_config {
      cookie_behavior = "none"
    }
    headers_config {
      header_behavior = "none"
    }
    query_strings_config {
      query_string_behavior = "none"
    }
  }
}

resource "aws_cloudfront_distribution" "site" {
  enabled             = true
  comment             = local.name
  default_root_object = "index.html"
  is_ipv6_enabled     = true
  http_version        = "http2and3"
  # 日本のエッジを含む。常時無料枠の範囲では価格クラスで費用は変わらない
  price_class = "PriceClass_200"

  # / → s3://bucket/site/...（origin_path で prefix を足す）
  origin {
    origin_id                = "site"
    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name
    origin_path              = "/${local.site_prefix}"
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
  }

  # /data/* → s3://bucket/data/*（同じバケットを prefix なしで参照）
  origin {
    origin_id                = "data"
    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
  }

  default_cache_behavior {
    target_origin_id           = "site"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = data.aws_cloudfront_cache_policy.optimized.id
    response_headers_policy_id = data.aws_cloudfront_response_headers_policy.security.id
  }

  ordered_cache_behavior {
    path_pattern               = "/${local.data_prefix}/*"
    target_origin_id           = "data"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    cache_policy_id            = aws_cloudfront_cache_policy.data.id
    response_headers_policy_id = data.aws_cloudfront_response_headers_policy.security.id
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }
}

# CloudFront（このディストリビューションだけ）に site/ と data/ の読み取りを許す
data "aws_iam_policy_document" "site_bucket" {
  statement {
    sid       = "AllowCloudFrontRead"
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.site.arn}/${local.site_prefix}/*", "${aws_s3_bucket.site.arn}/${local.data_prefix}/*"]
    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.site.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "site" {
  bucket     = aws_s3_bucket.site.id
  policy     = data.aws_iam_policy_document.site_bucket.json
  depends_on = [aws_s3_bucket_public_access_block.site]
}
