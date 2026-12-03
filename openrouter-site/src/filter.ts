// 状態に応じたモデルの絞り込みと並べ替え。判定そのものは core（スコープ・検索・Pareto・価格）を組み合わせるだけにする。
import {
  DEFAULT_PROVIDERS,
  filterByText,
  filterInScope,
  filterParetoFrontier,
  priceOf,
  type PriceField,
  type SnapshotModel,
} from 'openrouter-models/core';
import type { SortKey, State } from './state';

/** スコープ（プロバイダ・下限・variant）→ 検索 → context 下限の順で絞る。 */
export function scopedModels(models: readonly SnapshotModel[], state: State): SnapshotModel[] {
  const inScope = filterInScope(models, {
    minIntelligence: state.minIndex,
    providers: state.providers === 'all' ? undefined : state.providers,
    includeVariants: state.variants,
  });
  const matched = filterByText(inScope, state.query);
  if (!(state.minContext > 0)) return matched;
  return matched.filter((m) => m.contextLength !== null && m.contextLength >= state.minContext);
}

/** 価格と intelligence がそろったモデルの、全体での Pareto フロンティアの ID（散布図と一覧の印）。 */
export function frontierIds(models: readonly SnapshotModel[], field: PriceField): Set<string> {
  const comparable = models.filter((m) => priceOf(m, field) !== null && m.intelligenceIndex !== null);
  const frontier = filterParetoFrontier(
    comparable,
    (m) => priceOf(m, field) as number,
    (m) => m.intelligenceIndex as number,
  );
  return new Set(frontier.map((m) => m.id));
}

/**
 * プロバイダの選択肢。intelligence を持つモデルがある作成組織だけを出す（それ以外は比較に出てこない）。
 * 既定の 9 系統を先に、残りは名前順。
 */
export function providerChoices(models: readonly SnapshotModel[]): string[] {
  const authors = new Set(models.filter((m) => m.intelligenceIndex !== null && m.author).map((m) => m.author));
  const defaults = DEFAULT_PROVIDERS.filter((slug) => authors.has(slug));
  const rest = [...authors].filter((slug) => !(DEFAULT_PROVIDERS as readonly string[]).includes(slug)).sort();
  return [...defaults, ...rest];
}

function sortValue(m: SnapshotModel, key: SortKey): number | string | null {
  switch (key) {
    case 'name':
      return m.name.toLowerCase();
    case 'author':
      return m.author;
    case 'intelligence':
      return m.intelligenceIndex;
    case 'prompt':
      return m.promptPerM;
    case 'completion':
      return m.completionPerM;
    case 'context':
      return m.contextLength;
    case 'popularity':
      return m.popularityRank;
    case 'created':
      return m.created || null;
  }
}

/** 一覧の列ソート。値の無いもの（null）は向きにかかわらず末尾、同値は ID 順。 */
export function sortModels(models: readonly SnapshotModel[], key: SortKey, desc: boolean): SnapshotModel[] {
  return [...models].sort((a, b) => {
    const va = sortValue(a, key);
    const vb = sortValue(b, key);
    if (va === null && vb !== null) return 1;
    if (vb === null && va !== null) return -1;
    if (va !== null && vb !== null && va !== vb) {
      const cmp = va < vb ? -1 : 1;
      return desc ? -cmp : cmp;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}
