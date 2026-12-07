import { useT } from "@/lib/i18n";
import type { RemedyReport, Timing } from "@/lib/yinpan";

const KIND_CLASS = { 空亡: "k-kong", 入墓: "k-mu", 击刑: "k-xing", 门迫: "k-po" } as const;
const KIND_EN = { 空亡: "Void", 入墓: "Tomb", 击刑: "Punishment", 门迫: "Gate oppressed" } as const;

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
  const t = useT();
  if (!report.remedies.length) {
    return <p className="remedy-intro">{t("本盘没有空亡、入墓、击刑、门迫，无需化解。", "This chart has no void, tomb, punishment or oppressed gate. Nothing to remedy.")}</p>;
  }
  return (
    <section className="remedies" aria-label={t("四害化解", "Remedies for the four harms")}>
      <p className="remedy-intro">
        {t(
          `本盘四害共 ${report.total_harms} 条，按宫位归并为 ${report.remedies.length} 项。空亡填实或冲实，入墓冲墓，击刑以合解，门迫用五行通关。`,
          `This chart has ${report.total_harms} harms, grouped by palace into ${report.remedies.length} items. A void is filled or clashed, a tomb is clashed open, a punishment is resolved by combination, and an oppressed gate is bridged through the five elements.`,
        )}
      </p>
      {report.remedies.map((r) => (
        <article key={`${r.kind}${r.palace}`} className="remedy-card">
          <header>
            <span className={`kind ${KIND_CLASS[r.kind]}`}>{r.kind}{t("", ` ${KIND_EN[r.kind]}`)}</span>
            <b>{t(`${r.palace}宫`, `${r.palace} palace`)}</b>
            <span className="hint">{t(`${r.direction}方`, r.direction)}</span>
          </header>
          <p className="hint">{t("涉及：", "Affects: ")}{r.subjects.join(t("；", "; "))}</p>
          <p>{r.principle}</p>
          <Timings title={r.kind === "门迫" ? t("可用时辰", "Usable hours") : t("择时（时辰）", "Timing (hours)")} items={r.hours} />
          <Timings title={t("择日", "Timing (days)")} items={r.days} />
          <p><b>{t("象法", "Symbolic fix")}</b>　{r.image}</p>
          <p><b>{t("行事", "What to do")}</b>　{r.action}</p>
        </article>
      ))}
      <p className="hint">{report.note}{t("择时只列近期最先到的几次。以上为传统术数参考。", " Only the next few times are listed. This is traditional divination, for reference only.")}</p>
    </section>
  );
}
