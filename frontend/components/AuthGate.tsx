"use client";

import { useEffect, useState } from "react";
import { fetchConfig, fetchMe, SIGNED_OUT, type Providers, type User } from "@/lib/auth";
import { LANGS, LANG_LABEL, setLang, useLang, useT } from "@/lib/i18n";
import { preloadEngine, useOnline } from "@/lib/offline";
import { AccountBar } from "./AccountBar";
import { ChartApp } from "./ChartApp";
import { Login } from "./Login";

/** 登录状态，传给需要它的组件 */
export type Auth = {
  providers: Providers;
  /** 服务器配置了历史记录存储 */
  storage: boolean;
  /** 没有配置任何登录方式时（本机开发）为 null 也能用 */
  user: User | null;
  setUser: (user: User | null) => void;
};

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; providers: Providers; storage: boolean; user: User | null };

/** 上次联网时的登录状态：断网打开时据此进入离线排盘（接口本身仍要会话 cookie，这里只决定显示什么） */
const SNAPSHOT = "qimen.session";
type Snapshot = { providers: Providers; storage: boolean; user: User | null };

function lastSession(): Snapshot | null {
  try {
    const s = JSON.parse(localStorage.getItem(SNAPSHOT) ?? "null") as Snapshot | null;
    const loginEnabled = s && Object.keys(s.providers).length > 0;
    return s && (s.user || !loginEnabled) ? s : null;
  } catch {
    return null;
  }
}

/** 切换语言：中文、中英对照、英文 */
export function LangToggle() {
  const lang = useLang();
  return (
    <div className="lang-toggle" role="group" aria-label="语言 Language">
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={l === lang}
          className={l === lang ? "on" : ""}
          onClick={() => setLang(l)}
          title={{ zh: "中文", bi: "中英对照 Chinese–English", en: "English" }[l]}
        >
          {LANG_LABEL[l]}
        </button>
      ))}
    </div>
  );
}

/** 整站只对登录的授权账号开放：没登录只显示登录页 */
export function AuthGate() {
  const [state, setState] = useState<State>({ status: "loading" });
  const t = useT();
  const title = (
    <header className="site-head">
      <h1>{t("奇门遁甲", "Qi Men Dun Jia")}</h1>
      <LangToggle />
    </header>
  );

  useEffect(() => {
    let cancelled = false;
    localStorage.removeItem("qimen.google"); // 旧版把 Google 令牌存在这里
    Promise.all([fetchConfig(), fetchMe()])
      .then(([config, user]) => !cancelled && setState({ status: "ready", ...config, user }))
      .catch(() => {
        if (cancelled) return;
        const last = lastSession();
        setState(last ? { status: "ready", ...last } : { status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 任何接口回 401（会话过期、被移出名单）都回到登录页
  useEffect(() => {
    const out = () => setState((s) => (s.status === "ready" ? { ...s, user: null } : s));
    window.addEventListener(SIGNED_OUT, out);
    return () => window.removeEventListener(SIGNED_OUT, out);
  }, []);

  // 记下登录状态供断网时使用；登录后顺便把离线排盘引擎下载缓存
  useEffect(() => {
    if (state.status !== "ready") return;
    const { providers, storage, user } = state;
    localStorage.setItem(SNAPSHOT, JSON.stringify({ providers, storage, user }));
    if (user || Object.keys(providers).length === 0) preloadEngine();
  }, [state]);

  const online = useOnline();

  if (state.status === "loading") return title;
  if (state.status === "error") {
    return (
      <>
        {title}
        <p className="error" role="alert">
          {t(
            "无法连接服务器，请稍后刷新重试。首次使用需联网登录，之后断网也能排盘。",
            "Can't reach the server. Please refresh later. The first visit needs a connection to sign in; after that charts work offline.",
          )}
        </p>
      </>
    );
  }

  const setUser = (user: User | null) => setState({ ...state, user });
  const loginEnabled = Object.keys(state.providers).length > 0;
  const auth: Auth = { providers: state.providers, storage: state.storage, user: state.user, setUser };

  if (loginEnabled && !state.user) {
    return (
      <>
        {title}
        <section className="gate" aria-label={t("登录", "Sign in")}>
          <Login providers={state.providers} user={null} onChange={setUser} />
        </section>
      </>
    );
  }

  return (
    <>
      <header className="site-head">
        <h1>{t("奇门遁甲", "Qi Men Dun Jia")}</h1>
        <LangToggle />
        {state.user && <Login providers={state.providers} user={state.user} onChange={setUser} />}
      </header>
      {!online && (
        <p className="offline-bar" role="status">
          {t(
            "离线模式：阴盘、阳盘、出行诀在本机计算，结果与联网时相同；化解、AI 分析、历史记录需要联网。",
            "Offline: Yin and Yang charts and travel timing are computed on this device, same as online. Remedies, AI analysis and history need a connection.",
          )}
        </p>
      )}
      {state.user && online && <AccountBar />}
      <ChartApp auth={auth} />
    </>
  );
}
