import { tr } from "./i18n";
/**
 * 登录：Google、Apple、Microsoft 各用官方 SDK 弹窗拿到 ID token，交给后端核验后换成本站的 HttpOnly 会话 cookie。
 * 页面上不保存任何令牌；之后对 /api 的请求浏览器会自动带上 cookie。
 */

export type Provider = "google" | "apple" | "microsoft";
export type User = { email: string; provider: Provider };
/** 已配置的登录方式及其 Client ID */
export type Providers = Partial<Record<Provider, string>>;

export const PROVIDER_NAMES: Record<Provider, string> = { google: "Google", apple: "Apple", microsoft: "Microsoft" };

/** 接口回 401 时广播，AuthGate 收到后回到登录页 */
export const SIGNED_OUT = "qimen:signed-out";
export const signedOut = () => window.dispatchEvent(new Event(SIGNED_OUT));

/** 用户自己关掉了登录窗口：不算错误，不提示 */
export class Cancelled extends Error {}

async function detail(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body.detail === "string") return body.detail;
  } catch {
    // 非 JSON 响应
  }
  return fallback;
}

/** 已配置的登录方式，以及服务器能否存历史记录 */
export async function fetchConfig(): Promise<{ providers: Providers; storage: boolean }> {
  const res = await fetch("/api/auth/config");
  if (!res.ok) throw new Error("auth config unavailable");
  const body = await res.json();
  return { providers: body.providers ?? {}, storage: !!body.storage };
}

export async function fetchMe(): Promise<User | null> {
  const res = await fetch("/api/auth/me");
  return res.ok ? (await res.json()).user : null;
}

/** 用第三方 ID token 换本站会话；被拒时抛出可直接显示的错误 */
export async function exchange(provider: Provider, idToken: string): Promise<User> {
  const res = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider, id_token: idToken }),
  });
  if (!res.ok) throw new Error(await detail(res, tr("登录失败，请重试。", "Sign-in failed. Please try again.")));
  return res.json();
}

export async function logout(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST" });
  window.google?.accounts.id.disableAutoSelect();
}

// ---- 外部脚本 ----

const scripts = new Map<string, Promise<void>>();

function loadScript(src: string): Promise<void> {
  let p = scripts.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scripts.delete(src);
        reject(new Error(`load failed: ${src}`));
      };
      document.head.appendChild(script);
    });
    scripts.set(src, p);
  }
  return p;
}

// ---- Google（Google Identity Services） ----

type CredentialResponse = { credential: string };
export type TokenResponse = { access_token?: string; expires_in?: number | string; error?: string };
type Gis = {
  accounts: {
    oauth2: {
      initTokenClient(config: {
        client_id: string;
        scope: string;
        hint?: string;
        prompt?: string;
        callback: (r: TokenResponse) => void;
        error_callback?: (e: { type: string }) => void;
      }): { requestAccessToken(): void };
      hasGrantedAllScopes(r: TokenResponse, scope: string): boolean;
    };
    id: {
      initialize(config: { client_id: string; callback: (r: CredentialResponse) => void }): void;
      renderButton(el: HTMLElement, options: Record<string, string | number>): void;
      disableAutoSelect(): void;
    };
  };
};

// ---- Apple（Sign in with Apple JS，弹窗模式） ----

type AppleSignInResponse = { authorization: { id_token: string } };
type AppleId = {
  auth: {
    init(config: { clientId: string; scope: string; redirectURI: string; usePopup: boolean }): void;
    signIn(): Promise<AppleSignInResponse>;
  };
};

declare global {
  interface Window {
    google?: Gis;
    AppleID?: AppleId;
  }
}

export async function loadGis(): Promise<Gis> {
  await loadScript("https://accounts.google.com/gsi/client");
  if (!window.google) throw new Error("gis missing");
  return window.google;
}

/** 在 el 里画 Google 官方登录按钮；点了以后 onToken 收到 ID token */
export async function renderGoogleButton(el: HTMLElement, clientId: string, onToken: (idToken: string) => void) {
  const google = await loadGis();
  google.accounts.id.initialize({ client_id: clientId, callback: (r) => onToken(r.credential) });
  el.replaceChildren(); // 开发模式下 effect 会跑两次，别画出两个按钮
  google.accounts.id.renderButton(el, {
    type: "standard", theme: "outline", size: "large", text: "signin_with", locale: "zh_CN", width: 260,
  });
}

/** 预先加载并初始化，点击时才能同步弹窗、不被浏览器拦截 */
export async function prepareApple(clientId: string): Promise<AppleId> {
  await loadScript("https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/zh_CN/appleid.auth.js");
  const apple = window.AppleID;
  if (!apple) throw new Error("apple js missing");
  // 弹窗模式下结果由 Apple 页面回传，但 redirectURI 仍须与 Apple 后台登记的 Return URL 完全一致
  apple.auth.init({ clientId, scope: "email", redirectURI: `${location.origin}/`, usePopup: true });
  return apple;
}

export async function appleSignIn(apple: AppleId): Promise<string> {
  try {
    return (await apple.auth.signIn()).authorization.id_token;
  } catch (e) {
    const code = (e as { error?: string })?.error;
    if (code === "popup_closed_by_user" || code === "user_cancelled_authorize") throw new Cancelled();
    throw new Error(tr("Apple 登录失败，请重试。", "Apple sign-in failed. Please try again."));
  }
}

// ---- Microsoft（MSAL，弹窗回到 /auth/microsoft 页面转交结果） ----

type Msal = import("@azure/msal-browser").PublicClientApplication;

export async function prepareMicrosoft(clientId: string): Promise<Msal> {
  const { PublicClientApplication } = await import("@azure/msal-browser");
  const msal = new PublicClientApplication({
    auth: {
      clientId,
      // common：个人账号（outlook.com、hotmail.com）和工作、学校账号都可以
      authority: "https://login.microsoftonline.com/common",
      redirectUri: `${location.origin}/auth/microsoft`,
    },
    cache: { cacheLocation: "sessionStorage" },
  });
  await msal.initialize();
  return msal;
}

export async function microsoftSignIn(msal: Msal): Promise<string> {
  try {
    const result = await msal.loginPopup({ scopes: ["openid", "profile", "email"], prompt: "select_account" });
    return result.idToken;
  } catch (e) {
    const code = (e as { errorCode?: string })?.errorCode;
    if (code === "user_cancelled") throw new Cancelled();
    if (code === "popup_window_error") throw new Error(tr("登录窗口被浏览器拦截，请允许本站弹出窗口后重试。", "The browser blocked the sign-in window. Allow pop-ups for this site and try again."));
    throw new Error(tr("Microsoft 登录失败，请重试。", "Microsoft sign-in failed. Please try again."));
  }
}
