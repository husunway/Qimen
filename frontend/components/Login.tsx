"use client";

import { useEffect, useRef, useState } from "react";
import {
  appleSignIn, Cancelled, exchange, logout, microsoftSignIn, prepareApple, prepareMicrosoft,
  PROVIDER_NAMES, renderGoogleButton, type Provider, type Providers, type User,
} from "@/lib/auth";
import { appSignIn, inApp } from "@/lib/app";
import { tr, useT } from "@/lib/i18n";

type Props = {
  providers: Providers;
  user: User | null;
  onChange: (user: User | null) => void;
};

type Ready = {
  apple?: Awaited<ReturnType<typeof prepareApple>>;
  microsoft?: Awaited<ReturnType<typeof prepareMicrosoft>>;
};

const APPLE_LOGO =
  "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701";

function MicrosoftLogo() {
  return (
    <svg viewBox="0 0 21 21" width="18" height="18" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}

/** 未登录时列出已配置的登录方式；已登录时显示账号和退出 */
export function Login({ providers, user, onChange }: Props) {
  const google = useRef<HTMLDivElement>(null);
  const callback = useRef(onChange);
  const [ready, setReady] = useState<Ready>({});
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState("");
  const t = useT();
  const signedIn = user !== null;
  // iPhone App 里 Google 不允许登录：改由 App 打开 Safari 登录，不加载各家的登录脚本
  const [app] = useState(inApp);

  useEffect(() => {
    callback.current = onChange;
  });

  async function finish(provider: Provider, getToken: () => Promise<string>) {
    setError("");
    setBusy(provider);
    try {
      callback.current(await exchange(provider, await getToken()));
    } catch (e) {
      if (!(e instanceof Cancelled)) setError(e instanceof TypeError ? tr("网络连接失败，请重试。", "Network error. Please try again.") : (e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });

  useEffect(() => {
    if (signedIn || app) return;
    let cancelled = false;
    const failed = (name: string) => () => !cancelled && setError(tr(`${name} 登录加载失败，请检查网络后刷新页面。`, `${name} sign-in failed to load. Check your connection and refresh.`));
    if (providers.google && google.current) {
      renderGoogleButton(google.current, providers.google, (token) =>
        finishRef.current("google", async () => token),
      ).catch(failed("Google"));
    }
    if (providers.apple) {
      prepareApple(providers.apple)
        .then((apple) => !cancelled && setReady((r) => ({ ...r, apple })))
        .catch(failed("Apple"));
    }
    if (providers.microsoft) {
      prepareMicrosoft(providers.microsoft)
        .then((microsoft) => !cancelled && setReady((r) => ({ ...r, microsoft })))
        .catch(failed("Microsoft"));
    }
    return () => {
      cancelled = true;
    };
  }, [providers.google, providers.apple, providers.microsoft, signedIn, app]);

  if (user) {
    return (
      <p className="signed-in">
        {t("已登录", "Signed in as")} <b>{user.email}</b>{t(`（${PROVIDER_NAMES[user.provider]}）`, ` (${PROVIDER_NAMES[user.provider]})`)}
        <button
          type="button"
          className="link"
          onClick={async () => {
            await logout().catch(() => undefined);
            onChange(null);
          }}
        >
          {t("退出", "Sign out")}
        </button>
      </p>
    );
  }

  if (app) {
    return (
      <div className="login">
        <p className="hint">{t("本站仅限授权账号使用，请先登录。会跳到 Safari 登录（可用 Google、Apple 或 Microsoft 账号），完成后自动回到 App。", "This site is for authorized accounts only. Please sign in. Safari will open for sign-in (Google, Apple or Microsoft), then return to the app.")}</p>
        <div className="login-buttons">
          <button type="button" className="sso" onClick={appSignIn}>
            {t("登录", "Sign in")}
          </button>
        </div>
      </div>
    );
  }

  const { apple, microsoft } = ready;
  return (
    <div className="login">
      <p className="hint">{t("本站仅限授权账号使用，请先登录。", "This site is for authorized accounts only. Please sign in.")}</p>
      <div className="login-buttons">
        {providers.google && <div ref={google} className="google-button" />}
        {providers.apple && (
          <button
            type="button"
            className="sso apple"
            disabled={!apple || busy !== null}
            onClick={() => apple && finish("apple", () => appleSignIn(apple))}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path fill="currentColor" d={APPLE_LOGO} />
            </svg>
            {t("通过 Apple 登录", "Sign in with Apple")}
          </button>
        )}
        {providers.microsoft && (
          <button
            type="button"
            className="sso microsoft"
            disabled={!microsoft || busy !== null}
            onClick={() => microsoft && finish("microsoft", () => microsoftSignIn(microsoft))}
          >
            <MicrosoftLogo />
            {t("通过 Microsoft 登录", "Sign in with Microsoft")}
          </button>
        )}
      </div>
      {busy && <p className="hint">{t("正在登录…", "Signing in…")}</p>}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
