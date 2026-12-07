"use client";

import { useEffect, useState } from "react";
import { fetchConfig, fetchMe, type Providers, type User } from "@/lib/auth";
import { Login } from "@/components/Login";
import { tr } from "@/lib/i18n";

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
  if (!res.ok) throw new Error(res.status === 401 ? tr("登录已过期，请重新登录。", "Your session has expired. Please sign in again.") : tr("无法完成登录，请关闭后重试。", "Couldn't finish signing in. Close this page and try again."));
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
      !cancelled && setState({ status: "error", message: e instanceof Error ? e.message : tr("网络连接失败，请重试。", "Network error. Please try again.") });
    if (!CHALLENGE.test(c)) {
      queueMicrotask(() => setState({ status: "error", message: tr("请从奇门遁甲 App 里点“登录”打开本页。", "Open this page from the Qi Men app's “Sign in” button.") }));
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
      <h1>{tr("奇门遁甲 · App 登录", "Qi Men Dun Jia · app sign-in")}</h1>
      {state.status === "loading" && <p className="hint">{tr("正在检查登录状态…", "Checking sign-in…")}</p>}
      {state.status === "login" && <Login providers={state.providers} user={null} onChange={signedIn} />}
      {state.status === "returning" && (
        <>
          <p>{tr("登录成功，正在返回 App……如果 Safari 询问是否在“奇门遁甲”中打开，请点“打开”。", "Signed in. Returning to the app… If Safari asks whether to open it in the app, tap “Open”.")}</p>
          <p>
            <button type="button" onClick={() => handBack(challenge).catch(() => undefined)}>
              {tr("返回奇门遁甲 App", "Back to the app")}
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
