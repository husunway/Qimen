/**
 * 时区：钟表时间与绝对时刻互换，夏令时与后端 Python 的 ZoneInfo（fold=0）同样处理。
 * 钟表时间用“把墙上时间当作 UTC 的毫秒数”表示。
 */

const HOUR = 3_600_000;
const mod = (a: number, n: number) => ((a % n) + n) % n;

const formatters = new Map<string, Intl.DateTimeFormat>();

/** 该时区在绝对时刻 instant（UTC 毫秒）的 UTC 偏移，毫秒 */
function offsetAt(instant: number, tz: string): number {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23",
      year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    });
    formatters.set(tz, f);
  }
  const v: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(instant))) if (p.type !== "literal") v[p.type] = Number(p.value);
  const asWall = Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute, v.second);
  return asWall - (instant - mod(instant, 1000));
}

/** 钟表时间 → 绝对时刻。重复的一小时取前一次，跳过的一小时按跳前的偏移（同 ZoneInfo 的 fold=0）。 */
export function toInstant(t: number, tz: string): { instant: number; offset: number } {
  const before = offsetAt(t - 18 * HOUR, tz);
  const after = offsetAt(t + 18 * HOUR, tz);
  const valid = [...new Set([before, after])].filter((o) => offsetAt(t - o, tz) === o);
  const offset = valid.length ? Math.max(...valid) : before;
  return { instant: t - offset, offset };
}

export const isTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};
