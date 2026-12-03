// 絞り込み後の全モデルの表（列ソート・領域別指数の展開）。散布図の値をホバーなしで読める表の役も持つ。
import { domainLabel, providerLabel, type SnapshotModel } from 'openrouter-models/core';
import { frontierIds, sortModels } from '../filter';
import { formatContext, formatDate, formatIndex, formatPrice, h } from '../format';
import { initialDescFor, type SortKey } from '../state';
import { modelCell, selectCell, type ViewContext } from './common';

const COLUMNS: { key: SortKey; label: string; num?: boolean }[] = [
  { key: 'name', label: 'モデル' },
  { key: 'author', label: '提供元' },
  { key: 'intelligence', label: 'intelligence', num: true },
  { key: 'prompt', label: '入力 $/M', num: true },
  { key: 'completion', label: '出力 $/M', num: true },
  { key: 'context', label: 'context', num: true },
  { key: 'popularity', label: '人気順', num: true },
  { key: 'created', label: '追加日', num: true },
];

function domainCell(model: SnapshotModel): HTMLTableCellElement {
  const entries = Object.entries(model.domainIndexes ?? {});
  if (entries.length === 0) return h('td', { class: 'muted' }, '—');
  const list = h('dl', { class: 'domains' });
  for (const [key, value] of entries.sort(([a], [b]) => a.localeCompare(b))) {
    list.append(h('dt', {}, domainLabel(key)), h('dd', {}, formatIndex(value)));
  }
  return h('td', {}, h('details', {}, h('summary', {}, `${entries.length} 領域`), list));
}

export function renderList(ctx: ViewContext): HTMLElement {
  const { state, scoped } = ctx;
  const frontier = frontierIds(scoped, state.axis);
  const headRow = h('tr', {}, h('th', { class: 'select' }, h('span', { class: 'visually-hidden' }, '比較')));
  for (const column of COLUMNS) {
    const active = state.sort === column.key;
    const button = h(
      'button',
      { type: 'button', class: 'sort' },
      column.label,
      h('span', { class: 'sort-mark', 'aria-hidden': 'true' }, active ? (state.desc ? '▼' : '▲') : ''),
    );
    button.addEventListener('click', () =>
      ctx.update(active ? { desc: !state.desc } : { sort: column.key, desc: initialDescFor(column.key) }),
    );
    headRow.append(
      h(
        'th',
        { class: column.num ? 'num' : null, 'aria-sort': active ? (state.desc ? 'descending' : 'ascending') : null },
        button,
      ),
    );
  }
  headRow.append(h('th', {}, `Pareto（${state.axis === 'prompt' ? '入力' : '出力'}）`), h('th', {}, '領域別'));

  const tbody = h('tbody');
  for (const m of sortModels(scoped, state.sort, state.desc)) {
    tbody.append(
      h(
        'tr',
        { class: state.selected.includes(m.id) ? 'is-selected' : null },
        selectCell(ctx, m),
        modelCell(m),
        h('td', {}, providerLabel(m.author)),
        h('td', { class: 'num' }, formatIndex(m.intelligenceIndex)),
        h('td', { class: 'num' }, formatPrice(m.promptPerM)),
        h('td', { class: 'num' }, formatPrice(m.completionPerM)),
        h('td', { class: 'num' }, formatContext(m.contextLength)),
        h('td', { class: 'num' }, String(m.popularityRank)),
        h('td', { class: 'num' }, formatDate(m.created)),
        h('td', {}, frontier.has(m.id) ? h('span', { class: 'badge' }, 'Pareto') : ''),
        domainCell(m),
      ),
    );
  }
  return h(
    'div',
    { class: 'list' },
    h('p', { class: 'muted' }, '列見出しで並べ替え。Pareto は絞り込み後の全体で、価格と intelligence の両方で負けないモデル。'),
    h('div', { class: 'table-scroll' }, h('table', {}, h('thead', {}, headRow), tbody)),
  );
}
