// 性能统计：累计每个物理步、每个规律步、每一帧的耗时，定期汇总成几行文字。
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
  /** 相邻两帧开始时刻的间隔。60 帧/秒时是 16.7 毫秒。 */
  frame: Series;
  /** 每帧花在绘制调用上的时间（只算提交绘制指令的 CPU 耗时，显卡实际画多久量不到） */
  draw: Series;
}

const emptySeries = (): Series => ({ total: 0, count: 0, max: 0 });

export function createPerfStats(): PerfStats {
  return { physics: emptySeries(), rules: emptySeries(), frame: emptySeries(), draw: emptySeries() };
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

export function recordFrame(stats: PerfStats, intervalMilliseconds: number, drawMilliseconds: number): void {
  add(stats.frame, intervalMilliseconds);
  add(stats.draw, drawMilliseconds);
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
    `帧间隔    ${describe(stats.frame)}`,
    `绘制每帧  ${describe(stats.draw)}`,
  ].join('\n');
  stats.physics = emptySeries();
  stats.rules = emptySeries();
  stats.frame = emptySeries();
  stats.draw = emptySeries();
  return text;
}
