import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_PROVIDERS } from 'openrouter-models/core';
import { defaultState, parseState, serializeState, toggleSelected } from '../src/state';

test('empty query gives defaults and defaults serialize to empty', () => {
  const state = parseState('');
  assert.deepEqual(state, defaultState());
  assert.equal(serializeState(state), '');
});

test('round-trips every field', () => {
  const state = {
    ...defaultState(),
    view: 'scatter' as const,
    providers: ['openai', 'z-ai'],
    minIndex: 35,
    step: 5,
    mode: 'full' as const,
    axis: 'completion' as const,
    query: 'glm',
    minContext: 128000,
    variants: true,
    selected: ['openai/gpt-x', 'z-ai/glm-5'],
    sort: 'prompt' as const,
    desc: true,
  };
  const query = serializeState(state);
  assert.match(query, /p=openai,z-ai/);
  assert.deepEqual(parseState(query), state);
});

test('providers: * is all, empty is none, default set in any order is omitted', () => {
  assert.equal(parseState('p=*').providers, 'all');
  assert.deepEqual(parseState('p=').providers, []);
  assert.equal(serializeState({ ...defaultState(), providers: 'all' }), 'p=*');
  assert.equal(serializeState({ ...defaultState(), providers: [] }), 'p=');
  assert.equal(serializeState({ ...defaultState(), providers: [...DEFAULT_PROVIDERS].reverse() }), '');
});

test('invalid values fall back to defaults', () => {
  const state = parseState('v=nope&min=abc&step=0&mode=x&axis=y&ctx=-1&sort=zzz&desc=maybe');
  const d = defaultState();
  assert.equal(state.view, d.view);
  assert.equal(state.minIndex, d.minIndex);
  assert.equal(state.step, d.step);
  assert.equal(state.mode, d.mode);
  assert.equal(state.axis, d.axis);
  assert.equal(state.minContext, 0);
  assert.equal(state.sort, d.sort);
  assert.equal(state.desc, false);
});

test('sort direction defaults per column and only non-default direction is written', () => {
  assert.equal(parseState('sort=prompt').desc, false);
  assert.equal(parseState('sort=context').desc, true);
  assert.equal(serializeState({ ...defaultState(), sort: 'prompt', desc: false }), 'sort=prompt');
  assert.equal(serializeState({ ...defaultState(), sort: 'prompt', desc: true }), 'sort=prompt&desc=1');
});

test('toggleSelected adds at the end and removes', () => {
  assert.deepEqual(toggleSelected(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(toggleSelected(['a', 'b'], 'a'), ['b']);
});
