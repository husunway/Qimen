import { tr } from "./i18n";
import type { Tab } from "./tabs";
/**
 * 订阅与用量：/api/account 给当前账号；/api/admin/* 只有管理员能用。
 * AI 分析结束、存或删记录后广播 ACCOUNT_CHANGED，用量显示随之刷新。
 */

export type PlanId = "free" | "standard" | "premium";
export type Plan = { name: string; ai: number; records: number };

export type AccountStatus = {
  email: string | null;
  plan: PlanId | "admin" | "local";
  plan_name: string;
  ai_limit: number | null; // null 为不限
  ai_used: number;
  records_limit: number | null;
  records_used: number;
  admin: boolean;
  plans: Record<PlanId, Plan>;
  tabs: Tab[]; // 这个账号能用的功能页
};

export type AccountRow = {
  email: string;
  plan: PlanId;
  ai_used: number;
  records: number;
  created: string;
  note: string;
  from_env: boolean; // 在环境变量 ALLOWED_EMAILS 名单里
  points: number; // 求测奖励点
  coupons: { id: string; percent: number; created: string }[]; // 未用的高级版折扣券
};

export const ACCOUNT_CHANGED = "qimen:account-changed";
export const accountChanged = () => window.dispatchEvent(new Event(ACCOUNT_CHANGED));

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    throw new Error(tr("网络连接失败，请重试。", "Network error. Please try again."));
  }
  if (!res.ok) {
    let message = tr("账户服务出错，请稍后再试。", "Account service error. Please try again later.");
    try {
      const detail = (await res.json()).detail;
      if (typeof detail === "string") message = detail;
    } catch {
      // 非 JSON 响应
    }
    if (res.status === 401) message = tr("登录已过期，请重新登录。", "Your session has expired. Please sign in again.");
    if (res.status === 422 && path.startsWith("/api/admin/accounts/")) message = tr("邮箱或订阅无效，请检查。", "Invalid email or plan. Please check.");
    throw new Error(message);
  }
  return res.json();
}

export const fetchAccount = () => call<AccountStatus>("/api/account");

export const listAccounts = () => call<{ accounts: AccountRow[]; plans: Record<PlanId, Plan> }>("/api/admin/accounts");

export const setPlan = (email: string, plan: PlanId, note?: string) =>
  call<{ ok: true }>(`/api/admin/accounts/${encodeURIComponent(email)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(note === undefined ? { plan } : { plan, note }),
  });

export const markCouponUsed = (email: string, couponId: string) =>
  call<{ ok: true }>(`/api/admin/accounts/${encodeURIComponent(email)}/coupons/${couponId}/use`, { method: "POST" });

export const removeAccount = (email: string) =>
  call<{ ok: true }>(`/api/admin/accounts/${encodeURIComponent(email)}`, { method: "DELETE" });

export type PlanTabs = Record<PlanId, Tab[]>;

export const getPlanTabs = () => call<{ tabs: PlanTabs }>("/api/admin/plan-tabs");

export const savePlanTabs = (tabs: PlanTabs) =>
  call<{ tabs: PlanTabs }>("/api/admin/plan-tabs", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tabs }),
  });

/** 登录尝试；reason 见后端 auth.Rejected：unsupported、service、invalid、unverified、not_allowed。 */
export type LoginAttempt = {
  time: string; // ISO 8601，UTC
  email: string;
  email_checked: boolean; // false 表示邮箱取自没核验过的凭证
  provider: string;
  via: "web" | "app";
  ok: boolean;
  reason: string;
  ip: string;
  agent: string;
};

export const listLogins = () => call<{ attempts: LoginAttempt[]; days: number }>("/api/admin/logins");
