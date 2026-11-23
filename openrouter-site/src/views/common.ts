import type { SnapshotModel } from 'openrouter-models/core';
import { h } from '../format';
import { toggleSelected, type State } from '../state';

export type ViewContext = {
  state: State;
  /** スナップショットの全件。 */
  models: readonly SnapshotModel[];
  /** 絞り込み後（scopedModels）。 */
  scoped: readonly SnapshotModel[];
  update(patch: Partial<State>): void;
};

/** 行の先頭に置く「比較に追加」チェックボックス。 */
export function selectCell(ctx: ViewContext, model: Pick<SnapshotModel, 'id' | 'name'>): HTMLTableCellElement {
  const box = h('input', {
    type: 'checkbox',
    checked: ctx.state.selected.includes(model.id),
    'aria-label': `${model.name} を比較に追加`,
  });
  box.addEventListener('change', () => ctx.update({ selected: toggleSelected(ctx.state.selected, model.id) }));
  return h('td', { class: 'select' }, box);
}

export function modelCell(model: Pick<SnapshotModel, 'id' | 'name'>): HTMLTableCellElement {
  return h('td', { class: 'model' }, h('span', { class: 'model-name' }, model.name), h('code', {}, model.id));
}
