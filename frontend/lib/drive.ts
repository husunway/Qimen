/**
 * 一键把历史记录的报告页同步到用户自己 Google Drive 的“Qimen History”文件夹（仅 Google 账号）。
 *
 * 浏览器直接调用 Drive API，权限只要 drive.file：只能读写本站建的文件，看不到 Drive 里别的东西。
 * 访问令牌只放在内存里，一小时后失效。已同步过的记录按 appProperties.qimenId 识别，不会重复上传。
 */

import { reportName } from "./analysis";
import { loadGis, type TokenResponse } from "./auth";
import { reportUrl, type HistoryEntry } from "./records";
import { tr } from "./i18n";

const SCOPE = "https://www.googleapis.com/auth/drive.file";
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";
export const FOLDER_NAME = "Qimen History";

export class DriveError extends Error {}

let token: { value: string; exp: number } | null = null;

/** 预先加载 Google 脚本：授权窗口必须在点击时同步打开，否则会被浏览器拦截 */
export const prepareDrive = () => loadGis().catch(() => undefined);

/** 必须在点击事件里调用：首次弹出 Google 授权窗口，之后一小时内直接用缓存 */
export function authorize(clientId: string, hint?: string): Promise<string> {
  if (token && token.exp - 60_000 > Date.now()) return Promise.resolve(token.value);
  const google = window.google;
  if (!google) return Promise.reject(new DriveError(tr("Google 脚本还没加载好，请稍等片刻再点。", "Google is still loading. Wait a moment and try again.")));
  return new Promise((resolve, reject) => {
    google.accounts.oauth2
      .initTokenClient({
        client_id: clientId,
        scope: SCOPE,
        hint,
        prompt: "",
        callback: (r: TokenResponse) => {
          if (r.error || !r.access_token) return reject(new DriveError(tr("Google Drive 授权失败，请重试。", "Google Drive authorization failed. Please try again.")));
          if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) {
            return reject(new DriveError(tr("需要勾选允许访问 Google Drive 才能同步。", "Allow access to Google Drive to sync.")));
          }
          token = { value: r.access_token, exp: Date.now() + Number(r.expires_in ?? 3600) * 1000 };
          resolve(token.value);
        },
        error_callback: (e) =>
          reject(
            new DriveError(
              e.type === "popup_closed" ? tr("已取消 Google Drive 授权。", "Google Drive authorization cancelled.") : tr("无法打开 Google 授权窗口，请允许本站弹出窗口后重试。", "Couldn't open the Google window. Allow pop-ups for this site and try again."),
            ),
          ),
      })
      .requestAccessToken();
  });
}

async function call(access: string, url: string, init: RequestInit = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${access}` } });
  } catch {
    throw new DriveError(tr("连不上 Google Drive，请检查网络后重试。", "Can't reach Google Drive. Check your connection and try again."));
  }
  if (res.ok) return res;
  if (res.status === 401) {
    token = null;
    throw new DriveError(tr("Google Drive 授权已过期，请再点一次。", "Google Drive authorization expired. Please click again."));
  }
  let reason = "";
  try {
    reason = (await res.json()).error?.errors?.[0]?.reason ?? "";
  } catch {
    // 非 JSON 响应
  }
  if (reason === "accessNotConfigured") throw new DriveError(tr("Google Cloud 项目里还没启用 Google Drive API。", "The Google Drive API isn't enabled in the Google Cloud project."));
  if (reason === "storageQuotaExceeded") throw new DriveError(tr("Google Drive 空间已满。", "Google Drive is full."));
  throw new DriveError(tr("Google Drive 出错，请稍后再试。", "Google Drive error. Please try again later."));
}

type DriveFile = { id: string; name?: string; webViewLink?: string; appProperties?: Record<string, string> };

async function list(access: string, q: string, fields: string): Promise<DriveFile[]> {
  const files: DriveFile[] = [];
  let pageToken = "";
  do {
    const params = new URLSearchParams({
      q, fields: `nextPageToken,files(${fields})`, pageSize: "1000", spaces: "drive",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const body = await (await call(access, `${API}/files?${params}`)).json();
    files.push(...(body.files ?? []));
    pageToken = body.nextPageToken ?? "";
  } while (pageToken);
  return files;
}

async function folder(access: string): Promise<DriveFile> {
  const found = await list(
    access,
    "mimeType='application/vnd.google-apps.folder' and appProperties has { key='qimen' and value='history' } and trashed=false",
    "id,webViewLink",
  );
  if (found.length) return found[0];
  const res = await call(access, `${API}/files?fields=id,webViewLink`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: FOLDER_NAME,
      mimeType: "application/vnd.google-apps.folder",
      appProperties: { qimen: "history" },
    }),
  });
  return res.json();
}

async function upload(access: string, metadata: object, content: Blob): Promise<void> {
  const boundary = `qimen-${crypto.randomUUID()}`;
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,
    `--${boundary}\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n`,
    content,
    `\r\n--${boundary}--`,
  ]);
  await call(access, `${UPLOAD}/files?uploadType=multipart&fields=id`, {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
  });
}

async function reportPage(id: string): Promise<Blob> {
  let res: Response;
  try {
    res = await fetch(reportUrl(id));
  } catch {
    throw new DriveError(tr("网络连接失败，请重试。", "Network error. Please try again."));
  }
  if (res.status === 401) throw new DriveError(tr("登录已过期，请重新登录。", "Your session has expired. Please sign in again."));
  if (!res.ok) throw new DriveError(tr("读取历史记录失败，请稍后再试。", "Couldn't load history. Please try again later."));
  return res.blob();
}

export type SyncResult = { uploaded: number; already: number; folderUrl: string };

/** 把还没同步过的记录逐条上传为 HTML 报告；onProgress(已完成, 待上传总数) */
export async function syncToDrive(
  access: string,
  entries: HistoryEntry[],
  onProgress: (done: number, total: number) => void,
): Promise<SyncResult> {
  const dir = await folder(access);
  const synced = new Set(
    (await list(access, `'${dir.id}' in parents and trashed=false`, "id,appProperties"))
      .map((f) => f.appProperties?.qimenId)
      .filter(Boolean),
  );
  const todo = entries.filter((e) => !synced.has(e.id));
  onProgress(0, todo.length);
  for (const [i, entry] of todo.entries()) {
    const html = await reportPage(entry.id);
    const name = `${reportName(entry.time, entry.question)}_${entry.id.slice(-8)}.html`;
    await upload(access, { name, parents: [dir.id], mimeType: "text/html", appProperties: { qimenId: entry.id } }, html);
    onProgress(i + 1, todo.length);
  }
  return {
    uploaded: todo.length,
    already: entries.length - todo.length,
    folderUrl: dir.webViewLink ?? `https://drive.google.com/drive/folders/${dir.id}`,
  };
}
