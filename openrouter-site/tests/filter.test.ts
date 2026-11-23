import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SnapshotModel } from 'openrouter-models/core';
import { frontierIds, providerChoices, scopedModels, sortModels } from '../src/filter';
import { defaultState } from '../src/state';

function model(over: Partial<SnapshotModel> & { id: string }): SnapshotModel {
  return {
    name: over.id,
    author: over.id.split('/')[0] ?? '',
    created: 0,
    contextLength: 128000,
    promptPerM: 1,
    completionPerM: 2,
    intelligenceIndex: 30,
    popularityRank: 1,
    isVariant: false,
    isRouter: false,
    ...over,
  };
}

const models = [
  model({ id: 'openai/a', name: 'OpenAI: Alpha', intelligenceIndex: 50, promptPerM: 5, contextLength: 400000 }),
  model({ id: 'openai/b', intelligenceIndex: 40, promptPerM: 6 }),
  model({ id: 'z-ai/glm', name: 'Z.ai: GLM', intelligenceIndex: 45, promptPerM: 1 }),
  model({ id: 'z-ai/glm:free', intelligenceIndex: 45, promptPerM: 0, isVariant: true }),
  model({ id: 'tiny/x', intelligenceIndex: 10 }),
  model({ id: 'other/y', intelligenceIndex: 35, contextLength: null }),
  model({ id: 'noindex/z', intelligenceIndex: null }),
];
const ids = (ms: readonly SnapshotModel[]) => ms.map((m) => m.id);

test('scopedModels applies providers, min index, variants, search and context', () => {
  const base = { ...defaultState(), providers: 'all' as const, minIndex: 20 };
  assert.deepEqual(ids(scopedModels(models, base)), ['openai/a', 'openai/b', 'z-ai/glm', 'other/y']);
  assert.deepEqual(ids(scopedModels(models, { ...base, variants: true, query: 'glm' })), ['z-ai/glm', 'z-ai/glm:free']);
  assert.deepEqual(ids(scopedModels(models, { ...base, query: 'alpha' })), ['openai/a']);
  assert.deepEqual(ids(scopedModels(models, { ...base, minContext: 200000 })), ['openai/a']);
  assert.deepEqual(ids(scopedModels(models, { ...base, providers: ['z-ai'] })), ['z-ai/glm']);
  assert.deepEqual(scopedModels(models, { ...base, providers: [] }), []);
});

test('frontierIds is the Pareto set over price and intelligence', () => {
  const scoped = models.filter((m) => !m.isVariant);
  assert.deepEqual([...frontierIds(scoped, 'prompt')].sort(), ['openai/a', 'z-ai/glm']);
});

test('providerChoices lists default providers first, then others with intelligence', () => {
  assert.deepEqual(providerChoices(models), ['openai', 'z-ai', 'other', 'tiny']);
});

test('sortModels keeps nulls last in both directions', () => {
  assert.equal(sortModels(models, 'context', true).at(-1)?.id, 'other/y');
  assert.equal(sortModels(models, 'context', false).at(-1)?.id, 'other/y');
  assert.deepEqual(ids(sortModels(models, 'intelligence', true)).slice(0, 2), ['openai/a', 'z-ai/glm']);
});
