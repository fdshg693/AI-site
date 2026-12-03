// 画面の状態と URL クエリの相互変換。DOM に触れない（tests/state.test.ts で検査する）。
// 状態の正本は URL クエリ。localStorage には同じクエリ文字列を保存し、クエリなしで開いたときに復元する。
import { DEFAULT_BUCKET_STEP, DEFAULT_MIN_INTELLIGENCE, DEFAULT_PROVIDERS, type PriceField } from 'openrouter-models/core';

export const VIEWS = ['ranking', 'scatter', 'list', 'compare'] as const;
export type ViewName = (typeof VIEWS)[number];

export const SORT_KEYS = [
  'name',
  'author',
  'intelligence',
  'prompt',
  'completion',
  'context',
  'popularity',
  'created',
] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export type DisplayMode = 'pareto' | 'full';

export type State = {
  view: ViewName;
  /** `'all'` は全プロバイダ。配列は作成組織の slug。 */
  providers: 'all' | string[];
  minIndex: number;
  step: number;
  mode: DisplayMode;
  /** 散布図の横軸と、一覧の Pareto 印の基準にする価格。 */
  axis: PriceField;
  query: string;
  /** context length の下限（0 は絞らない）。 */
  minContext: number;
  variants: boolean;
  /** 並べ比較に選んだモデル ID（選んだ順）。 */
  selected: string[];
  sort: SortKey;
  desc: boolean;
};

export const DEFAULT_STATE: Readonly<State> = Object.freeze({
  view: 'ranking',
  providers: [...DEFAULT_PROVIDERS],
  minIndex: DEFAULT_MIN_INTELLIGENCE,
  step: DEFAULT_BUCKET_STEP,
  mode: 'pareto',
  axis: 'prompt',
  query: '',
  minContext: 0,
  variants: false,
  selected: [],
  sort: 'intelligence',
  desc: true,
});

export function defaultState(): State {
  return { ...DEFAULT_STATE, providers: [...(DEFAULT_STATE.providers as string[])], selected: [] };
}

/** 一覧の列ソートで、最初に押したときの向き（指標・context は高い順、価格・人気順・名前は昇順）。 */
export function initialDescFor(key: SortKey): boolean {
  return key === 'intelligence' || key === 'context' || key === 'created';
}

function splitList(value: string): string[] {
  return [...new Set(value.split(',').map((part) => part.trim()).filter(Boolean))];
}

function finiteNumber(value: string | null, fallback: number, min: number, max = Infinity): number {
  if (value === null || value.trim() === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
}

function oneOf<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** URL クエリから状態を作る。不正値は既定値に戻す（共有 URL が壊れていても画面は出す）。 */
export function parseState(search: string | URLSearchParams): State {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const state = defaultState();
  state.view = oneOf(params.get('v'), VIEWS, state.view);
  const providers = params.get('p');
  if (providers !== null) state.providers = providers.trim() === '*' ? 'all' : splitList(providers);
  state.minIndex = finiteNumber(params.get('min'), state.minIndex, 0, 100);
  state.step = finiteNumber(params.get('step'), state.step, Number.MIN_VALUE, 100);
  state.mode = oneOf(params.get('mode'), ['pareto', 'full'] as const, state.mode);
  state.axis = oneOf(params.get('axis'), ['prompt', 'completion'] as const, state.axis);
  state.query = params.get('q') ?? '';
  state.minContext = finiteNumber(params.get('ctx'), 0, 0);
  state.variants = params.get('var') === '1';
  const selected = params.get('sel');
  if (selected !== null) state.selected = splitList(selected);
  state.sort = oneOf(params.get('sort'), SORT_KEYS, state.sort);
  const desc = params.get('desc');
  state.desc = desc === null ? initialDescFor(state.sort) : desc === '1';
  return state;
}

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((item) => set.has(item));
}

/** 状態を URL クエリにする。既定値と同じ項目は省く（共有 URL を短くする）。 */
export function serializeState(state: State): string {
  const params = new URLSearchParams();
  const d = DEFAULT_STATE;
  if (state.view !== d.view) params.set('v', state.view);
  if (state.providers === 'all') params.set('p', '*');
  else if (!sameSet(state.providers, d.providers as string[])) params.set('p', state.providers.join(','));
  if (state.minIndex !== d.minIndex) params.set('min', String(state.minIndex));
  if (state.step !== d.step) params.set('step', String(state.step));
  if (state.mode !== d.mode) params.set('mode', state.mode);
  if (state.axis !== d.axis) params.set('axis', state.axis);
  if (state.query.trim()) params.set('q', state.query.trim());
  if (state.minContext > 0) params.set('ctx', String(state.minContext));
  if (state.variants) params.set('var', '1');
  if (state.selected.length) params.set('sel', state.selected.join(','));
  if (state.sort !== d.sort) params.set('sort', state.sort);
  if (state.desc !== initialDescFor(state.sort)) params.set('desc', state.desc ? '1' : '0');
  // URLSearchParams はカンマと / をエスケープするが、読みやすさのため戻す（クエリ値の中でも安全）。
  return params.toString().replace(/%2C/gi, ',').replace(/%2F/gi, '/');
}

/** 選択の切り替え（あれば外し、無ければ末尾に足す）。 */
export function toggleSelected(selected: readonly string[], id: string): string[] {
  return selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
}
