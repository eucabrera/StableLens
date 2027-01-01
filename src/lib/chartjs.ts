import type { Chart } from "chart.js";

export type ChartCtor = typeof Chart;
export type ChartInstance = Chart;

let loading: Promise<ChartCtor> | null = null;

/**
 * Loads Chart.js on demand, once, with every controller the app uses registered.
 * Keeping it out of the initial bundle lets pages paint before the ~50 KB library is parsed.
 */
export function loadChart(): Promise<ChartCtor> {
  loading ??= import("chart.js").then((m) => {
    m.Chart.register(
      m.LineController,
      m.ScatterController,
      m.LineElement,
      m.PointElement,
      m.LinearScale,
      m.CategoryScale,
      m.Filler,
      m.Tooltip,
    );
    return m.Chart;
  });
  return loading;
}
