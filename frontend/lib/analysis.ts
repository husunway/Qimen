import { accountChanged } from "./account";
import type { Settings } from "./yinpan";
import { getLang, tr } from "./i18n";

export type Asker = {
  question: string;
  gender: "" | "男" | "女";
  birthYear: string;
  otherBirthYear: string;
};

export type AnalysisEvent =
  | { type: "text"; text: string }
  | { type: "ping" }
  | { type: "done" }
  | { type: "error"; message: string };

/** status 为 401 时调用方应清掉登录 */
export class AnalysisError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function errorMessage(res: Response): Promise<string> {
  let detail = "";
  try {
    const body = await res.json();
    if (typeof body.detail === "string") detail = body.detail;
  } catch {
    // 非 JSON 响应
  }
  if (res.status === 401) return tr("登录已过期，请重新登录。", "Your session has expired. Please sign in again.");
  if (res.status === 403) return detail || tr("这个账号没有使用 AI 分析的权限，请退出后换授权的账号。", "This account can't use AI analysis. Sign out and use an authorized account.");
  if (res.status === 422) return tr("输入有误，请检查问题、出生年和起局时间。", "Invalid input. Check the question, birth year and chart time.");
  return detail || tr("AI 分析服务暂时不可用，请稍后再试。", "AI analysis is temporarily unavailable. Please try again later.");
}

/** 逐个产出服务端事件；HTTP 错误抛出可以直接显示的 Error */
export async function* streamAnalysis(
  time: string,
  settings: Settings,
  asker: Asker,
  signal: AbortSignal,
): AsyncGenerator<AnalysisEvent> {
  const year = (s: string) => (s.trim() ? Number(s) : null);
  const res = await fetch("/api/yinpan/analysis", {
    method: "POST",
    signal,
    // 登录会话在 HttpOnly cookie 里，浏览器自动带上
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chart: {
        time,
        tz: settings.tz,
        true_solar: settings.trueSolar,
        longitude: settings.trueSolar ? Number(settings.longitude) : null,
        day_start: settings.dayStart,
        year_by: settings.yearBy,
      },
      question: asker.question,
      gender: asker.gender || null,
      birth_year: year(asker.birthYear),
      other_birth_year: year(asker.otherBirthYear),
    }),
  });
  if (!res.ok || !res.body) throw new AnalysisError(await errorMessage(res), res.status);

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) if (line.trim()) yield JSON.parse(line) as AnalysisEvent;
    }
  } finally {
    accountChanged(); // 本月 AI 用量变了（出错、中途停止的服务器会退回）
  }
}

/** 文件名：奇门阴盘_YYYYMMDD_HHMM_所问之事 */
export function reportName(time: string, question: string): string {
  const topic = question.replace(/[\s\p{P}\p{S}]/gu, "").slice(0, 6) || tr("问事", "question");
  return `${tr("奇门阴盘", "QiMen")}_${time.slice(0, 10).replaceAll("-", "")}_${time.slice(11, 16).replace(":", "")}_${topic}`;
}

/** 报告连同页面样式拼成一个独立的 HTML 文档，去掉页面上的按钮和状态提示 */
export function reportHtml(node: HTMLElement, name: string): string {
  const css = [...document.styleSheets]
    .flatMap((sheet) => {
      try {
        return [...sheet.cssRules].map((r) => r.cssText);
      } catch {
        return []; // 跨域样式表读不到，本站没有
      }
    })
    .join("\n");
  const title = name.replace(/[<&]/g, "");
  const copy = node.cloneNode(true) as HTMLElement;
  copy.querySelectorAll(".report-actions, .plate-toggles, [role=status]").forEach((el) => el.remove());
  return `<!DOCTYPE html>
<html lang="${getLang() === "en" ? "en" : "zh-CN"}" data-lang="${getLang()}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${css}</style>
</head>
<body><main>${copy.outerHTML}</main></body>
</html>`;
}

export function downloadHtml(node: HTMLElement, name: string) {
  const html = reportHtml(node, name);
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 用浏览器打印存成 PDF；打印期间把页面标题换成文件名，作为默认文件名 */
export function printPdf(name: string) {
  const original = document.title;
  document.title = name;
  window.addEventListener("afterprint", () => (document.title = original), { once: true });
  window.print();
}
