import { DEFAULT_CITY } from "./cities";
import type { Settings } from "./yinpan";

const KEY = "qimen.settings";

/** 某时区此刻的钟表时间，形如 2025-02-08T09:09 */
export function nowIn(tz: string): string {
  const text = new Date().toLocaleString("sv-SE", { timeZone: tz });
  return text.slice(0, 16).replace(" ", "T");
}

const DEFAULTS: Settings = {
  dayStart: "23",
  yearBy: "lichun",
  trueSolar: true,
  city: DEFAULT_CITY.name,
  longitude: String(DEFAULT_CITY.longitude),
  tz: DEFAULT_CITY.tz,
  yangMethod: "chaibu",
};
export function loadSettings(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // 隐私模式下可能禁止存储，不影响排盘
  }
}
