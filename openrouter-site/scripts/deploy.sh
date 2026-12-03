#!/usr/bin/env bash
# ビルド済みの dist/ と refresher/dist/index.mjs を AWS に置く。workflow（.github/workflows/openrouter-site.yml）が正本で、
# 手元からは `just openrouter-site-deploy`（Terraform の出力から環境変数を埋める）で緊急用に使う。
#
# 必要な環境変数: OPENROUTER_SITE_BUCKET / OPENROUTER_SITE_DISTRIBUTION_ID / OPENROUTER_SITE_FUNCTION_NAME
# 前提: `pnpm --filter openrouter-site run build` と `pnpm --filter openrouter-site-refresher run build` が済んでいる。
set -euo pipefail

: "${OPENROUTER_SITE_BUCKET:?}" "${OPENROUTER_SITE_DISTRIBUTION_ID:?}" "${OPENROUTER_SITE_FUNCTION_NAME:?}"
site_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
dist="$site_dir/dist"
bundle="$site_dir/refresher/dist/index.mjs"
dest="s3://$OPENROUTER_SITE_BUCKET/site"

[[ -f "$dist/index.html" ]] || { echo "missing $dist/index.html (build the site first)" >&2; exit 1; }
[[ -f "$bundle" ]] || { echo "missing $bundle (build the refresher first)" >&2; exit 1; }

# 対象は site/ prefix だけ。--delete もこの prefix の中でしか効かないので data/models.json は消えない。
# assets/ はファイル名にハッシュが付くので immutable、index.html は毎回取り直させる。
aws s3 sync "$dist" "$dest" --delete --exclude "index.html" \
  --cache-control "public, max-age=31536000, immutable"
aws s3 cp "$dist/index.html" "$dest/index.html" \
  --cache-control "no-cache" --content-type "text/html; charset=utf-8"

aws cloudfront create-invalidation --distribution-id "$OPENROUTER_SITE_DISTRIBUTION_ID" --paths "/*" \
  --query 'Invalidation.Id' --output text

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp "$bundle" "$tmp/index.mjs"
(cd "$tmp" && zip -q refresher.zip index.mjs)
aws lambda update-function-code --function-name "$OPENROUTER_SITE_FUNCTION_NAME" \
  --zip-file "fileb://$tmp/refresher.zip" --query 'LastUpdateStatus' --output text
aws lambda wait function-updated --function-name "$OPENROUTER_SITE_FUNCTION_NAME"
echo "deployed to $dest and $OPENROUTER_SITE_FUNCTION_NAME"
