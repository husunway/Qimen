import { tr, useLang } from "@/lib/i18n";
import type { BaseChart, Chart, YangChart } from "@/lib/yinpan";

const signed = (minutes: number) => `${minutes < 0 ? "−" : "+"}${Math.abs(minutes).toFixed(1)}${tr("分", " min")}`;

const NUMERALS = "〇一二三四五六七八九";

/** 阴盘定局：四数相加除九 */
export function yinJu(chart: Chart): string {
  const sum = chart.ju_terms.reduce((a, b) => a + b, 0);
  return `(${chart.ju_terms.join(" + ")}) = ${sum}${tr("，除九余 ", ", mod 9 = ")}${sum % 9}`;
}

/** 阳盘定局：节气、三元、符头；置闰法另注超神接气 */
export function yangJu({ ju_info: j }: YangChart): string {
  const method = j.method === "chaibu" ? tr("拆补法", "Chai Bu method") : tr("置闰法", "Zhi Run method");
  const base = tr(
    `${method}，${j.term}${j.yuan}（符头${j.fu_tou}，${j.fu_tou_date.slice(5)}）`,
    `${method}, ${j.term}${j.yuan} (Fu Tou ${j.fu_tou}, ${j.fu_tou_date.slice(5)})`,
  );
  if (j.method === "chaibu" || j.lead_days === null) return base;
  if (j.run) return tr(`${base}，闰局`, `${base}, leap cycle`);
  if (j.lead_days > 0) return tr(`${base}，超神${j.lead_days}日`, `${base}, ahead by ${j.lead_days} days (超神)`);
  if (j.lead_days < 0) return tr(`${base}，接气${-j.lead_days}日`, `${base}, behind by ${-j.lead_days} days (接气)`);
  return tr(`${base}，正授`, `${base}, aligned (正授)`);
}

export function Summary({ chart, ju }: { chart: BaseChart; ju: string }) {
  const { solar_time, pillars, lunar, plate, prev_term, next_term } = chart;
  const en = useLang() === "en";
  const t = (zh: string, e: string) => (en ? e : zh);
  const columns = [
    [t("年", "Year"), pillars.year],
    [t("月", "Month"), pillars.month],
    [t("日", "Day"), pillars.day],
    [t("时", "Hour"), pillars.hour],
  ];

  return (
    <section className="summary" aria-label={t("起局信息", "Chart details")}>
      <div className="headline">
        <p className="ju">
          {plate.dun}遁{NUMERALS[plate.ju]}局
          {en && <small> {plate.dun === "阳" ? "Yang" : "Yin"} Dun, Ju {plate.ju}</small>}
        </p>
        <dl className="pillars">
          {columns.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <dl className="facts">
        {solar_time && (
          <div className="wide">
            <dt>{t("真太阳时", "True solar time")}</dt>
            <dd>
              {solar_time.time.slice(0, 19).replace("T", " ")}
              {t("（经度 ", " (longitude ")}{signed(solar_time.longitude_minutes)}
              {t("，均时差 ", ", equation of time ")}
              {signed(solar_time.equation_minutes)}{t("）", ")")}
            </dd>
          </div>
        )}
        <div><dt>{t("农历", "Lunar date")}</dt><dd>{lunar.year}年{lunar.text}</dd></div>
        <div><dt>{t("旬首", "Xun Shou 旬首")}</dt><dd>{plate.xun_shou}</dd></div>
        <div><dt>{t("值符", "Duty Star 值符")}</dt><dd>{plate.zhi_fu}{t(`落${plate.zhi_fu_palace}宫`, ` in palace ${plate.zhi_fu_palace}`)}</dd></div>
        <div><dt>{t("值使", "Duty Gate 值使")}</dt><dd>{plate.zhi_shi}{t(`落${plate.zhi_shi_palace}宫`, ` in palace ${plate.zhi_shi_palace}`)}</dd></div>
        <div><dt>{t("空亡", "Void 空亡")}</dt><dd>{plate.kong.join("")}</dd></div>
        <div><dt>{t("马星", "Horse 马星")}</dt><dd>{plate.horse}</dd></div>
        <div className="wide"><dt>{t("定局", "Ju")}</dt><dd>{ju}</dd></div>
        <div className="wide">
          <dt>{t("节气", "Solar term")}</dt>
          <dd>
            {prev_term.name} {prev_term.time.slice(5, 16)} {t("至", "to")} {next_term.name} {next_term.time.slice(5, 16)}
            {t("（北京时间）", " (Beijing time)")}
          </dd>
        </div>
      </dl>
    </section>
  );
}
