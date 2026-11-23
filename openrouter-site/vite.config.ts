import { createReadStream, existsSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

// 本番の data/models.json は refresher Lambda が S3 の別 prefix に書く。dist/ に data/ を含めないため、
// ローカルのスナップショットは public/ ではなく .local-data/ に置き、dev / preview サーバーだけが配る。
const SNAPSHOT_FILE = fileURLToPath(new URL('./.local-data/models.json', import.meta.url));

function localSnapshot(): Plugin {
  const handler = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (req.url?.split('?')[0] !== '/data/models.json') return next();
    if (!existsSync(SNAPSHOT_FILE)) {
      res.statusCode = 404;
      res.end('snapshot not found: run `pnpm --filter openrouter-site snapshot`');
      return;
    }
    res.setHeader('content-type', 'application/json; charset=utf-8');
    createReadStream(SNAPSHOT_FILE).pipe(res);
  };
  return {
    name: 'openrouter-local-snapshot',
    configureServer: (server) => void server.middlewares.use(handler),
    configurePreviewServer: (server) => void server.middlewares.use(handler),
  };
}

export default defineConfig({
  base: './',
  plugins: [localSnapshot()],
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022' },
});
