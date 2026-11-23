// 価格（対数軸）× intelligence の散布図。外部ライブラリを使わず SVG で描く。
// 色はプロバイダではなく役割で付ける: Pareto フロンティア＝series-1（青）、選択中＝series-2（橙）の輪、その他＝muted。
// 9 系統を色で分けると散布図（全ペア比較）の判別限界を超えるため、プロバイダはツールチップと一覧の表で見せる。
import { priceOf, providerLabel, type SnapshotModel } from 'openrouter-models/core';
import { frontierIds } from '../filter';
import { formatContext, formatIndex, formatPrice, h } from '../format';
import { toggleSelected } from '../state';
import type { ViewContext } from './common';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MARGIN = { top: 16, right: 20, bottom: 48, left: 52 };
const HEIGHT = 440;
const HIT_RADIUS = 24;

type Point = { model: SnapshotModel; price: number; index: number; x: number; y: number; onFrontier: boolean };

function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  return el;
}

/** 対数軸の目盛り（1・2・5 × 10^n のうち範囲内。狭いときは 10^n だけ）。 */
function logTicks(min: number, max: number, dense: boolean): number[] {
  const ticks: number[] = [];
  for (let exp = Math.floor(Math.log10(min)); exp <= Math.ceil(Math.log10(max)); exp++) {
    for (const mantissa of dense ? [1, 2, 5] : [1]) {
      const value = mantissa * 10 ** exp;
      if (value >= min && value <= max) ticks.push(value);
    }
  }
  return ticks;
}

