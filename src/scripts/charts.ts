import {
  CategoryScale,
  Chart,
  type ChartDataset,
  type ChartOptions,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import type { Messages } from '@/lib/i18n';
import { formatAxis, formatMoney } from '@/lib/money';
import type { Currency, Lang, SimulationInput, SimulationResult } from '@/lib/types';
import { LABEL_SPACE, type Milestone, milestonesPlugin } from './milestones';

Chart.register(
  CategoryScale,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  milestonesPlugin,
);

export interface Projection {
  input: SimulationInput;
  result: SimulationResult;
  currency: Currency;
}

export interface ChartView extends Projection {
  lang: Lang;
  m: Messages;
}

type LineChart = Chart<'line', number[], number>;

/** Both plots reserve the same axis width so that ages line up vertically. */
const Y_AXIS_WIDTH = 48;

function readColors() {
  const styles = getComputedStyle(document.documentElement);
  const color = (name: string) => styles.getPropertyValue(`--${name}`).trim();
  return {
    surface: color('surface'),
    ink: color('ink'),
    inkSoft: color('ink-soft'),
    line: color('line'),
    lineStrong: color('line-strong'),
    good: color('good'),
    bad: color('bad'),
    netWorth: color('net-worth'),
    income: color('income'),
    expense: color('expense'),
  };
}
type Colors = ReturnType<typeof readColors>;

function buildMilestones({ input, result, m }: ChartView, colors: Colors): Milestone[] {
  const { retirementAge } = input;
  const { freedomAchieved, freedomAge, brokeAge } = result;
  const items: Milestone[] = [
    { age: retirementAge, label: m.retirementLine(retirementAge), color: colors.inkSoft },
  ];
  if (freedomAchieved && freedomAge !== null) {
    items.push({ age: freedomAge, label: m.freedomLine(freedomAge), color: colors.good });
  }
  if (!freedomAchieved && brokeAge !== null) {
    items.push({ age: brokeAge, label: m.depletedLine(brokeAge), color: colors.bad });
  }
  return items;
}

function line(
  label: string,
  data: number[],
  color: string,
  surface: string,
  extra: Partial<ChartDataset<'line', number[]>> = {},
): ChartDataset<'line', number[]> {
  return {
    label,
    data,
    borderColor: color,
    borderWidth: 2,
    backgroundColor: `${color}1a`,
    // Monotone curves never overshoot, so income drops cleanly to zero at retirement.
    cubicInterpolationMode: 'monotone',
    pointRadius: 0,
    pointHoverRadius: 5,
    pointHoverBackgroundColor: color,
    pointHoverBorderColor: surface,
    pointHoverBorderWidth: 2,
    ...extra,
  };
}

function buildOptions(
  view: ChartView,
  colors: Colors,
  { showAges, labelSpace }: { showAges: boolean; labelSpace: number },
): ChartOptions<'line'> {
  const { currency, lang, m } = view;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: reducedMotion ? 0 : 300 },
    transitions: { active: { animation: { duration: 0 } } },
    layout: { padding: { top: labelSpace || 8 } },
    // Pointer handling lives in enableScrubbing.
    events: [],
    plugins: {
      milestones: {
        items: buildMilestones(view, colors),
        labelSpace,
        textColor: colors.ink,
      },
      tooltip: {
        animation: false,
        mode: 'index',
        intersect: false,
        backgroundColor: colors.surface,
        borderColor: colors.lineStrong,
        borderWidth: 1,
        titleColor: colors.inkSoft,
        titleFont: { weight: 500 },
        bodyColor: colors.ink,
        bodyFont: { weight: 600 },
        padding: 10,
        cornerRadius: 8,
        caretSize: 0,
        caretPadding: 12,
        usePointStyle: true,
        boxWidth: 7,
        boxHeight: 7,
        boxPadding: 5,
        callbacks: {
          title: ([point]) => m.age(Number(point.label)),
          label: ({ parsed }) =>
            formatMoney(parsed.y ?? 0, currency, lang, Number.MAX_SAFE_INTEGER),
          labelPointStyle: () => ({ pointStyle: 'circle', rotation: 0 }),
          labelColor: ({ dataset }) => ({
            borderColor: dataset.borderColor as string,
            backgroundColor: dataset.borderColor as string,
          }),
        },
      },
    },
    scales: {
      x: {
        display: showAges,
        // Drop the padding reserved for the end labels: `align: 'inner'` keeps them inside.
        afterFit: (axis) => {
          axis.paddingLeft = 0;
          axis.paddingRight = 0;
        },
        title: { display: true, text: m.ageAxis, color: colors.inkSoft, font: { size: 12 } },
        ticks: {
          color: colors.inkSoft,
          font: { size: 12 },
          align: 'inner',
          maxTicksLimit: 15,
          maxRotation: 0,
          autoSkipPadding: 12,
        },
        grid: { display: false },
        border: { display: false },
      },
      y: {
        position: 'right',
        afterFit: (axis) => {
          axis.width = Math.max(axis.width, Y_AXIS_WIDTH);
        },
        ticks: {
          color: colors.inkSoft,
          font: { size: 12 },
          maxTicksLimit: showAges ? 5 : 6,
          callback: (value) => formatAxis(Number(value), lang),
        },
        grid: {
          color: ({ tick }) => (tick?.value === 0 ? colors.lineStrong : colors.line),
          drawTicks: false,
        },
        border: { display: false },
      },
    },
  };
}

