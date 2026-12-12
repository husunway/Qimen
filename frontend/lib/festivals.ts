/**
 * 宗教节日资料：管理员在管理页加入节日的名字、仪轨和简介，万年历上显示。
 * 名字与历法库的节日同名时附在那个节日上；填了农历月日的，在那天显示（即使历法库没有）。
 */
import { lunarMonthDay } from "./almanac";
import { tr } from "./i18n";

export type Religion = "buddhist" | "taoist" | "confucian" | "other";
export const RELIGIONS: Religion[] = ["buddhist", "taoist", "confucian", "other"];
export const RELIGION_LABEL: Record<Religion, [string, string]> = {
  buddhist: ["佛教", "Buddhist"],
  taoist: ["道教", "Taoist"],
  confucian: ["儒家", "Confucian"],
  other: ["其他", "Other"],
};

export type FestivalInput = {
  name: string;
  religion: Religion;
  month: number | null; // 农历月，可不填
  day: number | null;
  ritual: string;
  intro: string;
};
export type FestivalNote = FestivalInput & { id: string; updated: string; editor?: string };

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    throw new Error(tr("网络连接失败，请重试。", "Network error. Please try again."));
  }
  if (!res.ok) {
    let message = tr("节日资料服务出错，请稍后再试。", "Festival notes service error. Please try again later.");
    try {
      const detail = (await res.json()).detail;
      if (typeof detail === "string") message = detail;
    } catch {
      // 非 JSON 响应
    }
    if (res.status === 401) message = tr("登录已过期，请重新登录。", "Your session has expired. Please sign in again.");
    if (res.status === 422 && !path.endsWith("/ai"))
      message = tr(
        "请检查：名字 2～40 字；仪轨和简介至少填一项，各不超过 3000 字；农历月、日要么都填，要么都不填。",
        "Please check: the name is 2–40 characters; fill in the ritual or the introduction (up to 3000 characters each); give both lunar month and day, or neither.",
      );
    throw new Error(message);
  }
  return res.json();
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const listFestivals = () => call<{ festivals: FestivalNote[] }>("/api/festivals");
export const adminFestivals = () => call<{ festivals: FestivalNote[] }>("/api/admin/festivals");
export const createFestival = (f: FestivalInput) => call<FestivalNote>("/api/admin/festivals", json("POST", f));
export const updateFestival = (id: string, f: FestivalInput) => call<FestivalNote>(`/api/admin/festivals/${id}`, json("PUT", f));
/** AI 起草（draft）或校对（polish）简介和仪轨；只返回文字，不保存 */
export const festivalAI = (req: {
  mode: "draft" | "polish";
  name: string;
  religion: Religion;
  dates: string;
  intro: string;
  ritual: string;
}) => call<{ intro: string; ritual: string }>("/api/admin/festivals/ai", json("POST", req));
export const deleteFestival = (id: string) => call<{ ok: true }>(`/api/admin/festivals/${id}`, { method: "DELETE" });

/** 某天适用的节日资料：农历月日相同（不含闰月），或名字是这天已有的节日 */
export function notesForDay(iso: string, names: string[], notes: FestivalNote[]): FestivalNote[] {
  if (notes.length === 0) return [];
  const { month, day, leap } = lunarMonthDay(iso);
  return notes.filter((n) => (!leap && n.month === month && n.day === day) || names.includes(n.name));
}
