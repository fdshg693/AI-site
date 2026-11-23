// ローカル開発用に .local-data/models.json を作る。refresher Lambda と同じ core の関数（fetchModels → buildSnapshot）を使う。
// 認証なしで OpenRouter に 1 リクエスト（全件 1 ページ）を送る。
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSnapshot, fetchModels } from 'openrouter-models/core';

const outFile = fileURLToPath(new URL('../.local-data/models.json', import.meta.url));

const { models, totalCount } = await fetchModels();
const snapshot = buildSnapshot(models, { fetchedAt: new Date(), totalCount });
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, `${JSON.stringify(snapshot)}\n`);
console.log(`wrote ${snapshot.models.length} models (${snapshot.fetchedAt}) to ${outFile}`);
