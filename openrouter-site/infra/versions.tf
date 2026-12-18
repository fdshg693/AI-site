terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.7"
    }
  }
}

provider "aws" {
  region = var.aws_region

  # provider を足すときも同じタグを付ける。Repo / RepoPath は変えない（費用の集計の行が分かれる）。
  default_tags {
    tags = {
      Project   = "openrouter-site"
      ManagedBy = "terraform"
      Repo      = "AI-site"
      RepoPath  = "AI-site/openrouter-site"
    }
  }
}
