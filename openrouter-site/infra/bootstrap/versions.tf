# Terraform state 用の S3 バケットを 1 回だけ作る。state はこのフォルダのローカル（gitignore）。
# 失っても `terraform import aws_s3_bucket.state <bucket>` などで取り戻せる。
terraform {
  required_version = ">= 1.11"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project   = "openrouter-site"
      ManagedBy = "terraform"
    }
  }
}
