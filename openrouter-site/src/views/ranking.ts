// 旧 model-select の HTML レポートの引き継ぎ: 入力重視・出力重視の 2 軸それぞれで、intelligence の bucket ごとに価格の安い順に並べる。
import { buildAxisView, type AxisBucket, type PriceField } from 'openrouter-models/core';
import { formatIndex, formatPrice, h } from '../format';
import { modelCell, selectCell, type ViewContext } from './common';

const AXES: { field: PriceField; title: string }[] = [
  { field: 'prompt', title: '入力重視（入力価格の安い順）' },
  { field: 'completion', title: '出力重視（出力価格の安い順）' },
];

function bucketTable(ctx: ViewContext, bucket: AxisBucket): HTMLElement {
  const tbody = h('tbody');
  for (const row of bucket.rows) {
    tbody.append(
      h(
        'tr',
        { class: ctx.state.selected.includes(row.id) ? 'is-selected' : null },
        selectCell(ctx, row),
        modelCell(row),
        h('td', { class: 'num' }, formatIndex(row.intelligenceIndex)),
        h('td', { class: 'num' }, formatPrice(row.pricePerM)),
      ),
    );
  }
  return h(
    'div',
    { class: 'bucket' },
    h('h4', {}, `intelligence [${formatIndex(bucket.low)}, ${formatIndex(bucket.high)})`),
    h(
      'div',
      { class: 'table-scroll' },
      h(
        'table',
        {},
        h(
          'thead',
          {},
          h(
            'tr',
            {},
            h('th', { class: 'select' }, h('span', { class: 'visually-hidden' }, '比較')),
            h('th', {}, 'モデル'),
            h('th', { class: 'num' }, 'intelligence'),
            h('th', { class: 'num' }, '$/M tokens'),
          ),
        ),
        tbody,
      ),
    ),
  );
}

export function renderRanking(ctx: ViewContext): HTMLElement {
  const { state, scoped } = ctx;
  const root = h('div', { class: 'ranking' });
  for (const axis of AXES) {
    const view = buildAxisView(scoped, {
      priceField: axis.field,
      minimum: state.minIndex,
      step: state.step,
      paretoOnly: state.mode === 'pareto',
    });
    const shown = view.reduce((sum, bucket) => sum + bucket.rows.length, 0);
    const section = h(
      'section',
      { class: 'axis' },
      h('h3', {}, axis.title),
      h('p', { class: 'muted' }, `${shown} 件を表示（${state.mode === 'pareto' ? 'bucket 内の Pareto のみ' : 'フル表示'}）`),
    );
    if (view.length === 0) section.append(h('p', { class: 'empty' }, '条件に合うモデルがありません。'));
    for (const bucket of view) section.append(bucketTable(ctx, bucket));
    root.append(section);
  }
  return root;
}
