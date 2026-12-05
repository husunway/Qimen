/** Google 登录（Google Identity Services）。令牌由后端核验，这里只解出邮箱和有效期用于显示。 */

export type Session = { token: string; email: string; exp: number };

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
      initialize(config: {
        client_id: string;
        callback: (r: CredentialResponse) => void;
        auto_select?: boolean;
        use_fedcm_for_prompt?: boolean;
      }): void;
      renderButton(el: HTMLElement, options: Record<string, string | number>): void;
      prompt(): void;
      disableAutoSelect(): void;
    };
  };
};
declare global {
  interface Window {
    google?: Gis;
  }
}

const KEY = "qimen.google";
// 留一分钟余量，避免发出请求时刚好过期
const MARGIN_MS = 60_000;

export function decode(token: string): Session | null {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(part), (c) => c.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    return { token, email: String(claims.email ?? ""), exp: Number(claims.exp) * 1000 };
  } catch {
    return null;
  }
}

export const isFresh = (s: Session | null): s is Session => !!s && s.exp - MARGIN_MS > Date.now();

/** 读出保存的登录；过期的也返回，用来判断要不要静默续期 */
export function loadSession(): Session | null {
  try {
    const token = localStorage.getItem(KEY);
    return token ? decode(token) : null;
  } catch {
    return null;
  }
}

export function saveSession(s: Session | null) {
  try {
    if (s) localStorage.setItem(KEY, s.token);
    else localStorage.removeItem(KEY);
  } catch {
    // 隐私模式下可能禁止存储
  }
}

/** 后端没配置 Google 登录（本机开发）时返回 null */
export async function fetchClientId(): Promise<string | null> {
  const res = await fetch("/api/auth/config");
  if (!res.ok) throw new Error("auth config unavailable");
  return (await res.json()).google_client_id ?? null;
}

let gis: Promise<Gis> | null = null;

export function loadGis(): Promise<Gis> {
  gis ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => (window.google ? resolve(window.google) : reject(new Error("gis missing")));
    script.onerror = () => {
      gis = null;
      reject(new Error("gis load failed"));
    };
    document.head.appendChild(script);
  });
  return gis;
}
