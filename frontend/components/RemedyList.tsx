import type { RemedyReport, Timing } from "@/lib/yinpan";

const KIND_CLASS = { 空亡: "k-kong", 入墓: "k-mu", 击刑: "k-xing", 门迫: "k-po" } as const;

function Timings({ title, items }: { title: string; items: Timing[] }) {
  if (!items.length) return null;
  return (
    <div className="timings">
      <h4>{title}</h4>
      <ul>
        {items.map((t) => (
          <li key={t.when}>
            {t.when} <span className="why">{t.why}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RemedyList({ report }: { report: RemedyReport }) {
  if (!report.remedies.length) {
    return <p className="remedy-intro">本盘没有空亡、入墓、击刑、门迫，无需化解。</p>;
  }
  return (
    <section className="remedies" aria-label="四害化解">
      <p className="remedy-intro">
        本盘四害共 {report.total_harms} 条，按宫位归并为 {report.remedies.length} 项。空亡填实或冲实，入墓冲墓，击刑以合解，门迫用五行通关。
      </p>
      {report.remedies.map((r) => (
        <article key={`${r.kind}${r.palace}`} className="remedy-card">
          <header>
            <span className={`kind ${KIND_CLASS[r.kind]}`}>{r.kind}</span>
            <b>{r.palace}宫</b>
            <span className="hint">{r.direction}方</span>
          </header>
          <p className="hint">涉及：{r.subjects.join("；")}</p>
          <p>{r.principle}</p>
          <Timings title={r.kind === "门迫" ? "可用时辰" : "择时（时辰）"} items={r.hours} />
          <Timings title="择日" items={r.days} />
          <p><b>象法</b>　{r.image}</p>
          <p><b>行事</b>　{r.action}</p>
        </article>
      ))}
      <p className="hint">{report.note}择时只列近期最先到的几次。以上为传统术数参考。</p>
    </section>
  );
}
