/**
 * 求测社区：分享起局时间与问题，其他用户预测，求测人评分；结帖时评分最高的预测得奖励点，
 * 奖励点可兑换高级版折扣券。接口都在 /api/community/*，只显示昵称，不出现邮箱。
 */

import { accountChanged } from "./account";
import type { Settings } from "./yinpan";
import { cityLabel } from "./cities";
import { getLang, tr } from "./i18n";

export type Which = "open" | "closed" | "mine" | "answered";

export type PostSummary = {
  id: string;
  nickname: string;
  question: string;
  status: "open" | "closed";
  answers: number;
  created: string;
  mine: boolean;
};

export type Answer = {
  id: string;
  nickname: string;
  created: string;
  text: string;
  stars: number | null;
  rewarded: number;
  mine: boolean;
};

export type Post = {
  id: string;
  nickname: string;
  created: string;
  question: string;
  time: string;
  settings: Settings;
  status: "open" | "closed";
  closed: string;
  answers: Answer[];
  mine: boolean;
  admin: boolean;
  answered: boolean;
};

export type Coupon = { id: string; percent: number; points: number; created: string; used: boolean; used_at: string };

export type Profile = {
  nickname: string;
  points: number;
  earned: number;
  coupons: Coupon[];
  rules: { reward: number; min_stars: number; max_open: number; points_per_10: number; discounts: number[] };
};

async function call<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(`/api/community${path}`, {
      ...rest,
      ...(json === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(json) }),
    });
  } catch {
    throw new Error(tr("网络连接失败，请重试。", "Network error. Please try again."));
  }
  if (!res.ok) {
    let message = tr("求测社区出错，请稍后再试。", "Community error. Please try again later.");
    try {
      const detail = (await res.json()).detail;
      if (typeof detail === "string") message = detail;
      else if (res.status === 422) message = tr("内容不符合要求，请检查后再提交。", "The content isn't valid. Please check and resubmit.");
    } catch {
      // 非 JSON 响应
    }
    if (res.status === 401) message = tr("登录已过期，请重新登录。", "Your session has expired. Please sign in again.");
    throw new Error(message);
  }
  return res.json();
}

const post = (id: string) => `/posts/${encodeURIComponent(id)}`;

export const listPosts = async (which: Which) => (await call<{ posts: PostSummary[] }>(`/posts?which=${which}`)).posts;
export const getPost = (id: string) => call<Post>(post(id));
export const createPost = (question: string, time: string, settings: Settings) =>
  call<Post>("/posts", { method: "POST", json: { question, time, settings } });
export const deletePost = (id: string) => call<{ ok: true }>(post(id), { method: "DELETE" });
export const answerPost = (id: string, text: string) =>
  call<Post>(`${post(id)}/answers`, { method: "POST", json: { text } });
export const deleteAnswer = (id: string, answerId: string) =>
  call<Post>(`${post(id)}/answers/${answerId}`, { method: "DELETE" });
export const rateAnswer = (id: string, answerId: string, stars: number) =>
  call<Post>(`${post(id)}/answers/${answerId}/stars`, { method: "PUT", json: { stars } });
export const closePost = (id: string) => call<Post>(`${post(id)}/close`, { method: "POST" });

export const fetchProfile = () => call<Profile>("/profile");
export const setNickname = (nickname: string) => call<Profile>("/profile", { method: "PUT", json: { nickname } });
export async function redeem(percent: number): Promise<Profile> {
  const profile = await call<Profile>("/redeem", { method: "POST", json: { percent } });
  accountChanged();
  return profile;
}

/** 结帖时会得奖的预测：评分最高且不低于 minStars，并列的都算 */
export function leaders(answers: Answer[], minStars: number): Set<string> {
  const top = Math.max(0, ...answers.map((a) => a.stars ?? 0));
  return new Set(top >= minStars ? answers.filter((a) => a.stars === top).map((a) => a.id) : []);
}

export const placeText = (s: Settings) =>
  `${cityLabel(s.city, getLang() === "en") || (s.trueSolar ? `${tr("经度", "longitude")} ${s.longitude}` : "")}${s.trueSolar ? tr(" · 真太阳时", " · true solar time") : ""} · ${s.tz}`;
