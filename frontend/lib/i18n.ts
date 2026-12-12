/**
 * 三种语言：中文（zh）、中英对照（bi）、英文（en）。界面文字写成 t("中文", "English") 成对出现，不另设词条表。
 * 中英对照：短的标签写成「中文 English」，长句中文一行、英文一行。
 * 英文：全部英文，盘上的干支、星、门、神、宫名和黄历术语也译成英文（见 lib/terms.ts、lib/almanacEn.ts）。
 * 所选语言存在 localStorage，并写入 cookie qimen-lang，后端据此回错误信息、化解说明和 AI 分析。
 */

import { useSyncExternalStore } from "react";
import { toEnglish } from "./english.ts";

export type Lang = "zh" | "bi" | "en";
export const LANGS: readonly Lang[] = ["zh", "bi", "en"];

const KEY = "qimen.lang";
const listeners = new Set<() => void>();

const isLang = (x: unknown): x is Lang => x === "zh" || x === "bi" || x === "en";

function initial(): Lang {
  if (typeof window === "undefined") return "zh";
  try {
    const saved = localStorage.getItem(KEY);
    if (isLang(saved)) return saved;
  } catch {
    // 隐私模式下可能禁止存储
  }
  return navigator.language.toLowerCase().startsWith("zh") ? "zh" : "en";
}

let current: Lang = initial();

function apply(lang: Lang) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
  document.documentElement.dataset.lang = lang;
  document.cookie = `qimen-lang=${lang}; path=/; max-age=31536000; samesite=lax`;
}
apply(current);

export const getLang = () => current;

export function setLang(lang: Lang) {
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // 同上
  }
  apply(lang);
  listeners.forEach((f) => f());
}

function subscribe(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** 组件里用：语言切换时重新渲染。服务端渲染和首次水合按中文，挂载后再换成所选语言。 */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => "zh");
}

/** 中英对照的一句：短的并排，长的分两行（html[data-lang=bi] 下 white-space: pre-line） */
export function both(zh: string, en: string): string {
  const e = en.trim();
  if (!e || zh === en) return zh;
  if (!zh.trim()) return en;
  const z = zh.replace(/[：:]\s*$/, "");
  const long = zh.length > 14 || /[。；！？]/.test(zh.slice(0, -1));
  return long ? `${zh}\n${en.trimStart()}` : `${z} ${e}${/[:：]\s*$/.test(zh) && !/:$/.test(e) ? ":" : ""}${/\s$/.test(en) ? " " : ""}`;
}

/** 按语言取一句；英文版顺手把英文句子里的中文术语换成英文 */
export const pick = (lang: Lang, zh: string, en: string) => (lang === "zh" ? zh : lang === "en" ? toEnglish(en) : both(zh, en));

/** 非组件代码里用：按当前语言取一句 */
export const tr = (zh: string, en: string) => pick(current, zh, en);

/** 组件里用：const t = useT(); t("中文", "English") */
export function useT() {
  const lang = useLang();
  return (zh: string, en: string) => pick(lang, zh, en);
}

/** 有英文（对照或英文）时为真：用于是否加英文注释 */
export const hasEn = (lang: Lang) => lang !== "zh";
/** 有中文（中文或对照）时为真：英文版不出现汉字 */
export const hasZh = (lang: Lang) => lang !== "en";

export const LANG_LABEL: Record<Lang, string> = { zh: "中文", bi: "中英", en: "EN" };
