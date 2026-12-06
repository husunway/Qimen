"use client";

import { useEffect, useState } from "react";
import { fetchConfig, fetchMe, SIGNED_OUT, type Providers, type User } from "@/lib/auth";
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

/** 整站只对登录的授权账号开放：没登录只显示登录页 */
export function AuthGate() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    localStorage.removeItem("qimen.google"); // 旧版把 Google 令牌存在这里
    Promise.all([fetchConfig(), fetchMe()])
      .then(([config, user]) => !cancelled && setState({ status: "ready", ...config, user }))
      .catch(() => !cancelled && setState({ status: "error" }));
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

  if (state.status === "loading") return <h1>奇门遁甲</h1>;
  if (state.status === "error") {
    return (
      <>
        <h1>奇门遁甲</h1>
        <p className="error" role="alert">无法连接服务器，请稍后刷新重试。</p>
      </>
    );
  }

  const setUser = (user: User | null) => setState({ ...state, user });
  const loginEnabled = Object.keys(state.providers).length > 0;
  const auth: Auth = { providers: state.providers, storage: state.storage, user: state.user, setUser };

  if (loginEnabled && !state.user) {
    return (
      <>
        <h1>奇门遁甲</h1>
        <section className="gate" aria-label="登录">
          <Login providers={state.providers} user={null} onChange={setUser} />
        </section>
      </>
    );
  }

  return (
    <>
      <header className="site-head">
        <h1>奇门遁甲</h1>
        {state.user && <Login providers={state.providers} user={state.user} onChange={setUser} />}
      </header>
      {state.user && <AccountBar />}
      <ChartApp auth={auth} />
    </>
  );
}
