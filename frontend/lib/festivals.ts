/**
 * 宗教节日资料：管理员在管理页加入节日的名字、仪轨和简介，万年历上显示。
 * 名字与历法库的节日同名时附在那个节日上；填了农历月日的，在那天显示（即使历法库没有）。
 */
import { lunarMonthDay } from "./almanac.ts";
import { festivalEn } from "./almanacEn.ts";
import { type Lang, tr } from "./i18n.ts";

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
  /** 英文版用；空着时保存会让 AI 自动翻译 */
  name_en: string;
  intro_en: string;
  ritual_en: string;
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
/** 还没英文的资料：请服务器当场用 AI 译好（只写英文栏）并返回 */
export const translateFestival = (id: string) => call<{ festival: FestivalNote }>(`/api/festivals/${id}/english`, { method: "POST" });
export const adminFestivals = () => call<{ festivals: FestivalNote[] }>("/api/admin/festivals");
/** 保存；英文栏空着时服务器先用 AI 译好。english_missing 为真表示没能自动翻译（AI 未启用或出错） */
type Saved = FestivalNote & { english_missing?: boolean };
export const createFestival = (f: FestivalInput) => call<Saved>("/api/admin/festivals", json("POST", f));
export const updateFestival = (id: string, f: FestivalInput) => call<Saved>(`/api/admin/festivals/${id}`, json("PUT", f));

/** 资料的五个文字栏（名字另算） */
export type NoteTexts = Pick<FestivalInput, "intro" | "ritual" | "name_en" | "intro_en" | "ritual_en">;
export const NO_TEXTS: NoteTexts = { intro: "", ritual: "", name_en: "", intro_en: "", ritual_en: "" };

/** 有中文没英文的栏 */
export const missingEnglish = (n: FestivalInput) =>
  (!!n.name && !n.name_en) || (!!n.intro && !n.intro_en) || (!!n.ritual && !n.ritual_en);

/** AI 起草（draft，中英文一起）、校对（polish）或翻译成英文（translate）；只返回文字，不保存 */
export const festivalAI = (req: { mode: "draft" | "polish" | "translate"; name: string; religion: Religion; dates: string } & NoteTexts) =>
  call<NoteTexts>("/api/admin/festivals/ai", json("POST", req));
export const deleteFestival = (id: string) => call<{ ok: true }>(`/api/admin/festivals/${id}`, { method: "DELETE" });

/** 某天适用的节日资料：农历月日相同（不含闰月），或名字是这天已有的节日 */
export function notesForDay(iso: string, names: string[], notes: FestivalNote[]): FestivalNote[] {
  if (notes.length === 0) return [];
  const { month, day, leap } = lunarMonthDay(iso);
  return notes.filter((n) => (!leap && n.month === month && n.day === day) || names.includes(n.name));
}

export type NoteText = { name: string; intro: string; ritual: string; untranslated: boolean };

/**
 * 按语言取节日资料的名字、简介、仪轨：中文版用中文；英文版只用英文，还没译的栏留空；对照版两种都给。
 * 有中文没英文时 untranslated 为 true（万年历会请服务器当场翻译）。
 */
export function noteIn(note: FestivalNote, lang: Lang): NoteText {
  // 早先存的资料没有英文栏（字段不存在，不是空字符串），一律当空字符串处理
  const n = { ...NO_TEXTS, ...note };
  for (const k of ["name", "intro", "ritual", "name_en", "intro_en", "ritual_en"] as const) n[k] = n[k] ?? "";
  const untranslated = (!!n.intro && !n.intro_en) || (!!n.ritual && !n.ritual_en);
  if (lang === "zh") return { name: n.name, intro: n.intro, ritual: n.ritual, untranslated: false };
  const nameEn = n.name_en || festivalEn(n.name) || "";
  if (lang === "en") return { name: nameEn || n.name, intro: n.intro_en, ritual: n.ritual_en, untranslated };
  const pair = (zh: string, e: string) => (zh && e && zh !== e ? `${zh}\n${e}` : zh || e);
  return {
    name: nameEn && nameEn !== n.name ? `${n.name} ${nameEn}` : n.name,
    intro: pair(n.intro, n.intro_en),
    ritual: pair(n.ritual, n.ritual_en),
    untranslated,
  };
}
