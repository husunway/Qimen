"use client";

import { useEffect, useState } from "react";
import { fetchConfig, fetchMe, type Providers, type User } from "@/lib/auth";
import { Login } from "@/components/Login";

/**
 * iPhone App 登录：App 用 Safari 打开 /auth/app?challenge=…，
 * 在这里照常登录后取一次性 code，跳回 qimen://auth?code=…，由 App 换成会话（见 backend/qimen/auth.py）。
 */
type State =
  | { status: "loading" }
  | { status: "login"; providers: Providers }
  | { status: "returning" }
  | { status: "error"; message: string };

const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

async function handBack(challenge: string): Promise<void> {
  const res = await fetch("/api/auth/app-code", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challenge }),
  });
  if (!res.ok) throw new Error(res.status === 401 ? "登录已过期，请重新登录。" : "无法完成登录，请关闭后重试。");
  const { code } = (await res.json()) as { code: string };
  location.href = `qimen://auth?code=${encodeURIComponent(code)}`;
}

export default function AppLogin() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [challenge, setChallenge] = useState("");

  useEffect(() => {
    const c = new URLSearchParams(location.search).get("challenge") ?? "";
    let cancelled = false;
    const fail = (e: unknown) =>
      !cancelled && setState({ status: "error", message: e instanceof Error ? e.message : "网络连接失败，请重试。" });
    if (!CHALLENGE.test(c)) {
      queueMicrotask(() => setState({ status: "error", message: "请从奇门遁甲 App 里点“登录”打开本页。" }));
      return;
    }
    queueMicrotask(() => setChallenge(c));
    Promise.all([fetchConfig(), fetchMe()])
      .then(async ([config, user]) => {
        if (cancelled) return;
        if (user) {
          setState({ status: "returning" });
          await handBack(c);
        } else setState({ status: "login", providers: config.providers });
      })
      .catch(fail);
    return () => {
      cancelled = true;
    };
  }, []);

  const signedIn = (user: User | null) => {
    if (!user) return;
    setState({ status: "returning" });
    handBack(challenge).catch((e: Error) => setState({ status: "error", message: e.message }));
  };

  return (
    <main style={{ padding: 16 }}>
      <h1>奇门遁甲 · App 登录</h1>
      {state.status === "loading" && <p className="hint">正在检查登录状态…</p>}
      {state.status === "login" && <Login providers={state.providers} user={null} onChange={signedIn} />}
      {state.status === "returning" && (
        <>
          <p>登录成功，正在返回 App……如果 Safari 询问是否在“奇门遁甲”中打开，请点“打开”。</p>
          <p>
            <button type="button" onClick={() => handBack(challenge).catch(() => undefined)}>
              返回奇门遁甲 App
            </button>
          </p>
        </>
      )}
      {state.status === "error" && (
        <p className="error" role="alert">
          {state.message}
        </p>
      )}
    </main>
  );
}
