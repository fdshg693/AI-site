// スナップショットの取得と書き込み判定。S3 に依存しない部分をハンドラから分けてテストする。
import { buildSnapshot, fetchModels, type FetchLike, type Snapshot } from 'openrouter-models/core';

/** これより少ない件数しか取れなかったときは上書きしない（2026-11 時点で約 480 件）。 */
export const DEFAULT_MIN_MODELS = 100;

export type RefreshResult =
  | { ok: true; snapshot: Snapshot; body: string }
  | { ok: false; reason: string };

export async function prepareSnapshot(options: {
  minModels?: number;
  now?: Date;
  fetch?: FetchLike;
}): Promise<RefreshResult> {
  const minModels = options.minModels ?? DEFAULT_MIN_MODELS;
  let fetched;
  try {
    fetched = await fetchModels({ fetch: options.fetch });
  } catch (error) {
    return { ok: false, reason: `fetch failed: ${error instanceof Error ? error.message : String(error)}` };
  }
  const snapshot = buildSnapshot(fetched.models, { fetchedAt: options.now ?? new Date(), totalCount: fetched.totalCount });
  if (snapshot.models.length < minModels) {
    return { ok: false, reason: `too few models: ${snapshot.models.length} < ${minModels}` };
  }
  return { ok: true, snapshot, body: `${JSON.stringify(snapshot)}\n` };
}
