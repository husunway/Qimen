/**
 * 断网时在本机排盘：/api/yinpan、/api/yangpan、/api/chuxing 改由 lib/engine.ts 计算，结果与后端相同。
 * 化解、AI 分析、历史记录仍需联网。
 */
import { useSyncExternalStore } from "react";
import { tr } from "./i18n";

const OFFLINE_PATHS = ["/api/yinpan", "/api/yangpan", "/api/chuxing"] as const;

export const canComputeOffline = (url: string) => OFFLINE_PATHS.some((p) => url.split("?")[0] === p);

/** 按接口地址在本机算出同样的结果；参数无效时抛出与后端 422 相同的提示 */
export async function computeOffline(url: string): Promise<unknown> {
  const engine = await import("./engine");
  const [path, search] = url.split("?");
  const q = new URLSearchParams(search);
  const invalid = () => new Error(tr("时间或地点无效，请检查时间（1900 至 2100 年）、经度和时区。", "Invalid time or place. Check the time (years 1900–2100), longitude and time zone."));

  const time = engine.parseWall(q.get("time") ?? "");
  const tz = q.get("tz") ?? "Asia/Shanghai";
  const trueSolar = q.get("true_solar") !== "false";
  const lonText = q.get("longitude");
  const longitude = lonText === null || lonText.trim() === "" ? null : Number(lonText);
  const year = q.get("time")?.slice(0, 4);
  if (time === null || !year || +year < 1900 || +year > 2100 || !engine.isTimeZone(tz)) throw invalid();
  if (trueSolar && (longitude === null || !Number.isFinite(longitude) || Math.abs(longitude) > 180)) throw invalid();

  const place = { longitude: trueSolar ? longitude : null, tz, day_start: q.get("day_start") === "0" ? 0 : 23 } as const;
  if (path === "/api/yinpan") return engine.yinpan(time, place, q.get("year_by") === "lunar" ? "lunar" : "lichun");
  if (path === "/api/yangpan") return engine.yangpan(time, place, q.get("method") === "zhirun" ? "zhirun" : "chaibu");
  const gate = q.get("gate") ?? "开";
  const days = Number(q.get("days") ?? 3);
  if (!"开休生景伤杜死惊".includes(gate) || gate.length !== 1 || !(days >= 1 && days <= 7)) throw invalid();
  return engine.chuxing(time, place, days, gate as Parameters<typeof engine.chuxing>[3]);
}

/** 联网后台先把离线引擎下载下来，让 Service Worker 缓存住，断网后才拿得到 */
export function preloadEngine(): void {
  void import("./engine").catch(() => undefined);
}

// ---- 联网状态 ----

const subscribe = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

/** 浏览器认为是否联网；服务端渲染时当作联网 */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
