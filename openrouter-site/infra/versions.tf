terraform {
  required_version = ">= 1.11"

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

  # bucket・key・region・use_lockfile は backend.hcl（gitignore、例は backend.hcl.example）で渡す:
  #   terraform init -backend-config=backend.hcl
  backend "s3" {}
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
