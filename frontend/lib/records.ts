/**
 * 历史记录：存在服务器的 Azure Blob Storage 里，经 /api/records 读写。
 * 登录会话在 cookie 里，浏览器自动带上；每个账号只看得到自己的记录。
 */

import { accountChanged } from "./account";
import type { Asker } from "./analysis";
import type { Chart, Settings } from "./yinpan";
import { tr } from "./i18n";

export type SavedReport = {
  version: 1;
  savedAt: string;
  time: string;
  settings: Settings;
  asker: Asker;
  chart: Chart;
  text: string;
};

export type HistoryEntry = {
  id: string;
  question: string;
  time: string;
  savedAt: string;
};

export class RecordError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call(path: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`/api/records${path}`, init);
  } catch {
    throw new RecordError(tr("网络连接失败，请重试。", "Network error. Please try again."), 0);
  }
  if (res.ok) return res;
  let message = tr("历史记录出错，请稍后再试。", "History error. Please try again later.");
  try {
    const detail = (await res.json()).detail;
    if (typeof detail === "string") message = detail;
  } catch {
    // 非 JSON 响应
  }
  if (res.status === 401) message = tr("登录已过期，请重新登录。", "Your session has expired. Please sign in again.");
  throw new RecordError(message, res.status);
}

/** 报告页地址：在新标签打开即可阅读（服务器把它放在沙箱里，不跑脚本） */
export const reportUrl = (id: string) => `/api/records/${encodeURIComponent(id)}/html`;

export async function saveRecord(
  report: Omit<SavedReport, "version" | "savedAt">,
  html: string,
  title: string,
): Promise<string> {
  const res = await call("", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...report, html, title }),
  });
  accountChanged();
  return (await res.json()).id;
}

export async function listRecords(): Promise<HistoryEntry[]> {
  return (await (await call("")).json()).records;
}

export async function loadRecord(id: string): Promise<SavedReport> {
  const data = await (await call(`/${encodeURIComponent(id)}`)).json().catch(() => null);
  if (data?.version !== 1 || !data.chart?.plate || typeof data.text !== "string" || !data.settings || !data.asker) {
    throw new RecordError(tr("这份记录已损坏。", "This record is damaged."), 0);
  }
  return data as SavedReport;
}

export async function deleteRecord(id: string): Promise<void> {
  await call(`/${encodeURIComponent(id)}`, { method: "DELETE" });
  accountChanged();
}
