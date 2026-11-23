import { defineConfig } from 'tsup';

// Lambda（nodejs24.x）に置く 1 ファイル（dist/index.mjs、ハンドラは index.handler）。
// core（workspace の TS ソース）は同梱し、@aws-sdk/* はランタイム同梱の SDK v3 を使うので外す。
export default defineConfig({
  entry: { index: 'src/handler.ts' },
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  outExtension: () => ({ js: '.mjs' }),
  clean: true,
  bundle: true,
  noExternal: ['openrouter-models'],
  external: [/^@aws-sdk\//],
  minify: false,
  sourcemap: false,
});
