// 性能统计：累计每个物理步、每个规律步的耗时，定期汇总成几行文字。
// 时间由装配代码在 sim 外面量好传进来——sim 里不碰真实时间。
//
// 注意：浏览器的计时精度有限（有的只有 1 毫秒），单次耗时会被取整，
// 所以这里显示的是一段时间内的平均值，最大值只作参考。

interface Series {
  total: number;
  count: number;
  max: number;
}

export interface PerfStats {
  physics: Series;
  rules: Series;
}

export function createPerfStats(): PerfStats {
  return { physics: { total: 0, count: 0, max: 0 }, rules: { total: 0, count: 0, max: 0 } };
}

function add(series: Series, milliseconds: number): void {
  series.total += milliseconds;
  series.count++;
  if (milliseconds > series.max) series.max = milliseconds;
}

export function recordPhysicsStep(stats: PerfStats, milliseconds: number): void {
  add(stats.physics, milliseconds);
}

export function recordRuleStep(stats: PerfStats, milliseconds: number): void {
  add(stats.rules, milliseconds);
}

function describe(series: Series): string {
  if (series.count === 0) return '—';
  return `平均 ${(series.total / series.count).toFixed(2)} ms  最大 ${series.max.toFixed(1)} ms`;
}

export interface PerfCounts {
  scene: string;
  objects: number;
  activePoints: number;
  points: number;
}

/** 汇总成文字，并清零开始下一段统计。 */
export function formatAndReset(stats: PerfStats, counts: PerfCounts): string {
  const text = [
    `场景 ${counts.scene}  物体 ${counts.objects}  活跃点 ${counts.activePoints} / ${counts.points}`,
    `物理每步  ${describe(stats.physics)}`,
    `规律每次  ${describe(stats.rules)}`,
  ].join('\n');
  stats.physics = { total: 0, count: 0, max: 0 };
  stats.rules = { total: 0, count: 0, max: 0 };
  return text;
}
