/**
 * 把分析存进用户自己的 Google Drive，并从中载入历史。
 *
 * 浏览器直接调用 Drive API，权限只要 drive.file：只能读写本站建的文件，看不到 Drive 里别的东西。
 * 每条记录存两个文件：.json 供载入，.html 供在 Drive 里直接打开阅读。
 */

import type { Asker } from "./analysis";
import { loadGis, type TokenResponse } from "./auth";
import type { Chart, Settings } from "./yinpan";

const SCOPE = "https://www.googleapis.com/auth/drive.file";
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";
const FOLDER_NAME = "奇门阴盘";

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
  htmlLink: string | null;
};

export class DriveError extends Error {}

let token: { value: string; exp: number } | null = null;
let folder: string | null = null;

/** 必须在点击事件里调用：首次会弹出 Google 授权窗口，之后一小时内直接用缓存 */
export async function authorize(clientId: string, hint?: string): Promise<string> {
  if (token && token.exp - 60_000 > Date.now()) return token.value;
  const google = await loadGis();
  return new Promise((resolve, reject) => {
    google.accounts.oauth2
      .initTokenClient({
        client_id: clientId,
        scope: SCOPE,
        hint,
        prompt: "",
        callback: (r: TokenResponse) => {
          if (r.error || !r.access_token) return reject(new DriveError("Google Drive 授权失败，请重试。"));
          if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) {
            return reject(new DriveError("需要勾选允许访问 Google Drive 才能保存和载入。"));
          }
          token = { value: r.access_token, exp: Date.now() + Number(r.expires_in ?? 3600) * 1000 };
          resolve(token.value);
        },
        error_callback: (e) =>
          reject(
            new DriveError(
              e.type === "popup_closed" ? "已取消 Google Drive 授权。" : "无法打开 Google 授权窗口，请允许本站弹出窗口后重试。",
            ),
          ),
      })
      .requestAccessToken();
  });
}

async function call(access: string, url: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${access}` } });
  if (res.ok) return res;
  if (res.status === 401) {
    token = null;
    throw new DriveError("Google Drive 授权已过期，请再点一次。");
  }
  if (res.status === 404) folder = null;
  let reason = "";
  try {
    reason = (await res.json()).error?.errors?.[0]?.reason ?? "";
  } catch {
    // 非 JSON 响应
  }
  if (reason === "accessNotConfigured") throw new DriveError("Google Cloud 项目里还没启用 Google Drive API。");
  if (reason === "storageQuotaExceeded") throw new DriveError("Google Drive 空间已满。");
  throw new DriveError("Google Drive 出错，请稍后再试。");
}

// Drive 查询语句里的字符串要转义反斜杠和单引号
const quote = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

async function list(access: string, q: string, fields: string, extra = ""): Promise<Record<string, unknown>[]> {
  const params = new URLSearchParams({ q, fields: `files(${fields})`, pageSize: "200", spaces: "drive" });
  const res = await call(access, `${API}/files?${params}${extra}`);
  return (await res.json()).files ?? [];
}

async function folderId(access: string): Promise<string> {
  if (folder) return folder;
  const found = await list(
    access,
    "mimeType='application/vnd.google-apps.folder' and appProperties has { key='qimen' and value='folder' } and trashed=false",
    "id",
  );
  if (found.length) return (folder = String(found[0].id));
  const res = await call(access, `${API}/files?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: FOLDER_NAME,
      mimeType: "application/vnd.google-apps.folder",
      appProperties: { qimen: "folder" },
    }),
  });
  return (folder = (await res.json()).id);
}

/** 同名时依次加 _v2、_v3，不覆盖旧文件 */
async function uniqueName(access: string, parent: string, base: string): Promise<string> {
  const taken = new Set(
    (await list(access, `${quote(parent)} in parents and name contains ${quote(base)} and trashed=false`, "name")).map(
      (f) => String(f.name).replace(/\.(json|html)$/, ""),
    ),
  );
  let name = base;
  for (let v = 2; taken.has(name); v++) name = `${base}_v${v}`;
  return name;
}

async function upload(access: string, metadata: object, content: string, mime: string): Promise<{ id: string; webViewLink?: string }> {
  const boundary = `qimen-${crypto.randomUUID()}`;
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,
    `--${boundary}\r\nContent-Type: ${mime}; charset=UTF-8\r\n\r\n`,
    content,
    `\r\n--${boundary}--`,
  ]);
  const res = await call(access, `${UPLOAD}/files?uploadType=multipart&fields=id,webViewLink`, {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
  });
  return res.json();
}

/** 返回 HTML 报告在 Drive 里的链接 */
export async function saveReport(access: string, report: SavedReport, html: string, baseName: string): Promise<string> {
  const parent = await folderId(access);
  const name = await uniqueName(access, parent, baseName);
  const page = await upload(access, { name: `${name}.html`, parents: [parent], mimeType: "text/html" }, html, "text/html");
  await upload(
    access,
    {
      name: `${name}.json`,
      parents: [parent],
      mimeType: "application/json",
      description: report.asker.question,
      appProperties: { qimen: "record", time: report.time, html: page.id },
    },
    JSON.stringify(report),
    "application/json",
  );
  return page.webViewLink ?? viewLink(page.id);
}

const viewLink = (id: string) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;

export async function listHistory(access: string): Promise<HistoryEntry[]> {
  const files = await list(
    access,
    "appProperties has { key='qimen' and value='record' } and trashed=false",
    "id,description,createdTime,appProperties",
    "&orderBy=createdTime desc",
  );
  return files.map((f) => {
    const props = (f.appProperties ?? {}) as Record<string, string>;
    return {
      id: String(f.id),
      question: String(f.description ?? ""),
      time: props.time ?? "",
      savedAt: String(f.createdTime ?? ""),
      htmlLink: props.html ? viewLink(props.html) : null,
    };
  });
}

export async function loadReport(access: string, id: string): Promise<SavedReport> {
  const res = await call(access, `${API}/files/${encodeURIComponent(id)}?alt=media`);
  const data = await res.json().catch(() => null);
  if (data?.version !== 1 || !data.chart?.plate || typeof data.text !== "string" || !data.settings || !data.asker) {
    throw new DriveError("这份记录已损坏或不是本站保存的。");
  }
  return data as SavedReport;
}
