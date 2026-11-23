@./README.md

## 規約

- ブラウザから OpenRouter を叩かない。データは同一オリジンの `data/models.json`（スナップショット）だけを読む。取れないときはエラー表示にし、直接取得にフォールバックしない（訪問者数に比例して OpenRouter へのリクエストが増えるため）。
- 比較のロジック（価格・スコープ・Pareto・bucket・検索・領域別指数の見出し）は `tools/openrouter/src/core` に書き、ここでは呼ぶだけにする。サイト固有なのは画面の状態（`src/state.ts`）と、core の組み合わせ（`src/filter.ts`）だけ。
- 本番の `data/` は refresher Lambda だけが書く。`dist/` に `data/` を含めない（ローカルのスナップショットは `.local-data/` に置き、Vite の dev / preview サーバーだけが配る）。
- データ由来の文字列（モデル名・ID）は `textContent` で入れ、`innerHTML` を使わない。`localStorage` は `src/storage.ts` の try/catch 付きの関数だけで触る。
- 散布図は外部 CDN・グラフライブラリを使わず SVG で描く。色はプロバイダ別にせず役割（Pareto・選択中・その他）で付ける。
- intelligence と領域別指数は Artificial Analysis 由来なので、フッタの帰属表示（core の `ATTRIBUTION`）を消さない。
