// 与 backend/qimen/yinpan.py 中的数据类一一对应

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

export type Chart = {
  solar_time: { time: string; longitude_minutes: number; equation_minutes: number } | null;
  pillars: { year: string; month: string; day: string; hour: string };
  lunar: { year: string; month: number; day: number; text: string };
  ju_terms: number[];
  prev_term: { name: string; time: string };
  next_term: { name: string; time: string };
  plate: Plate;
};

export type Settings = {
  dayStart: "23" | "0";
  yearBy: "lichun" | "lunar";
  trueSolar: boolean;
  city: string; // 空串为自定义地点
  longitude: string; // 保留输入原文，便于键入负号和小数点
  tz: string;
};

/** time 为 settings.tz 的钟表时间，形如 2025-02-08T09:09 */
export async function fetchChart(
  time: string,
  settings: Settings,
  signal: AbortSignal,
): Promise<Chart> {
  const query = new URLSearchParams({
    time,
    day_start: settings.dayStart,
    year_by: settings.yearBy,
    tz: settings.tz,
    true_solar: String(settings.trueSolar),
  });
  if (settings.trueSolar) query.set("longitude", settings.longitude);
  const res = await fetch(`/api/yinpan?${query}`, { signal });
  if (res.status === 422) throw new Error("时间或地点无效，请检查时间（1900 至 2100 年）、经度和时区。");
  if (!res.ok) throw new Error("排盘服务没有响应，请确认后端已启动后重试。");
  return res.json();
}
