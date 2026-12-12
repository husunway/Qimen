"use client";

import type { RefObject } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { downloadHtml, printPdf, reportName } from "@/lib/analysis";
import { useT } from "@/lib/i18n";
import { ganzhiEn, lunarDateEn } from "@/lib/terms";
import { reportUrl } from "@/lib/records";
import type { ReportData } from "./AnalysisPanel";
import { PlateView } from "./PlateView";
import { Summary, yinJu } from "./Summary";

/** 按二级标题分节，第六章"化解办法"单独加框 */
function sections(markdown: string): string[] {
  return markdown.split(/^(?=## )/m).filter((s) => s.trim());
}

// CSS 字符串里不能出现引号、反斜杠和换行
const cssText = (s: string) => s.replace(/["\\\n\r]/g, " ");

type Props = {
  data: ReportData;
  elapsed: number;
  ref: RefObject<HTMLElement | null>;
  /** 服务器配置了存储、且已登录时才有 */
  onSave?: () => void;
};

export function Report({ data, elapsed, ref: node, onSave }: Props) {
  const saved = data.saved;
  const name = reportName(data.time, data.question);
  const { plate } = data.chart;
  const time = data.time.replace("T", " ");
  const t = useT();

  return (
    <article className="report" ref={node} aria-busy={data.status === "running"}>
      <style>{`@page { @bottom-left { content: "${cssText(data.question.slice(0, 40))} · ${time}"; } }`}</style>
      <header className="report-head">
        <p className="report-kicker">{t("奇门阴盘分析", "Qi Men Yin chart reading")}</p>
        <h2>{data.question}</h2>
        <p className="hint">
          {t(
            `起局 ${time}（当地时间），农历${data.chart.lunar.year}年${data.chart.lunar.text}，${plate.dun}遁${plate.ju}局`,
            `Cast ${time} (local time), lunar ${ganzhiEn(data.chart.lunar.year)} year, ${lunarDateEn(data.chart.lunar.text)}, ${plate.dun === "阳" ? "Yang" : "Yin"} Dun Ju ${plate.ju}`,
          )}
        </p>
      </header>

      <section className="report-section">
        <h3>{t("一、盘面基本信息", "1. The chart")}</h3>
        <Summary chart={data.chart} ju={yinJu(data.chart)} />
        <PlateView plate={plate} withHidden markHarms legend={false} />
        <p className="hint">
          {t(
            "底色标出的宫有空亡、天盘干入墓或击刑、门迫。地盘干、隐干和星门的四害见第四章。",
            "Shaded palaces have a void, a heaven stem in a tomb or punished, or an oppressed gate. Harms to earth stems, hidden stems, stars and gates are in section 4.",
          )}
        </p>
      </section>

      {sections(data.text).map((s, i) => (
        <section key={i} className={/^##\s*(六|6\b)/.test(s) ? "report-section remedy" : "report-section"}>
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ h2: "h3", h3: "h4", table: Table }}>
            {s}
          </ReactMarkdown>
        </section>
      ))}

      {data.status === "running" && (
        <p className="hint" role="status">
          {data.text
            ? t("正在写……", "Writing…")
            : t("AI 正在看盘，开始输出前通常要思考一两分钟", "The AI is studying the chart; it usually thinks for a minute or two before writing")}
          {t(`（${elapsed} 秒）`, ` (${elapsed}s)`)}
        </p>
      )}
      {data.status === "error" && <p className="error" role="alert">{data.error}</p>}
      {data.status === "done" && (
        <div className="buttons report-actions">
          <button type="button" onClick={() => node.current && downloadHtml(node.current, name)}>
            {t("下载 HTML", "Download HTML")}
          </button>
          <button type="button" onClick={() => printPdf(name)}>
            {t("存为 PDF", "Save as PDF")}
          </button>
          {onSave && saved?.status !== "saved" && (
            <button type="button" disabled={saved?.status === "saving"} onClick={onSave}>
              {saved?.status === "saving" ? t("正在保存……", "Saving…") : t("存入历史", "Save to history")}
            </button>
          )}
          {saved?.status === "saved" && (
            <p className="save-note">
              {t("已存入历史", "Saved to history")}
              {saved.id && (
                <>
                  {" · "}
                  <a href={reportUrl(saved.id)} target="_blank" rel="noopener noreferrer">{t("打开报告页", "Open report page")}</a>
                </>
              )}
            </p>
          )}
          {saved?.status === "error" && <p className="error save-note" role="alert">{saved.error}</p>}
        </div>
      )}
    </article>
  );
}

function Table(props: React.ComponentProps<"table">) {
  return (
    <div className="table-wrap">
      <table {...props} />
    </div>
  );
}
