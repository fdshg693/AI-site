import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FetchLike } from 'openrouter-models/core';
import { prepareSnapshot } from '../src/refresh';

function model(id: string) {
  return {
    id,
    name: id,
    created: 0,
    context_length: 1000,
    pricing: { prompt: '0.000001', completion: '0.000002' },
  };
}

function fakeFetch(body: unknown, status = 200): FetchLike {
  return async () => ({ ok: status < 400, status, statusText: 'x', json: async () => body });
}

test('writes when enough models are fetched', async () => {
  const data = Array.from({ length: 3 }, (_, i) => model(`a/m${i}`));
  const result = await prepareSnapshot({
    minModels: 3,
    now: new Date('2026-11-23T00:00:00Z'),
    fetch: fakeFetch({ data, total_count: 3 }),
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.snapshot.models.length, 3);
  assert.equal(result.snapshot.fetchedAt, '2026-11-23T00:00:00.000Z');
  assert.ok(result.body.endsWith('\n'));
  assert.deepEqual(JSON.parse(result.body), result.snapshot);
});

test('refuses when too few models are fetched', async () => {
  const result = await prepareSnapshot({ minModels: 5, fetch: fakeFetch({ data: [model('a/m')], total_count: 1 }) });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.reason, /too few models: 1 < 5/);
});

test('refuses when the request fails', async () => {
  const result = await prepareSnapshot({ fetch: fakeFetch({}, 503) });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.reason, /fetch failed: .*503/);
});

test('refuses when data is null', async () => {
  const result = await prepareSnapshot({ fetch: fakeFetch({ data: null }) });
  assert.equal(result.ok, false);
});
