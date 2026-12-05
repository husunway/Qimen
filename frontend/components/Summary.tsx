import type { BaseChart, Chart, YangChart } from "@/lib/yinpan";

const signed = (minutes: number) => `${minutes < 0 ? "−" : "+"}${Math.abs(minutes).toFixed(1)}分`;

const NUMERALS = "〇一二三四五六七八九";

/** 阴盘定局：四数相加除九 */
export function yinJu(chart: Chart): string {
  const sum = chart.ju_terms.reduce((a, b) => a + b, 0);
  return `(${chart.ju_terms.join(" + ")}) = ${sum}，除九余 ${sum % 9}`;
}

/** 阳盘定局：节气、三元、符头；置闰法另注超神接气 */
export function yangJu({ ju_info: j }: YangChart): string {
  const base = `${j.method === "chaibu" ? "拆补法" : "置闰法"}，${j.term}${j.yuan}（符头${j.fu_tou}，${j.fu_tou_date.slice(5)}）`;
  if (j.method === "chaibu" || j.lead_days === null) return base;
  if (j.run) return `${base}，闰局`;
  if (j.lead_days > 0) return `${base}，超神${j.lead_days}日`;
  if (j.lead_days < 0) return `${base}，接气${-j.lead_days}日`;
  return `${base}，正授`;
}

export function Summary({ chart, ju }: { chart: BaseChart; ju: string }) {
  const { solar_time, pillars, lunar, plate, prev_term, next_term } = chart;
  const columns = [
    ["年", pillars.year],
    ["月", pillars.month],
    ["日", pillars.day],
    ["时", pillars.hour],
  ];

  return (
    <section className="summary" aria-label="起局信息">
      <div className="headline">
        <p className="ju">{plate.dun}遁{NUMERALS[plate.ju]}局</p>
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
            <dt>真太阳时</dt>
            <dd>
              {solar_time.time.slice(0, 19).replace("T", " ")}（经度 {signed(solar_time.longitude_minutes)}，均时差{" "}
              {signed(solar_time.equation_minutes)}）
            </dd>
          </div>
        )}
        <div><dt>农历</dt><dd>{lunar.year}年{lunar.text}</dd></div>
        <div><dt>旬首</dt><dd>{plate.xun_shou}</dd></div>
        <div><dt>值符</dt><dd>{plate.zhi_fu}落{plate.zhi_fu_palace}宫</dd></div>
        <div><dt>值使</dt><dd>{plate.zhi_shi}落{plate.zhi_shi_palace}宫</dd></div>
        <div><dt>空亡</dt><dd>{plate.kong.join("")}</dd></div>
        <div><dt>马星</dt><dd>{plate.horse}</dd></div>
        <div className="wide"><dt>定局</dt><dd>{ju}</dd></div>
        <div className="wide">
          <dt>节气</dt>
          <dd>{prev_term.name} {prev_term.time.slice(5, 16)} 至 {next_term.name} {next_term.time.slice(5, 16)}（北京时间）</dd>
        </div>
      </dl>
    </section>
  );
}