function linearTicks(min: number, max: number, count = 6): number[] {
  const raw = (max - min) / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

export function renderScatter(ctx: ViewContext): HTMLElement {
  const { state, scoped } = ctx;
  const field = state.axis;
  const frontier = frontierIds(scoped, field);
  const raw = scoped
    .map((model) => ({ model, price: priceOf(model, field), index: model.intelligenceIndex }))
    .filter((p): p is { model: SnapshotModel; price: number; index: number } => p.price !== null && p.index !== null);

  const root = h('div', { class: 'scatter' });
  const axisLabel = field === 'prompt' ? '入力価格' : '出力価格';
  root.append(
    h(
      'div',
      { class: 'legend', role: 'list' },
      h('span', { class: 'legend-item', role: 'listitem' }, h('span', { class: 'swatch frontier' }), 'Pareto フロンティア'),
      h('span', { class: 'legend-item', role: 'listitem' }, h('span', { class: 'swatch other' }), 'その他'),
      h('span', { class: 'legend-item', role: 'listitem' }, h('span', { class: 'swatch selected' }), '比較に選択中'),
    ),
  );
  if (raw.length === 0) {
    root.append(h('p', { class: 'empty' }, '価格と intelligence がそろったモデルがありません。'));
    return root;
  }

  // 0 円のモデルは対数軸に置けないので、正の最小価格の半分を左端にしてそこへ寄せる。
  const positive = raw.map((p) => p.price).filter((v) => v > 0);
  const minPositive = positive.length ? Math.min(...positive) : 0.01;
  const xMin = minPositive / 2;
  const xMax = Math.max(...raw.map((p) => p.price), minPositive * 2) * 1.3;
  const indexes = raw.map((p) => p.index);
  const yMin = Math.max(0, Math.floor(Math.min(...indexes) / 5) * 5 - 2);
  const yMax = Math.ceil(Math.max(...indexes) / 5) * 5 + 2;

  const figure = h('figure', { class: 'chart' });
  const host = h('div', { class: 'chart-host' });
  const tooltip = h('div', { class: 'tooltip', role: 'status', hidden: true });
  figure.append(
    host,
    h(
      'figcaption',
      { class: 'muted' },
      `横軸: ${axisLabel}（$/M tokens・対数）、縦軸: intelligence。点をクリックすると比較に追加/解除。値の一覧は「一覧」タブ。`,
    ),
  );
  root.append(figure);

  const draw = () => {
    const width = Math.max(320, host.clientWidth || 800);
    const plotW = width - MARGIN.left - MARGIN.right;
    const plotH = HEIGHT - MARGIN.top - MARGIN.bottom;
    const lx = (v: number) => Math.log10(Math.max(v, xMin));
    const sx = (v: number) => MARGIN.left + ((lx(v) - lx(xMin)) / (lx(xMax) - lx(xMin))) * plotW;
    const sy = (v: number) => MARGIN.top + (1 - (v - yMin) / (yMax - yMin)) * plotH;

    const points: Point[] = raw.map((p) => ({
      ...p,
      x: sx(p.price),
      y: sy(p.index),
      onFrontier: frontier.has(p.model.id),
    }));

    const chart = svg('svg', {
      viewBox: `0 0 ${width} ${HEIGHT}`,
      width,
      height: HEIGHT,
      role: 'img',
      'aria-label': `${axisLabel}と intelligence の散布図（${points.length} モデル、うち Pareto ${frontier.size}）`,
    });

    const grid = svg('g', { class: 'grid' });
    for (const t of linearTicks(yMin, yMax)) {
      const y = sy(t);
      grid.append(svg('line', { x1: MARGIN.left, x2: width - MARGIN.right, y1: y, y2: y }));
      const label = svg('text', { x: MARGIN.left - 8, y: y + 4, 'text-anchor': 'end', class: 'tick' });
      label.textContent = String(t);
      grid.append(label);
    }
    for (const t of logTicks(xMin, xMax, plotW >= 560)) {
      const x = sx(t);
      grid.append(svg('line', { x1: x, x2: x, y1: MARGIN.top, y2: HEIGHT - MARGIN.bottom, class: 'vgrid' }));
      const label = svg('text', { x, y: HEIGHT - MARGIN.bottom + 18, 'text-anchor': 'middle', class: 'tick' });
      label.textContent = t >= 1 ? `$${t}` : `$${t.toPrecision(1)}`;
      grid.append(label);
    }
    grid.append(
      svg('line', {
        x1: MARGIN.left,
        x2: width - MARGIN.right,
        y1: HEIGHT - MARGIN.bottom,
        y2: HEIGHT - MARGIN.bottom,
        class: 'baseline',
      }),
    );
    const xTitle = svg('text', { x: MARGIN.left + plotW / 2, y: HEIGHT - 8, 'text-anchor': 'middle', class: 'axis-title' });
    xTitle.textContent = `${axisLabel} $/M tokens（対数）`;
    const yTitle = svg('text', {
      x: -(MARGIN.top + plotH / 2),
      y: 14,
      transform: 'rotate(-90)',
      'text-anchor': 'middle',
      class: 'axis-title',
    });
    yTitle.textContent = 'intelligence';
    grid.append(xTitle, yTitle);
    chart.append(grid);

    // フロンティアは価格の昇順に結ぶ（価格が上がるほど intelligence も上がる階段）。
    const frontierPoints = points
      .filter((p) => p.onFrontier)
      .sort((a, b) => a.price - b.price || a.index - b.index);
    if (frontierPoints.length > 1) {
      chart.append(
        svg('polyline', {
          class: 'frontier-line',
          points: frontierPoints.map((p) => `${p.x},${p.y}`).join(' '),
        }),
      );
    }

    // その他 → フロンティア → 選択中の順に重ね、目立たせたい点を上にする。
    const isSelected = (p: Point) => state.selected.includes(p.model.id);
    const order = (p: Point) => (isSelected(p) ? 2 : p.onFrontier ? 1 : 0);
    const dots = svg('g', { class: 'dots' });
    for (const p of [...points].sort((a, b) => order(a) - order(b))) {
      dots.append(
        svg('circle', {
          cx: p.x,
          cy: p.y,
          r: p.onFrontier ? 5 : 4,
          class: `dot ${p.onFrontier ? 'frontier' : 'other'}${isSelected(p) ? ' selected' : ''}`,
        }),
      );
    }
    chart.append(dots);

    // 名前は選択中とフロンティアにだけ付ける（選択中を優先）。重なる・はみ出すラベルは省き、ツールチップに任せる。
    const labels = svg('g', { class: 'labels' });
    const placed: { x1: number; y1: number; x2: number; y2: number }[] = [];
    const labelled = points
      .filter((p) => p.onFrontier || isSelected(p))
      .sort((a, b) => order(b) - order(a) || b.index - a.index);
    for (const p of labelled) {
      const text = p.model.name.replace(/^[^:]+:\s*/, '');
      const w = text.length * 6.4;
      const right = width - MARGIN.right;
      const candidates = [
        { x: p.x + 8, y: p.y - 6, anchor: 'start' },
        { x: p.x + 8, y: p.y + 14, anchor: 'start' },
        { x: p.x - 8, y: p.y - 6, anchor: 'end' },
        { x: p.x - 8, y: p.y + 14, anchor: 'end' },
      ];
      for (const c of candidates) {
        const x1 = c.anchor === 'start' ? c.x : c.x - w;
        const box = { x1, y1: c.y - 11, x2: x1 + w, y2: c.y + 2 };
        if (box.x1 < MARGIN.left || box.x2 > right || box.y1 < 0) continue;
        if (placed.some((b) => box.x1 < b.x2 && box.x2 > b.x1 && box.y1 < b.y2 && box.y2 > b.y1)) continue;
        placed.push(box);
        const label = svg('text', { x: c.x, y: c.y, 'text-anchor': c.anchor, class: 'dot-label' });
        label.textContent = text;
        labels.append(label);
        break;
      }
    }
    chart.append(labels);

    const hover = svg('circle', { r: 9, class: 'hover-ring', visibility: 'hidden' });
    chart.append(hover);

    const nearest = (event: PointerEvent): Point | null => {
      const rect = chart.getBoundingClientRect();
      const mx = ((event.clientX - rect.left) / rect.width) * width;
      const my = ((event.clientY - rect.top) / rect.height) * HEIGHT;
      let best: Point | null = null;
      let bestDist = HIT_RADIUS;
      for (const p of points) {
        const dist = Math.hypot(p.x - mx, p.y - my);
        if (dist < bestDist) {
          best = p;
          bestDist = dist;
        }
      }
      return best;
    };

    chart.addEventListener('pointermove', (event) => {
      const p = nearest(event);
      if (!p) {
        hover.setAttribute('visibility', 'hidden');
        tooltip.hidden = true;
        chart.style.cursor = '';
        return;
      }
      chart.style.cursor = 'pointer';
      hover.setAttribute('cx', String(p.x));
      hover.setAttribute('cy', String(p.y));
      hover.setAttribute('visibility', 'visible');
      tooltip.replaceChildren(
        h('strong', {}, `${formatIndex(p.index)} ・ $${formatPrice(p.price)}`),
        h('span', {}, p.model.name),
        h('code', {}, p.model.id),
        h(
          'span',
          { class: 'muted' },
          `${providerLabel(p.model.author)} ・ context ${formatContext(p.model.contextLength)}${p.onFrontier ? ' ・ Pareto' : ''}`,
        ),
        h(
          'span',
          { class: 'muted' },
          state.selected.includes(p.model.id) ? 'クリックで比較から外す' : 'クリックで比較に追加',
        ),
      );
      tooltip.hidden = false;
      const rect = chart.getBoundingClientRect();
      const left = (p.x / width) * rect.width;
      const top = (p.y / HEIGHT) * rect.height;
      tooltip.style.left = `${Math.min(left + 14, rect.width - 260)}px`;
      tooltip.style.top = `${Math.max(top - 10, 0)}px`;
    });
    chart.addEventListener('pointerleave', () => {
      hover.setAttribute('visibility', 'hidden');
      tooltip.hidden = true;
    });
    chart.addEventListener('click', (event) => {
      const p = nearest(event);
      if (p) ctx.update({ selected: toggleSelected(state.selected, p.model.id) });
    });

    host.replaceChildren(chart, tooltip);
  };

  // 幅は DOM に入ってから決まる。ResizeObserver は observe 直後（挿入後）と幅の変化時に呼ばれる。
  // 再描画で host が外れたら監視をやめる。
  let lastWidth = -1;
  const observer = new ResizeObserver(() => {
    if (!host.isConnected) {
      observer.disconnect();
      return;
    }
    if (host.clientWidth === lastWidth) return;
    lastWidth = host.clientWidth;
    draw();
  });
  observer.observe(host);
  return root;
}
