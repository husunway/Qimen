/**
 * 中英文切换。界面文字写成 t("中文", "English") 成对出现，不另设词条表。
 * 盘上的干支、九星、八门、八神、宫名在英文版仍用中文。
 * 所选语言存在 localStorage，并写入 cookie qimen-lang，后端据此用英文回错误信息和化解说明。
 */

import { useSyncExternalStore } from "react";

export type Lang = "zh" | "en";

const KEY = "qimen.lang";
const listeners = new Set<() => void>();

function initial(): Lang {
  if (typeof window === "undefined") return "zh";
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "zh" || saved === "en") return saved;
  } catch {
    // 隐私模式下可能禁止存储
  }
  return navigator.language.toLowerCase().startsWith("zh") ? "zh" : "en";
}

let current: Lang = initial();

function apply(lang: Lang) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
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

/** 非组件代码里用：按当前语言取一句 */
export const tr = (zh: string, en: string) => (current === "en" ? en : zh);

/** 组件里用：const t = useT(); t("中文", "English") */
export function useT() {
  const lang = useLang();
  return (zh: string, en: string) => (lang === "en" ? en : zh);
}

/** 切换中英文的按钮 */
export const nextLang = (lang: Lang): Lang => (lang === "en" ? "zh" : "en");