/** Shows the values under the pointer while it is pressed, and hides them on release. */
function enableScrubbing(chart: LineChart) {
  const { canvas } = chart;
  let pressing = false;

  const activate = (indexes: { datasetIndex: number; index: number }[], x = 0, y = 0) => {
    chart.setActiveElements(indexes);
    chart.tooltip?.setActiveElements(indexes, { x, y });
    chart.render();
  };

  const show = (event: PointerEvent) => {
    const { left, right } = chart.chartArea;
    const x = Math.min(Math.max(event.offsetX, left), right);
    const index = Math.round(chart.scales.x.getValueForPixel(x) ?? 0);
    activate(
      chart.data.datasets.map((_, datasetIndex) => ({ datasetIndex, index })),
      x,
      event.offsetY,
    );
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !chart.data.labels?.length) return;
    pressing = true;
    // Keep following the pointer when it leaves the canvas mid-drag.
    canvas.setPointerCapture(event.pointerId);
    show(event);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pressing) show(event);
  });
  canvas.addEventListener('lostpointercapture', () => {
    pressing = false;
    activate([]);
  });
}

function createChart(canvasId: string): LineChart {
  const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
  const chart: LineChart = new Chart(canvas, {
    type: 'line',
    data: { labels: [], datasets: [] },
    options: { events: [], responsive: true, maintainAspectRatio: false },
  });
  enableScrubbing(chart);
  return chart;
}

/** One-sentence text alternative: each series from its first value to its last. */
function describe(chart: LineChart, { input, currency, lang, m }: ChartView): string {
  return chart.data.datasets
    .map(({ label, data }) => {
      const point = (age: number, value: number) =>
        `${m.age(age)} ${formatMoney(value, currency, lang)}`;
      const first = point(input.currentAge, data[0]);
      const last = point(input.targetAge, data[data.length - 1]);
      return `${label}: ${first} → ${last}`;
    })
    .join(', ');
}

export function createCharts() {
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  const netWorth = createChart('netWorthChart');
  const cashFlow = createChart('cashFlowChart');

  // Canvas text does not repaint by itself once the web font arrives.
  document.fonts.addEventListener('loadingdone', () => {
    netWorth.update('none');
    cashFlow.update('none');
  });

  return {
    render(view: ChartView) {
      const { result, m } = view;
      const colors = readColors();
      const { surface } = colors;

      netWorth.data = {
        labels: result.ages,
        datasets: [
          line(m.netWorth, result.netWorths, colors.netWorth, surface, { fill: 'origin' }),
        ],
      };
      netWorth.options = buildOptions(view, colors, { showAges: false, labelSpace: LABEL_SPACE });

      cashFlow.data = {
        labels: result.ages,
        datasets: [
          line(m.income, result.incomes, colors.income, surface, { fill: 'origin' }),
          line(m.expense, result.expenses, colors.expense, surface, { borderDash: [5, 4] }),
        ],
      };
      cashFlow.options = buildOptions(view, colors, { showAges: true, labelSpace: 0 });

      for (const chart of [netWorth, cashFlow]) {
        chart.update();
        chart.canvas.setAttribute('aria-label', describe(chart, view));
      }
    },
  };
}
