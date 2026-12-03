# openrouter-site

OpenRouter のモデルを、価格と intelligence（Artificial Analysis 由来）で比較する静的サイト（Vite＋TypeScript、フレームワークなし）。旧 `model-select` の HTML レポートを引き継ぎ、複雑な比較をここに寄せている。手元で最新を見るだけなら CLI（[tools/openrouter](../../tools/openrouter/README.md) の `openrouter-models`）を使う。

## 画面

- **ランク表** — 入力重視・出力重視の 2 軸それぞれで、intelligence の bucket ごとに価格の安い順。bucket 幅と「Pareto のみ／フル表示」を切り替えられる（旧レポートと同じ）
- **散布図** — 価格（対数）× intelligence。Pareto フロンティアを結んで強調し、点のクリックで比較に追加する
- **一覧** — 絞り込み後の全モデル。列見出しで並べ替え、領域別指数（engineering など）を行ごとに展開できる
- **並べ比較** — 選んだモデルを列に並べ、行ごとに最良値を太字にする。領域別指数もここで並ぶ

提供元・intelligence 下限・ID と名前の検索・context 下限・variant を含めるかで絞り込める。状態は URL クエリに入るので、URL をそのまま共有できる。クエリなしで開いたときは前回の状態（`localStorage`）を復元する。

## データ

- 読むのは同一オリジンの `data/models.json`（core の `Snapshot` 型）だけ。本番では refresher Lambda（`refresher/`）が 6 時間ごとに S3 に書く。ブラウザから OpenRouter は叩かない。
- 比較の計算は `openrouter-models/core`（`tools/openrouter/src/core`）をブラウザで呼んで行う。`site/` 単体の clone では解決できないので、アンブレラ（fdshg693/AI）から作業する。

## ローカル開発

アンブレラのルートで:

```sh
pnpm install
just openrouter-site-snapshot   # OpenRouter に 1 リクエストして .local-data/models.json を作る（gitignore）
just openrouter-site-dev        # Vite の dev サーバー。/data/models.json は .local-data/ から配る
just openrouter-site-check      # typecheck・test・build
```

`.local-data/` は Vite の dev / preview サーバーだけが `/data/models.json` として配る。`pnpm build` の `dist/` には `data/` を含めない（本番では S3 の別 prefix で、Lambda だけが書く）。

## デプロイ

公開 URL: https://d36nsp4c98enq3.cloudfront.net/

AWS（S3＋CloudFront＋定期更新 Lambda、月 $0.00〜0.01）に置く。`main` への push で `.github/workflows/openrouter-site.yml` がビルドして `scripts/deploy.sh` で同期する。構成・初回の準備・費用の前提は [infra/README.md](infra/README.md)。

## ファイル

- `src/state.ts` — 画面の状態と URL クエリの相互変換（テストあり）
- `src/filter.ts` — core のスコープ・検索・Pareto を組み合わせた絞り込みと列ソート（テストあり）
- `src/views/` — ランク表・散布図（SVG）・一覧・並べ比較
- `scripts/snapshot.ts` — ローカル用スナップショットの生成（Lambda と同じ `fetchModels` → `buildSnapshot`）
- `scripts/deploy.sh` — `dist/` と refresher のバンドルを AWS に置く（workflow と `just openrouter-site-deploy` が呼ぶ）
- `refresher/` — 定期更新 Lambda（`src/refresh.ts` が取得と書き込み判定、`src/handler.ts` が S3 への書き込み）。tsup で core ごと `dist/index.mjs` にバンドルする
- `infra/` — Terraform（[infra/README.md](infra/README.md)）
