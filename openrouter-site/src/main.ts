import './styles.css';
import {
  ATTRIBUTION,
  ATTRIBUTION_URL,
  DEFAULT_PROVIDERS,
  providerLabel,
  type Snapshot,
  type SnapshotModel,
} from 'openrouter-models/core';
import { providerChoices, scopedModels } from './filter';
import { clear, formatDateTime, h } from './format';
import { parseState, serializeState, type State, type ViewName } from './state';
import { readStorage, STATE_STORAGE_KEY, writeStorage } from './storage';
import { initTheme } from './theme';
import type { ViewContext } from './views/common';
import { renderCompare } from './views/compare';
import { renderList } from './views/list';
import { renderRanking } from './views/ranking';
import { renderScatter } from './views/scatter';

// データは同一オリジンのスナップショットだけを読む。取れなくても OpenRouter へ直接は取りに行かない
// （訪問者数に比例して OpenRouter へのリクエストが増えるのを防ぐ）。
const SNAPSHOT_URL = './data/models.json';

const VIEW_LABELS: Record<ViewName, string> = { ranking: 'ランク表', scatter: '散布図', list: '一覧', compare: '並べ比較' };
const CONTEXT_CHOICES = [0, 32_000, 128_000, 200_000, 1_000_000];

function $<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} not found`);
  return el as T;
}

async function loadSnapshot(): Promise<Snapshot> {
  const response = await fetch(SNAPSHOT_URL, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`スナップショットを取得できませんでした（HTTP ${response.status}）`);
  const body = (await response.json()) as Partial<Snapshot>;
  if (body.schemaVersion !== 1 || !Array.isArray(body.models)) {
    throw new Error('スナップショットの形式が想定と違います（schemaVersion 1 ではありません）');
  }
  return body as Snapshot;
}

function initialState(): State {
  const fromUrl = window.location.search.replace(/^\?/, '');
  return parseState(fromUrl || readStorage(STATE_STORAGE_KEY) || '');
}

function showError(message: string): void {
  const main = $('content');
  clear(main);
  main.append(
    h(
      'div',
      { class: 'error', role: 'alert' },
      h('strong', {}, 'データを読み込めませんでした。'),
      h('p', {}, message),
      h('p', { class: 'muted' }, 'スナップショットは定期的に更新されます。しばらくしてから再読み込みしてください。'),
    ),
  );
  $('controls').hidden = true;
}

function start(snapshot: Snapshot): void {
  const models: readonly SnapshotModel[] = snapshot.models;
  const choices = providerChoices(models);
  let state = initialState();

  const fetchedAt = $('fetched-at');
  fetchedAt.setAttribute('datetime', snapshot.fetchedAt);
  fetchedAt.textContent = formatDateTime(snapshot.fetchedAt);
  $('footer-fetched-at').textContent = `${formatDateTime(snapshot.fetchedAt)}（全 ${snapshot.totalCount} 件）`;

  // --- コントロール（1 回だけ作り、状態変更で値を同期する。入力中のフォーカスを奪わない） ---
  const providerBox = $('provider-filters');
  const providerInputs = new Map<string, HTMLInputElement>();
  for (const slug of choices) {
    const input = h('input', { type: 'checkbox', value: slug });
    input.addEventListener('change', () => {
      const current = state.providers === 'all' ? [...choices] : state.providers;
      const next = input.checked ? [...current, slug] : current.filter((s) => s !== slug);
      update({ providers: next.length === choices.length ? 'all' : next });
    });
    providerInputs.set(slug, input);
    const isDefault = (DEFAULT_PROVIDERS as readonly string[]).includes(slug);
    providerBox.append(h('label', { class: isDefault ? 'default' : null }, input, ` ${providerLabel(slug)}`));
  }
  $('providers-default').addEventListener('click', () => update({ providers: [...DEFAULT_PROVIDERS] }));
  $('providers-all').addEventListener('click', () => update({ providers: 'all' }));
  $('providers-none').addEventListener('click', () => update({ providers: [] }));

  const minInput = $<HTMLInputElement>('min-index');
  const stepInput = $<HTMLInputElement>('bucket-step');
  const queryInput = $<HTMLInputElement>('query');
  const contextSelect = $<HTMLSelectElement>('min-context');
  const variantsInput = $<HTMLInputElement>('variants');
  for (const value of CONTEXT_CHOICES) {
    contextSelect.append(
      h('option', { value }, value === 0 ? '指定なし' : `${value >= 1_000_000 ? `${value / 1_000_000}M` : `${value / 1000}K`} 以上`),
    );
  }

  minInput.addEventListener('input', () => {
    const n = Number(minInput.value);
    if (minInput.value !== '' && Number.isFinite(n) && n >= 0) update({ minIndex: n });
  });
  stepInput.addEventListener('input', () => {
    const n = Number(stepInput.value);
    if (Number.isFinite(n) && n > 0) update({ step: n });
  });
  queryInput.addEventListener('input', () => update({ query: queryInput.value }));
  contextSelect.addEventListener('change', () => update({ minContext: Number(contextSelect.value) }));
  variantsInput.addEventListener('change', () => update({ variants: variantsInput.checked }));
  document.querySelectorAll<HTMLInputElement>('input[name="mode"]').forEach((input) =>
    input.addEventListener('change', () => update({ mode: input.value === 'full' ? 'full' : 'pareto' })),
  );
  document.querySelectorAll<HTMLInputElement>('input[name="axis"]').forEach((input) =>
    input.addEventListener('change', () => update({ axis: input.value === 'completion' ? 'completion' : 'prompt' })),
  );

  const tabs = $('view-tabs');
  const tabButtons = new Map<ViewName, HTMLButtonElement>();
  for (const view of Object.keys(VIEW_LABELS) as ViewName[]) {
    const button = h('button', { type: 'button', role: 'tab', id: `tab-${view}` }, VIEW_LABELS[view]);
    button.addEventListener('click', () => update({ view }));
    tabButtons.set(view, button);
    tabs.append(button);
  }

  const syncControls = () => {
    const selected = new Set(state.providers === 'all' ? choices : state.providers);
    for (const [slug, input] of providerInputs) input.checked = selected.has(slug);
    if (document.activeElement !== minInput) minInput.value = String(state.minIndex);
    if (document.activeElement !== stepInput) stepInput.value = String(state.step);
    if (document.activeElement !== queryInput) queryInput.value = state.query;
    contextSelect.value = String(CONTEXT_CHOICES.includes(state.minContext) ? state.minContext : 0);
    variantsInput.checked = state.variants;
    document.querySelectorAll<HTMLInputElement>('input[name="mode"]').forEach((i) => (i.checked = i.value === state.mode));
    document.querySelectorAll<HTMLInputElement>('input[name="axis"]').forEach((i) => (i.checked = i.value === state.axis));
    for (const [view, button] of tabButtons) button.setAttribute('aria-selected', String(view === state.view));
    tabButtons.get('compare')!.textContent = `${VIEW_LABELS.compare}（${state.selected.length}）`;
    // ランク表は 2 軸とも出すので、価格軸の切り替えは散布図と一覧のときだけ出す。
    $('axis-control').hidden = state.view !== 'scatter' && state.view !== 'list';
    $('bucket-controls').hidden = state.view !== 'ranking';
    $('display-controls').hidden = state.view === 'compare';
  };

  // --- 結果の描画 ---
  const content = $('content');
  const summary = $('summary');

  const render = () => {
    const scoped = scopedModels(models, state);
    const ctx: ViewContext = { state, models, scoped, update };
    summary.textContent = `絞り込み後 ${scoped.length} 件（スナップショット全 ${models.length} 件中）`;
    const renderers: Record<ViewName, (c: ViewContext) => HTMLElement> = {
      ranking: renderRanking,
      scatter: renderScatter,
      list: renderList,
      compare: renderCompare,
    };
    const view = renderers[state.view](ctx);
    view.setAttribute('role', 'tabpanel');
    view.setAttribute('aria-labelledby', `tab-${state.view}`);
    content.replaceChildren(view);
  };

  function update(patch: Partial<State>): void {
    state = { ...state, ...patch };
    const query = serializeState(state);
    const url = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', url);
    writeStorage(STATE_STORAGE_KEY, query);
    syncControls();
    render();
  }

  // 散布図の色は CSS 変数なので描き直し不要だが、テーマ切り替えで SVG の文字幅が変わることがあるため再描画する。
  onThemeChange = () => {
    if (state.view === 'scatter') render();
  };
  update({});
}

function renderFooter(): void {
  const attribution = $('attribution');
  attribution.append(ATTRIBUTION, ' ', h('a', { href: ATTRIBUTION_URL, rel: 'noopener' }, 'artificialanalysis.ai'));
}

let onThemeChange = () => {};
initTheme($<HTMLButtonElement>('theme-toggle'), () => onThemeChange());
renderFooter();
loadSnapshot()
  .then(start)
  .catch((error: unknown) => showError(error instanceof Error ? error.message : String(error)));
