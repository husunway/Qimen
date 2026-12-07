import { signedOut } from "./auth";
import { canComputeOffline, computeOffline } from "./offline";
import { tr } from "./i18n";
// 与 backend/qimen 中 yinpan.py、yangpan.py、remedies.py 的数据类一一对应

export type Palace = {
  palace: number;
  name: string;
  god: string;
  star: string;
  with_qin: boolean;
  gate: string;
  heaven: string[];
  earth: string[];
  hidden: string[];
  kong: boolean;
  horse: boolean;
  ji_xing: string[];
  ru_mu: string[];
  men_po: boolean;
  gua: { name: string; full_name: string; upper: string; lower: string; lines: string };
};

export type Plate = {
  dun: "阳" | "阴";
  ju: number;
  xun_shou: string;
  zhi_fu: string;
  zhi_fu_palace: number;
  zhi_shi: string;
  zhi_shi_palace: number;
  kong: string[];
  horse: string;
  center: string;
  palaces: Palace[];
};

/** 阴盘、阳盘共有的部分 */
export type BaseChart = {
  solar_time: { time: string; longitude_minutes: number; equation_minutes: number } | null;
  pillars: { year: string; month: string; day: string; hour: string };
  lunar: { year: string; month: number; day: number; text: string };
  prev_term: { name: string; time: string };
  next_term: { name: string; time: string };
  plate: Plate;
};

export type Chart = BaseChart & { ju_terms: number[] };

export type YangChart = BaseChart & {
  ju_info: {
    method: "chaibu" | "zhirun";
    term: string;
    yuan: string;
    fu_tou: string;
    fu_tou_date: string;
    term_date: string;
    lead_days: number | null;
    run: boolean;
  };
};

export type Timing = { when: string; why: string };
export type Remedy = {
  palace: string;
  direction: string;
  kind: "空亡" | "入墓" | "击刑" | "门迫";
  subjects: string[];
  principle: string;
  days: Timing[];
  hours: Timing[];
  image: string;
  action: string;
};
export type RemedyReport = { total_harms: number; remedies: Remedy[]; note: string };

export type Settings = {
  dayStart: "23" | "0";
  yearBy: "lichun" | "lunar";
  trueSolar: boolean;
  city: string; // 空串为自定义地点
  longitude: string; // 保留输入原文，便于键入负号和小数点
  tz: string;
  yangMethod: "chaibu" | "zhirun";
};

/** 排盘接口的地址；time 为 settings.tz 的钟表时间，形如 2025-02-08T09:09 */
export function chartUrl(path: string, time: string, settings: Settings): string {
  const query = new URLSearchParams({
    time,
    day_start: settings.dayStart,
    year_by: settings.yearBy,
    tz: settings.tz,
    true_solar: String(settings.trueSolar),
  });
  if (settings.trueSolar) query.set("longitude", settings.longitude);
  if (path === "/api/yangpan") query.set("method", settings.yangMethod);
  return `${path}?${query}`;
}

export async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  // 断网时排盘改在本机算（结果与后端相同）；其余接口照常报网络错误
  const local = canComputeOffline(url);
  if (local && !navigator.onLine) return (await computeOffline(url)) as T;
  let res: Response;
  try {
    res = await fetch(url, { signal });
  } catch (e) {
    if (local && !signal.aborted && e instanceof TypeError) return (await computeOffline(url)) as T;
    throw e;
  }
  if (res.status === 401) {
    signedOut();
    throw new Error(tr("登录已过期，请重新登录。", "Your session has expired. Please sign in again."));
  }
  if (res.status === 422) throw new Error(tr("时间或地点无效，请检查时间（1900 至 2100 年）、经度和时区。", "Invalid time or place. Check the time (years 1900–2100), longitude and time zone."));
  if (!res.ok) throw new Error(tr("排盘服务没有响应，请确认后端已启动后重试。", "The chart service isn't responding. Make sure the backend is running and try again."));
  return res.json();
}

// ---- 奇门出行诀 ----

export const CHUXING_GATES = ["开", "休", "生", "景", "伤", "杜", "死", "惊"] as const;
export type ChuxingGate = (typeof CHUXING_GATES)[number];

export type ChuxingPattern = { name: string; meaning: string };

export type ChuxingHour = {
  hour: string;
  range: string;
  time: string;
  gate: ChuxingGate;
  hint: string;
  palace: number;
  gua: string;
  direction: string;
  good: boolean;
  reasons: string[];
  score: number | null;
  patterns: ChuxingPattern[];
  stems: string;
  star: string;
  god: string;
  deity: string | null;
  seal: string | null;
  static: string | null;
  dynamic: string[];
};

export type ChuxingPlan = {
  gate: ChuxingGate;
  current: ChuxingHour;
  days: { date: string; lunar: string; pillars: string; hours: ChuxingHour[] }[];
};
