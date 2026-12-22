import type { Chart, ChartType, Plugin } from 'chart.js';

/** A labelled age marked with a vertical line on the charts. */
export interface Milestone {
  age: number;
  label: string;
  color: string;
}

interface MilestoneOptions {
  items: Milestone[];
  /** Space left above the plot for labels; 0 draws the lines alone. */
  labelSpace: number;
  textColor: string;
}

declare module 'chart.js' {
  interface PluginOptionsByType<TType extends ChartType> {
    milestones?: MilestoneOptions;
  }
}

const LABEL_HEIGHT = 20;
const LABEL_GAP = 4;
const DOT_RADIUS = 3;

/** Height that fits two rows of labels, enough for the two milestones shown at once. */
export const LABEL_SPACE = 2 * (LABEL_HEIGHT + LABEL_GAP);

function drawLabel(chart: Chart, x: number, row: number, item: Milestone, textColor: string) {
  const { ctx, chartArea } = chart;
  const bottom = chartArea.top - LABEL_GAP - row * (LABEL_HEIGHT + LABEL_GAP);
  const width = ctx.measureText(item.label).width + DOT_RADIUS * 2 + 6;
  const left = Math.min(Math.max(x - width / 2, chartArea.left), chartArea.right - width);
  const middle = bottom - LABEL_HEIGHT / 2;

  ctx.fillStyle = item.color;
  ctx.beginPath();
  ctx.arc(left + DOT_RADIUS, middle, DOT_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(item.label, left + DOT_RADIUS * 2 + 6, middle);
  return { left, right: left + width };
}

export const milestonesPlugin: Plugin<'line', MilestoneOptions> = {
  id: 'milestones',
  defaults: { items: [], labelSpace: 0, textColor: '' },
  beforeDatasetsDraw(chart, _args, options) {
    if (options.items.length === 0) return;
    const { ctx, chartArea, scales, data } = chart;
    const ages = data.labels as number[];

    const visible = options.items
      .map((item) => ({ item, idx: ages.indexOf(item.age) }))
      .filter(({ idx }) => idx !== -1)
      .map(({ item, idx }) => ({ item, x: scales.x.getPixelForValue(idx) }))
      .sort((a, b) => a.x - b.x);

    ctx.save();
    ctx.font = `500 12px ${getComputedStyle(chart.canvas).fontFamily}`;
    let previousRight = Number.NEGATIVE_INFINITY;
    let previousRow = 0;
    for (const { item, x } of visible) {
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, chartArea.top);
      ctx.lineTo(x, chartArea.bottom);
      ctx.stroke();
      ctx.setLineDash([]);

      if (options.labelSpace === 0) continue;
      // Move up a row when this label would touch the one before it.
      const halfWidth = (ctx.measureText(item.label).width + 12) / 2;
      const overlaps = x - halfWidth < previousRight + 8;
      const row = overlaps && previousRow === 0 ? 1 : 0;
      previousRight = drawLabel(chart, x, row, item, options.textColor).right;
      previousRow = row;
    }
    ctx.restore();
  },
};
