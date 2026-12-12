/**
 * 内置万年历 Web API（/api/almanac/...），与独立服务 almanac-api/ 的接口和字段完全相同。
 *
 * 不做任何配置时，本站自己用 lib/almanac.ts 计算并提供这个 API，不需要另外部署。
 * 配置了 ALMANAC_REMOTE_URL（可选 ALMANAC_REMOTE_KEY）时，改为转发到独立部署的万年历服务，
 * 密钥只在服务器端加上，浏览器看不到。
 *
 * 只在服务器端使用。
 */
import { ACTIVITIES, dayDetail, findDays, monthCells } from "./almanac";
import { YIJI_EN } from "./almanacEn.ts";

export const API_VERSION = "1.0.0";
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

// 同一天的数据永远不变：浏览器缓存一天，CDN 缓存一年；依赖“今天”的只缓存一小时
const LONG_CACHE = "public, max-age=86400, s-maxage=31536000, immutable";
const SHORT_CACHE = "public, max-age=600, s-maxage=3600";

const csv = (v: string | undefined) => (v ?? "").split(",").map((x) => x.trim()).filter(Boolean);

export const remoteUrl = () => (process.env.ALMANAC_REMOTE_URL ?? "").replace(/\/+$/, "");

/** “今天”按 ALMANAC_TIMEZONE（默认 Asia/Shanghai）算 */
function today(): string {
  const tz = process.env.ALMANAC_TIMEZONE || "Asia/Shanghai";
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(),
  );
}

/** 严格的 YYYY-MM-DD，且是真实存在的日子 */
function parseDate(s: string | null): string | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? s : null;
}

const json = (body: unknown, status = 200, cache?: string) =>
  Response.json(body, { status, headers: cache ? { "Cache-Control": cache } : {} });
const error = (status: number, detail: string) => json({ detail }, status);
const yearOk = (y: number) => Number.isInteger(y) && y >= MIN_YEAR && y <= MAX_YEAR;
const yearError = () => error(400, `Year must be between ${MIN_YEAR} and ${MAX_YEAR}`);

/** 本站自己计算 */
function local(path: string[], q: URLSearchParams): Response {
  const [head, ...rest] = path;
  if (head === "health" && rest.length === 0) return json({ ok: true, version: API_VERSION, source: "built-in" });
  if (head !== "v1") return error(404, "Not Found");
  const [name, ...args] = rest;

  if (name === "today" && args.length === 0) return json(dayDetail(today()), 200, SHORT_CACHE);

  if (name === "day" && args.length === 1) {
    const d = parseDate(args[0]);
    if (!d) return error(422, "Date must be YYYY-MM-DD");
    if (!yearOk(Number(d.slice(0, 4)))) return yearError();
    return json(dayDetail(d), 200, LONG_CACHE);
  }

  if (name === "month" && args.length === 2) {
    const [year, month] = args.map(Number);
    if (!Number.isInteger(month) || month < 1 || month > 12) return error(400, "Month must be 1-12");
    if (!yearOk(year)) return yearError();
    const t = q.get("today");
    const marked = t === null ? null : parseDate(t);
    if (t !== null && !marked) return error(422, "today must be YYYY-MM-DD");
    return json({ year, month, cells: monthCells(year, month, marked ?? today()) }, 200, marked ? LONG_CACHE : SHORT_CACHE);
  }

  if (name === "good-days" && args.length === 0) {
    const activity = q.get("activity");
    if (!activity) return error(422, "activity is required");
    const from = q.get("from");
    const start = from === null ? today() : parseDate(from);
    if (!start) return error(422, "from must be YYYY-MM-DD");
    if (!yearOk(Number(start.slice(0, 4)))) return yearError();
    const days = q.has("days") ? Number(q.get("days")) : 60;
    if (!Number.isInteger(days) || days < 1 || days > 366) return error(422, "days must be 1-366");
    const huangdao = ["true", "1", "yes", "on"].includes((q.get("huangdao") ?? "").toLowerCase());
    return json(
      { activity, from: start, days, huangdao, results: findDays(activity, start, days, huangdao) },
      200,
      from ? LONG_CACHE : SHORT_CACHE,
    );
  }

  if (name === "activities" && args.length === 0)
    return json({ activities: ACTIVITIES.map((a) => ({ name: a, en: YIJI_EN[a] ?? null })) }, 200, LONG_CACHE);

  if (name === "glossary" && args.length === 0) return json({ yiji: YIJI_EN }, 200, LONG_CACHE);

  return error(404, "Not Found");
}

/** 转发到独立部署的万年历服务 */
async function remote(base: string, path: string[], q: URLSearchParams): Promise<Response> {
  const key = process.env.ALMANAC_REMOTE_KEY;
  const qs = q.toString();
  const url = `${base}/${path.map(encodeURIComponent).join("/")}${qs ? `?${qs}` : ""}`;
  try {
    const r = await fetch(url, { headers: key ? { "X-API-Key": key } : {}, signal: AbortSignal.timeout(10_000) });
    const headers = new Headers({ "Content-Type": r.headers.get("content-type") ?? "application/json" });
    const cache = r.headers.get("cache-control");
    if (cache && r.ok) headers.set("Cache-Control", cache);
    return new Response(await r.arrayBuffer(), { status: r.status, headers });
  } catch {
    return error(502, "Almanac service unavailable");
  }
}

/** /api/almanac/<path> 的 GET */
export async function handleAlmanac(path: string[], q: URLSearchParams): Promise<Response> {
  const base = remoteUrl();
  return base ? remote(base, path, q) : local(path, q);
}

/** ALMANAC_ALLOWED_ORIGINS：允许哪些别的网站在浏览器里直接调用；"*" 为任何网站 */
export function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = csv(process.env.ALMANAC_ALLOWED_ORIGINS);
  if (!origin || allowed.length === 0) return {};
  if (!allowed.includes("*") && !allowed.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": allowed.includes("*") ? "*" : origin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "X-API-Key, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}
