// 選んだモデルを列に並べる比較表。選択は絞り込みと無関係に保つ（全件から引く）。
import { availableDomains, domainLabel, providerLabel, type SnapshotModel } from 'openrouter-models/core';
import { formatContext, formatDate, formatIndex, formatPrice, h } from '../format';
import type { ViewContext } from './common';

type Row = {
  label: string;
  value: (m: SnapshotModel) => number | null;
  format: (v: number | null) => string;
  /** 良い向き。指定があれば最良の値を強調する。 */
  better?: 'high' | 'low';
};

const BASE_ROWS: Row[] = [
  { label: 'intelligence', value: (m) => m.intelligenceIndex, format: formatIndex, better: 'high' },
  { label: '入力 $/M', value: (m) => m.promptPerM, format: formatPrice, better: 'low' },
  { label: '出力 $/M', value: (m) => m.completionPerM, format: formatPrice, better: 'low' },
  { label: 'context', value: (m) => m.contextLength, format: formatContext, better: 'high' },
  { label: '人気順', value: (m) => m.popularityRank, format: (v) => (v === null ? '—' : String(v)), better: 'low' },
  { label: '追加日', value: (m) => m.created || null, format: (v) => formatDate(v ?? 0) },
];

function bestOf(values: (number | null)[], better: 'high' | 'low'): number | null {
  const present = values.filter((v): v is number => v !== null);
  if (present.length < 2) return null;
  return better === 'high' ? Math.max(...present) : Math.min(...present);
}

export function renderCompare(ctx: ViewContext): HTMLElement {
  const byId = new Map(ctx.models.map((m) => [m.id, m]));
  const chosen = ctx.state.selected.map((id) => byId.get(id)).filter((m): m is SnapshotModel => m !== undefined);
  const missing = ctx.state.selected.filter((id) => !byId.has(id));
  if (chosen.length === 0 && missing.length === 0) {
    return h(
      'div',
      { class: 'compare' },
      h('p', { class: 'empty' }, 'まだ選んでいません。ランク表・一覧のチェックボックスか、散布図の点のクリックで比較に追加できます（絞り込みを変えても選択は残ります）。'),
    );
  }

  const rows: Row[] = [
    ...BASE_ROWS,
    ...availableDomains(chosen).map<Row>((key) => ({
      label: domainLabel(key),
      value: (m) => m.domainIndexes?.[key] ?? null,
      format: formatIndex,
      better: 'high',
    })),
  ];

  const headRow = h('tr', {}, h('th', {}, ''));
  for (const m of chosen) {
    const remove = h('button', { type: 'button', class: 'remove', 'aria-label': `${m.name} を比較から外す` }, '×');
    remove.addEventListener('click', () => ctx.update({ selected: ctx.state.selected.filter((id) => id !== m.id) }));
    headRow.append(
      h(
        'th',
        { scope: 'col' },
        h('span', { class: 'model-name' }, m.name),
        remove,
        h('code', {}, m.id),
        h('span', { class: 'muted' }, providerLabel(m.author)),
      ),
    );
  }
  const tbody = h('tbody');
  for (const row of rows) {
    const values = chosen.map(row.value);
    const best = row.better ? bestOf(values, row.better) : null;
    const tr = h('tr', {}, h('th', { scope: 'row' }, row.label));
    values.forEach((v) => tr.append(h('td', { class: v !== null && v === best ? 'num best' : 'num' }, row.format(v))));
    tbody.append(tr);
  }

  const clearButton = h('button', { type: 'button' }, '選択をすべて外す');
  clearButton.addEventListener('click', () => ctx.update({ selected: [] }));

  return h(
    'section',
    { class: 'compare' },
    h('div', { class: 'section-head' }, h('p', { class: 'muted' }, '選んだモデルを列に並べる（選んだ順）。'), clearButton),
    missing.length
      ? h('p', { class: 'muted' }, `スナップショットに無いモデル: ${missing.join(', ')}`)
      : null,
    chosen.length
      ? h(
          'div',
          { class: 'table-scroll' },
          h('table', { class: 'compare-table' }, h('thead', {}, headRow), tbody),
        )
      : null,
    h('p', { class: 'muted' }, '太字は行ごとの最良値（価格・人気順は小さいほど、それ以外は大きいほど良い）。'),
  );
}
