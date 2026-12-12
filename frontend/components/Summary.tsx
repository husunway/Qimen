import { tr, useLang, useT } from "@/lib/i18n";
import { BRANCH_PINYIN, SOLAR_TERM_EN, ganzhiEn, gateEn, lunarDateEn, starEn, termIn } from "@/lib/terms";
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
  const yuan = { 上元: "upper cycle", 中元: "middle cycle", 下元: "lower cycle" }[j.yuan] ?? j.yuan;
  const base = tr(
    `${method}，${j.term}${j.yuan}（符头${j.fu_tou}，${j.fu_tou_date.slice(5)}）`,
    `${method}, ${SOLAR_TERM_EN[j.term] ?? j.term} ${yuan} (Fu Tou ${ganzhiEn(j.fu_tou)}, ${j.fu_tou_date.slice(5)})`,
  );
  if (j.method === "chaibu" || j.lead_days === null) return base;
  if (j.run) return tr(`${base}，闰局`, `${base}, leap cycle`);
  if (j.lead_days > 0) return tr(`${base}，超神${j.lead_days}日`, `${base}, ahead by ${j.lead_days} days (Chao Shen)`);
  if (j.lead_days < 0) return tr(`${base}，接气${-j.lead_days}日`, `${base}, behind by ${-j.lead_days} days (Jie Qi)`);
  return tr(`${base}，正授`, `${base}, aligned (Zheng Shou)`);
}

export function Summary({ chart, ju }: { chart: BaseChart; ju: string }) {
  const { solar_time, pillars, lunar, plate, prev_term, next_term } = chart;
  const lang = useLang();
  const t = useT();
  const en = lang === "en";
  const gz = (x: string) => (en ? ganzhiEn(x) : x);
  const columns = [
    [t("年", "Year"), gz(pillars.year)],
    [t("月", "Month"), gz(pillars.month)],
    [t("日", "Day"), gz(pillars.day)],
    [t("时", "Hour"), gz(pillars.hour)],
  ];
  const dunEn = `${plate.dun === "阳" ? "Yang" : "Yin"} Dun, Ju ${plate.ju}`;
  const xun = plate.xun_shou;

  return (
    <section className="summary" aria-label={t("起局信息", "Chart details")}>
      <div className="headline">
        <p className="ju">
          {en ? dunEn : `${plate.dun}遁${NUMERALS[plate.ju]}局`}
          {lang === "bi" && <small> {dunEn}</small>}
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
        <div><dt>{t("农历", "Lunar date")}</dt><dd>{en ? `${ganzhiEn(lunar.year)} year, ${lunarDateEn(lunar.text)}` : `${lunar.year}年${lunar.text}`}</dd></div>
        <div><dt>{t("旬首", "Xun Shou")}</dt><dd>{en ? `${ganzhiEn(xun.slice(0, 2))} (${termIn(lang, xun[2])})` : xun}</dd></div>
        <div><dt>{t("值符", "Duty Star")}</dt><dd>{en ? starEn(plate.zhi_fu) : plate.zhi_fu}{t(`落${plate.zhi_fu_palace}宫`, ` in palace ${plate.zhi_fu_palace}`)}</dd></div>
        <div><dt>{t("值使", "Duty Gate")}</dt><dd>{en ? gateEn(plate.zhi_shi) : plate.zhi_shi}{t(`落${plate.zhi_shi_palace}宫`, ` in palace ${plate.zhi_shi_palace}`)}</dd></div>
        <div><dt>{t("空亡", "Void")}</dt><dd>{en ? plate.kong.map((z) => BRANCH_PINYIN[z] ?? z).join(", ") : plate.kong.join("")}</dd></div>
        <div><dt>{t("马星", "Horse")}</dt><dd>{en ? (BRANCH_PINYIN[plate.horse] ?? plate.horse) : plate.horse}</dd></div>
        <div className="wide"><dt>{t("定局", "Ju")}</dt><dd>{ju}</dd></div>
        <div className="wide">
          <dt>{t("节气", "Solar term")}</dt>
          <dd>
            {en ? SOLAR_TERM_EN[prev_term.name] ?? prev_term.name : prev_term.name} {prev_term.time.slice(5, 16)} {t("至", "to")} {en ? SOLAR_TERM_EN[next_term.name] ?? next_term.name : next_term.name} {next_term.time.slice(5, 16)}
            {t("（北京时间）", " (Beijing time)")}
          </dd>
        </div>
      </dl>
    </section>
  );
}
