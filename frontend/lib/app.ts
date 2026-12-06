/**
 * iPhone App（ios/）里的网页：App 的网页视图在 User-Agent 末尾加 QimenApp/版本，并提供 window.webkit.messageHandlers.qimen。
 * 用它请 App 做网页做不到的事：到 Safari 登录、把吉时写进系统日历。
 */

type Bridge = { postMessage(message: unknown): void };

function bridge(): Bridge | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { webkit?: { messageHandlers?: { qimen?: Bridge } } };
  return w.webkit?.messageHandlers?.qimen ?? null;
}

/** 在 iPhone App 里打开 */
export const inApp = () => typeof navigator !== "undefined" && /QimenApp\//.test(navigator.userAgent) && bridge() !== null;

/** 请 App 用 Safari 打开登录页；登录完成后跳回 App，App 换成会话并回到首页 */
export const appSignIn = () => bridge()?.postMessage({ type: "signin" });

export type AppEvent = { title: string; start: number; end: number; notes: string; alarmMinutes: number };

/** 请 App 把事件直接写进系统日历（App 会请求日历权限，完成后自己提示） */
export const appAddToCalendar = (events: AppEvent[]) => bridge()?.postMessage({ type: "calendar", events });
